/**
 * Account management: patient self-registration, doctor accounts created by
 * administrators, and activation / deactivation.
 *
 * Roles are assigned here, on the server, and nowhere else:
 *   - RegisterPatient always creates the role "patient".
 *   - Only an administrator can create a "doctor".
 *   - "admin" accounts are created with the create-admin script, never through SOAP.
 */
import { randomBytes } from 'node:crypto';
import { auth as firebaseAuth } from '../config/firebase.js';
import { env } from '../config/env.js';
import { userRepository } from '../repositories/userRepository.js';
import { doctorRepository } from '../repositories/doctorRepository.js';
import { patientRepository } from '../repositories/patientRepository.js';
import { availabilityRepository, defaultAvailability } from '../repositories/availabilityRepository.js';
import { specializationRepository } from '../repositories/specializationRepository.js';
import { settingsRepository } from '../repositories/settingsRepository.js';
import { reserveId } from '../repositories/counterRepository.js';
import { fromFirestore, now, runTransaction } from '../repositories/baseRepository.js';
import { errors } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

/** Creates the `users` and `patients` documents for a new Firebase Authentication user. */
export async function registerPatient({ uid, email, profile }) {
  const settings = await settingsRepository.get();
  if (!settings.allowPatientRegistration) {
    throw errors.forbidden('Online patient registration is currently closed. Please contact the hospital.');
  }
  if (!email) throw errors.validation('Your sign-in account has no email address.');

  const result = await runTransaction(async (tx) => {
    const existing = await userRepository.get(uid, tx);
    if (existing) throw errors.conflict('This account is already registered.', 'ALREADY_REGISTERED');
    const reservedId = await reserveId(tx, 'patients');

    const timestamp = now();
    const user = {
      uid,
      fullName: profile.fullName,
      email,
      phone: profile.phone,
      role: 'patient', // never taken from the request
      profileImage: '',
      accountStatus: 'ACTIVE',
      patientId: reservedId.id,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const patient = {
      patientId: reservedId.id,
      uid,
      fullName: profile.fullName,
      email,
      phone: profile.phone,
      dateOfBirth: profile.dateOfBirth,
      gender: profile.gender,
      address: profile.address,
      accountStatus: 'ACTIVE',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    reservedId.commit();
    await userRepository.create(uid, user, tx);
    await patientRepository.create(patient.patientId, patient, tx);
    return { user: fromFirestore(user), patient: fromFirestore(patient) };
  });

  await setRoleClaim(uid, 'patient');
  await firebaseAuth.updateUser(uid, { displayName: profile.fullName }).catch(() => {});
  return result;
}

/** The role is mirrored into a custom claim for convenience; Firestore stays the source of truth. */
export async function setRoleClaim(uid, role) {
  try {
    await firebaseAuth.setCustomUserClaims(uid, { role });
  } catch (error) {
    logger.warn(`Could not set the role claim for ${uid}: ${error?.message}`);
  }
}

/**
 * One-time link with which a new doctor chooses their own password.
 * Firebase issues a single-use code; the link opens the frontend page that
 * completes the reset with the Firebase client SDK. No password is ever sent
 * through the SOAP service.
 */
async function createPasswordSetupLink(email) {
  try {
    const firebaseLink = await firebaseAuth.generatePasswordResetLink(email);
    const oobCode = new URL(firebaseLink).searchParams.get('oobCode');
    if (!oobCode) return undefined;
    return `${env.frontendUrl}/auth/action?mode=resetPassword&oobCode=${encodeURIComponent(oobCode)}`;
  } catch (error) {
    logger.warn(`Could not create a password set-up link for ${email}: ${error?.message}`);
    return undefined;
  }
}

export async function createDoctorAccount(profile) {
  const specialization = await specializationRepository.get(profile.specializationId);
  if (!specialization) {
    throw errors.validation('The selected specialization does not exist.', [
      { field: 'specializationId', message: 'Choose an existing specialization' },
    ]);
  }

  let authUser;
  try {
    authUser = await firebaseAuth.createUser({
      email: profile.email,
      displayName: profile.fullName,
      // Random throw-away password; the doctor sets a real one through the set-up link.
      password: `${randomBytes(24).toString('base64url')}aA1!`,
    });
  } catch (error) {
    if (error?.code === 'auth/email-already-exists') {
      throw errors.conflict('An account with this email address already exists.', 'EMAIL_IN_USE');
    }
    if (error?.code === 'auth/invalid-email') {
      throw errors.validation('Enter a valid email address.', [{ field: 'email', message: 'Enter a valid email address' }]);
    }
    throw error;
  }

  try {
    const doctor = await runTransaction(async (tx) => {
      const reservedId = await reserveId(tx, 'doctors');
      const timestamp = now();
      const availability = { ...defaultAvailability(reservedId.id), updatedAt: timestamp };
      const user = {
        uid: authUser.uid,
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        role: 'doctor',
        profileImage: profile.profileImage || '',
        accountStatus: 'ACTIVE',
        doctorId: reservedId.id,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const record = {
        doctorId: reservedId.id,
        uid: authUser.uid,
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        specializationId: profile.specializationId,
        qualifications: profile.qualifications,
        experience: profile.experience,
        biography: profile.biography || '',
        consultationFee: profile.consultationFee,
        profileImage: profile.profileImage || '',
        workingDays: availability.workingDays,
        workingHours: { startTime: availability.startTime, endTime: availability.endTime },
        appointmentDuration: availability.appointmentDuration,
        accountStatus: 'ACTIVE',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      reservedId.commit();
      await userRepository.create(authUser.uid, user, tx);
      await doctorRepository.create(record.doctorId, record, tx);
      await availabilityRepository.set(record.doctorId, availability, tx);
      return fromFirestore(record);
    });

    await setRoleClaim(authUser.uid, 'doctor');
    const passwordSetupLink = await createPasswordSetupLink(profile.email);
    return { doctor, passwordSetupLink };
  } catch (error) {
    // Do not leave a sign-in account behind without a profile.
    await firebaseAuth.deleteUser(authUser.uid).catch(() => {});
    throw error;
  }
}

/**
 * Enables or disables sign-in for an account and keeps the `users` document in
 * step. Disabling also revokes existing sessions, so access ends immediately.
 */
export async function setAccountStatus(uid, accountStatus) {
  if (!uid) return;
  const disabled = accountStatus !== 'ACTIVE';
  await userRepository.update(uid, { accountStatus, updatedAt: now() });
  try {
    await firebaseAuth.updateUser(uid, { disabled });
    if (disabled) await firebaseAuth.revokeRefreshTokens(uid);
  } catch (error) {
    logger.warn(`Could not update the sign-in state of ${uid}: ${error?.message}`);
  }
}
