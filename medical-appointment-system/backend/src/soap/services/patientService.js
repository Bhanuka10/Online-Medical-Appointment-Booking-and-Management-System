/**
 * PatientService - patient records and a patient's own appointment lists.
 */
import { defineOperation } from '../operation.js';
import { v, z } from '../../business/validation.js';
import { resolvePatientId } from '../../business/access.js';
import { setAccountStatus } from '../../business/accounts.js';
import { cancelUpcomingAppointments } from '../../business/appointmentActions.js';
import { isUpcoming } from '../../business/appointmentRules.js';
import {
  byStartAscending,
  byStartDescending,
  presentAppointments,
  presentPatient,
} from '../../business/presenters.js';
import { logActivity } from '../../business/events.js';
import { patientRepository } from '../../repositories/patientRepository.js';
import { userRepository } from '../../repositories/userRepository.js';
import { appointmentRepository } from '../../repositories/appointmentRepository.js';
import { fromFirestore, now, runTransaction } from '../../repositories/baseRepository.js';
import { errors } from '../../utils/errors.js';
import { today } from '../../utils/dateTime.js';

/** A doctor may read a patient record only when they share at least one appointment. */
async function assertCanReadPatient(auth, patientId) {
  if (auth.role === 'admin') return;
  if (auth.role === 'patient') {
    if (auth.patientId !== patientId) throw errors.notFound('Patient');
    return;
  }
  const shared = await appointmentRepository.findWhere({ doctorId: auth.doctorId, patientId });
  if (shared.length === 0) throw errors.notFound('Patient');
}

async function listPatientAppointments(auth, requestedPatientId) {
  const patientId = resolvePatientId(auth, requestedPatientId);
  if (auth.role === 'admin' && !(await patientRepository.get(patientId))) throw errors.notFound('Patient');
  return appointmentRepository.listByPatient(patientId);
}

export const patientService = {
  GetPatientById: defineOperation('GetPatientById', {
    schema: z.object({ patientId: v.id('Patient ID') }),
    handler: async ({ patientId }, { auth }) => {
      await assertCanReadPatient(auth, patientId);
      const patient = await patientRepository.get(patientId);
      if (!patient) throw errors.notFound('Patient');
      return { patient: presentPatient(patient) };
    },
  }),

  UpdatePatient: defineOperation('UpdatePatient', {
    schema: z.object({
      patientId: v.id('Patient ID'),
      fullName: v.fullName.optional(),
      phone: v.phone.optional(),
      dateOfBirth: v
        .date('Date of birth')
        .refine((value) => value < today(), 'Date of birth must be in the past')
        .optional(),
      gender: v.gender.optional(),
      address: v.address.optional(),
      accountStatus: v.accountStatus.optional(),
    }),
    handler: async ({ patientId, ...changes }, { auth }) => {
      const provided = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
      if (Object.keys(provided).length === 0) throw errors.validation('Provide at least one field to update.');

      if (auth.role === 'patient') {
        if (auth.patientId !== patientId) throw errors.forbidden("You cannot modify another patient's record.");
        if (provided.accountStatus !== undefined) {
          throw errors.forbidden('Only an administrator can change the account status.');
        }
      }

      const { before, after } = await runTransaction(async (tx) => {
        const current = await patientRepository.get(patientId, tx);
        if (!current) throw errors.notFound('Patient');
        const update = { ...provided, updatedAt: now() };
        await patientRepository.update(patientId, update, tx);

        const userUpdate = { updatedAt: update.updatedAt };
        for (const field of ['fullName', 'phone']) {
          if (provided[field] !== undefined) userUpdate[field] = provided[field];
        }
        if (current.uid) await userRepository.update(current.uid, userUpdate, tx);
        return { before: current, after: { ...current, ...fromFirestore(update) } };
      });

      let cancelled = 0;
      if (provided.accountStatus && provided.accountStatus !== before.accountStatus) {
        await setAccountStatus(after.uid, provided.accountStatus);
        if (provided.accountStatus === 'INACTIVE') {
          cancelled = await cancelUpcomingAppointments({ patientId, reason: 'The patient account was deactivated.' });
        }
        await logActivity(
          auth,
          provided.accountStatus === 'ACTIVE' ? 'PATIENT_REACTIVATED' : 'PATIENT_DEACTIVATED',
          `Patient ${after.fullName} (${patientId}) set to ${provided.accountStatus}`,
        );
      } else {
        await logActivity(auth, 'PATIENT_UPDATED', `Patient ${after.fullName} (${patientId}) was updated`);
      }

      return {
        message: cancelled > 0 ? `Patient updated; ${cancelled} upcoming appointment(s) were cancelled` : 'Patient updated',
        patient: presentPatient(after),
      };
    },
  }),

  GetPatientAppointments: defineOperation('GetPatientAppointments', {
    schema: z.object({ patientId: v.id('Patient ID').optional() }),
    handler: async ({ patientId }, { auth }) => {
      const all = await listPatientAppointments(auth, patientId);
      const upcoming = all.filter((appointment) => isUpcoming(appointment)).sort(byStartAscending);
      const appointments = await presentAppointments(upcoming, auth.role);
      return { message: `${appointments.length} upcoming appointment(s)`, total: appointments.length, appointments };
    },
  }),

  GetPatientAppointmentHistory: defineOperation('GetPatientAppointmentHistory', {
    schema: z.object({ patientId: v.id('Patient ID').optional() }),
    handler: async ({ patientId }, { auth }) => {
      const all = await listPatientAppointments(auth, patientId);
      const past = all.filter((appointment) => !isUpcoming(appointment)).sort(byStartDescending);
      const appointments = await presentAppointments(past, auth.role);
      return { message: `${appointments.length} past appointment(s)`, total: appointments.length, appointments };
    },
  }),
};
