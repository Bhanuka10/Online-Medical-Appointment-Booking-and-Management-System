/**
 * AuthenticationService
 *
 * Sign-in itself is done by Firebase Authentication in the browser; passwords
 * never pass through this SOAP service. These operations bind a verified
 * Firebase identity to an application profile and role.
 */
import { defineOperation } from '../operation.js';
import { v, z } from '../../business/validation.js';
import { registerPatient } from '../../business/accounts.js';
import { presentDoctor, presentPatient, presentUser } from '../../business/presenters.js';
import { logActivity, notify } from '../../business/events.js';
import { userRepository } from '../../repositories/userRepository.js';
import { doctorRepository } from '../../repositories/doctorRepository.js';
import { patientRepository } from '../../repositories/patientRepository.js';
import { specializationRepository } from '../../repositories/specializationRepository.js';
import { fromFirestore, now, runTransaction } from '../../repositories/baseRepository.js';
import { auth as firebaseAuth } from '../../config/firebase.js';
import { errors } from '../../utils/errors.js';
import { today } from '../../utils/dateTime.js';

export const authenticationService = {
  ValidateUser: defineOperation('ValidateUser', {
    schema: z.object({ recordLogin: v.boolean.optional() }),
    handler: async ({ recordLogin }, { auth }) => {
      if (recordLogin) await logActivity(auth, 'USER_LOGIN', `${auth.user.fullName} signed in`);
      return { message: 'Token is valid', user: presentUser(auth.user) };
    },
  }),

  RegisterPatient: defineOperation('RegisterPatient', {
    schema: z.object({
      fullName: v.fullName,
      phone: v.phone,
      dateOfBirth: v
        .date('Date of birth')
        .refine((value) => value < today(), 'Date of birth must be in the past')
        .refine((value) => value >= '1900-01-01', 'Enter a realistic date of birth'),
      gender: v.gender,
      address: v.address,
    }),
    handler: async (profile, { auth }) => {
      const { user, patient } = await registerPatient({ uid: auth.uid, email: auth.email, profile });
      const actor = { uid: user.uid, role: 'patient', user };
      await Promise.all([
        logActivity(actor, 'PATIENT_REGISTERED', `New patient ${user.fullName} (${patient.patientId}) registered`),
        notify(user.uid, {
          title: 'Welcome to MediBook',
          message: 'Your account is ready. Find a doctor and book your first appointment.',
          type: 'ACCOUNT',
        }),
      ]);
      return { message: 'Registration completed', user: presentUser(user), patient: presentPatient(patient) };
    },
  }),

  GetUserProfile: defineOperation('GetUserProfile', {
    handler: async (_input, { auth }) => {
      const result = { user: presentUser(auth.user) };
      if (auth.role === 'patient') {
        const patient = await patientRepository.get(auth.patientId);
        if (patient) result.patient = presentPatient(patient);
      } else if (auth.role === 'doctor') {
        const [doctor, specializations] = await Promise.all([
          doctorRepository.get(auth.doctorId),
          specializationRepository.asMap(),
        ]);
        if (doctor) result.doctor = presentDoctor(doctor, specializations, { includePrivate: true });
      }
      return result;
    },
  }),

  UpdateUserProfile: defineOperation('UpdateUserProfile', {
    schema: z
      .object({
        fullName: v.fullName.optional(),
        phone: v.phone.optional(),
        profileImage: v.imageUrl,
      })
      .refine((value) => Object.values(value).some((item) => item !== undefined), 'Provide at least one field to update'),
    handler: async (changes, { auth }) => {
      // Keep the role-specific record (patients / doctors) in step with the account.
      const user = await runTransaction(async (tx) => {
        const current = await userRepository.get(auth.uid, tx);
        if (!current) throw errors.notFound('User');
        if (current.role === 'doctor' && changes.fullName !== undefined && changes.fullName !== current.fullName) {
          // The name patients see in the directory is managed by the administration.
          throw errors.forbidden("A doctor's name can only be changed by an administrator.");
        }
        const update = { ...changes, updatedAt: now() };
        await userRepository.update(auth.uid, update, tx);
        if (current.role === 'patient' && current.patientId) {
          const { profileImage: _ignored, ...patientChanges } = update;
          await patientRepository.update(current.patientId, patientChanges, tx);
        }
        if (current.role === 'doctor' && current.doctorId) {
          await doctorRepository.update(current.doctorId, update, tx);
        }
        return { ...current, ...fromFirestore(update) };
      });

      if (changes.fullName) {
        await firebaseAuth.updateUser(auth.uid, { displayName: changes.fullName }).catch(() => {});
      }
      await logActivity(auth, 'PROFILE_UPDATED', `${user.fullName} updated their profile`);
      return { message: 'Profile updated', user: presentUser(user) };
    },
  }),
};
