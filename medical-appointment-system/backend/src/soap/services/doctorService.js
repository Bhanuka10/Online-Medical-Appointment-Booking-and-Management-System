/**
 * DoctorService - the public doctor directory and doctor account management.
 */
import { defineOperation } from '../operation.js';
import { v, z } from '../../business/validation.js';
import { createDoctorAccount, setAccountStatus } from '../../business/accounts.js';
import { cancelUpcomingAppointments } from '../../business/appointmentActions.js';
import { presentAvailability, presentDoctor, presentDoctors } from '../../business/presenters.js';
import { logActivity, notify } from '../../business/events.js';
import { doctorRepository } from '../../repositories/doctorRepository.js';
import { userRepository } from '../../repositories/userRepository.js';
import { availabilityRepository } from '../../repositories/availabilityRepository.js';
import { specializationRepository } from '../../repositories/specializationRepository.js';
import { fromFirestore, now, runTransaction } from '../../repositories/baseRepository.js';
import { errors } from '../../utils/errors.js';

const isStaffOrSelf = (auth, doctor) =>
  auth?.role === 'admin' || (auth?.role === 'doctor' && auth.doctorId === doctor.doctorId);

/** Case-insensitive match of every search word against name, qualifications and specialization. */
export function matchesDoctorQuery(doctor, query) {
  const haystack = `${doctor.fullName} ${doctor.qualifications} ${doctor.specializationName || ''} ${doctor.doctorId}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

const doctorProfileFields = {
  fullName: v.fullName,
  phone: v.phone,
  specializationId: v.id('Specialization'),
  qualifications: v.text('Qualifications', 2, 200),
  experience: v.int('Experience (years)', 0, 70),
  biography: v.optionalText('Biography', 2000),
  consultationFee: v.money('Consultation fee'),
  profileImage: v.imageUrl,
};

export const doctorService = {
  GetAllDoctors: defineOperation('GetAllDoctors', {
    handler: async () => {
      const doctors = await presentDoctors(await doctorRepository.listActive());
      return { message: `${doctors.length} doctor(s) found`, total: doctors.length, doctors };
    },
  }),

  GetDoctorById: defineOperation('GetDoctorById', {
    schema: z.object({ doctorId: v.id('Doctor ID') }),
    handler: async ({ doctorId }, { auth }) => {
      const doctor = await doctorRepository.get(doctorId);
      const privileged = doctor ? isStaffOrSelf(auth, doctor) : false;
      if (!doctor || (doctor.accountStatus !== 'ACTIVE' && !privileged)) throw errors.notFound('Doctor');

      const [specializations, availability] = await Promise.all([
        specializationRepository.asMap(),
        availabilityRepository.get(doctorId),
      ]);
      return {
        doctor: presentDoctor(doctor, specializations, { includePrivate: privileged }),
        availability: availability ? presentAvailability(availability) : undefined,
      };
    },
  }),

  SearchDoctors: defineOperation('SearchDoctors', {
    schema: z.object({
      query: v.optionalText('Search text', 100),
      specializationId: v.id('Specialization').optional(),
    }),
    handler: async ({ query, specializationId }) => {
      let doctors = await presentDoctors(await doctorRepository.listActive());
      if (specializationId) doctors = doctors.filter((doctor) => doctor.specializationId === specializationId);
      if (query) doctors = doctors.filter((doctor) => matchesDoctorQuery(doctor, query));
      return { message: `${doctors.length} doctor(s) found`, total: doctors.length, doctors };
    },
  }),

  GetDoctorsBySpecialization: defineOperation('GetDoctorsBySpecialization', {
    schema: z.object({ specializationId: v.id('Specialization') }),
    handler: async ({ specializationId }) => {
      const specialization = await specializationRepository.get(specializationId);
      if (!specialization) throw errors.notFound('Specialization');
      const all = await doctorRepository.listBySpecialization(specializationId);
      const doctors = await presentDoctors(all.filter((doctor) => doctor.accountStatus === 'ACTIVE'));
      return { message: `${doctors.length} doctor(s) in ${specialization.name}`, total: doctors.length, doctors };
    },
  }),

  GetDoctorAvailability: defineOperation('GetDoctorAvailability', {
    schema: z.object({ doctorId: v.id('Doctor ID') }),
    handler: async ({ doctorId }, { auth }) => {
      const doctor = await doctorRepository.get(doctorId);
      if (!doctor || (doctor.accountStatus !== 'ACTIVE' && !isStaffOrSelf(auth, doctor))) throw errors.notFound('Doctor');
      const availability = await availabilityRepository.get(doctorId);
      if (!availability) throw errors.notFound('Availability');
      return { availability: presentAvailability(availability) };
    },
  }),

  AddDoctor: defineOperation('AddDoctor', {
    schema: z.object({ ...doctorProfileFields, email: v.email }),
    handler: async (profile, { auth }) => {
      const { doctor, passwordSetupLink } = await createDoctorAccount(profile);
      await Promise.all([
        logActivity(auth, 'DOCTOR_CREATED', `Doctor ${doctor.fullName} (${doctor.doctorId}) was added`),
        notify(doctor.uid, {
          title: 'Welcome to MediBook',
          message: 'Your doctor account is ready. Review your weekly availability so patients can book you.',
          type: 'ACCOUNT',
        }),
      ]);
      const specializations = await specializationRepository.asMap();
      return {
        message: 'Doctor account created',
        doctor: presentDoctor(doctor, specializations, { includePrivate: true }),
        passwordSetupLink,
      };
    },
  }),

  UpdateDoctor: defineOperation('UpdateDoctor', {
    schema: z.object({
      doctorId: v.id('Doctor ID'),
      fullName: doctorProfileFields.fullName.optional(),
      phone: doctorProfileFields.phone.optional(),
      specializationId: doctorProfileFields.specializationId.optional(),
      qualifications: doctorProfileFields.qualifications.optional(),
      experience: doctorProfileFields.experience.optional(),
      biography: doctorProfileFields.biography,
      consultationFee: doctorProfileFields.consultationFee.optional(),
      profileImage: doctorProfileFields.profileImage,
      accountStatus: v.accountStatus.optional(),
    }),
    handler: async ({ doctorId, ...changes }, { auth }) => {
      const provided = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
      if (Object.keys(provided).length === 0) throw errors.validation('Provide at least one field to update.');

      if (auth.role === 'doctor') {
        if (auth.doctorId !== doctorId) throw errors.forbidden("You cannot modify another doctor's profile.");
        const SELF_EDITABLE = ['phone', 'biography', 'qualifications', 'profileImage'];
        const refused = Object.keys(provided).filter((field) => !SELF_EDITABLE.includes(field));
        if (refused.length > 0) {
          throw errors.forbidden(`Only an administrator can change: ${refused.join(', ')}.`);
        }
      }
      if (provided.specializationId && !(await specializationRepository.get(provided.specializationId))) {
        throw errors.validation('The selected specialization does not exist.', [
          { field: 'specializationId', message: 'Choose an existing specialization' },
        ]);
      }

      const { before, after } = await runTransaction(async (tx) => {
        const current = await doctorRepository.get(doctorId, tx);
        if (!current) throw errors.notFound('Doctor');
        const update = { ...provided, updatedAt: now() };
        await doctorRepository.update(doctorId, update, tx);

        // Mirror the shared account fields onto the `users` document.
        const userUpdate = { updatedAt: update.updatedAt };
        for (const field of ['fullName', 'phone', 'profileImage']) {
          if (provided[field] !== undefined) userUpdate[field] = provided[field];
        }
        if (current.uid) await userRepository.update(current.uid, userUpdate, tx);
        return { before: current, after: { ...current, ...fromFirestore(update) } };
      });

      let cancelled = 0;
      if (provided.accountStatus && provided.accountStatus !== before.accountStatus) {
        await setAccountStatus(after.uid, provided.accountStatus);
        if (provided.accountStatus === 'INACTIVE') {
          cancelled = await cancelUpcomingAppointments({ doctorId, reason: 'The doctor is no longer available.' });
        }
        await logActivity(
          auth,
          provided.accountStatus === 'ACTIVE' ? 'DOCTOR_REACTIVATED' : 'DOCTOR_DEACTIVATED',
          `Doctor ${after.fullName} (${doctorId}) set to ${provided.accountStatus}`,
        );
      } else {
        await logActivity(auth, 'DOCTOR_UPDATED', `Doctor ${after.fullName} (${doctorId}) was updated`);
      }

      const specializations = await specializationRepository.asMap();
      return {
        message: cancelled > 0 ? `Doctor updated; ${cancelled} upcoming appointment(s) were cancelled` : 'Doctor updated',
        doctor: presentDoctor(after, specializations, { includePrivate: true }),
      };
    },
  }),

  DeactivateDoctor: defineOperation('DeactivateDoctor', {
    schema: z.object({ doctorId: v.id('Doctor ID'), reason: v.optionalText('Reason', 300) }),
    handler: async ({ doctorId, reason }, { auth }) => {
      const doctor = await doctorRepository.get(doctorId);
      if (!doctor) throw errors.notFound('Doctor');
      if (doctor.accountStatus === 'INACTIVE') throw errors.invalidState('This doctor is already deactivated.');

      const updatedAt = now();
      await doctorRepository.update(doctorId, { accountStatus: 'INACTIVE', updatedAt });
      await setAccountStatus(doctor.uid, 'INACTIVE');
      const cancelledAppointments = await cancelUpcomingAppointments({
        doctorId,
        reason: reason || 'The doctor is no longer available.',
      });
      await logActivity(
        auth,
        'DOCTOR_DEACTIVATED',
        `Doctor ${doctor.fullName} (${doctorId}) was deactivated${reason ? `: ${reason}` : ''}; ${cancelledAppointments} appointment(s) cancelled`,
      );

      const specializations = await specializationRepository.asMap();
      return {
        message: `Doctor deactivated; ${cancelledAppointments} upcoming appointment(s) cancelled`,
        doctor: presentDoctor(
          { ...doctor, accountStatus: 'INACTIVE', updatedAt: updatedAt.toDate().toISOString() },
          specializations,
          { includePrivate: true },
        ),
        cancelledAppointments,
      };
    },
  }),
};
