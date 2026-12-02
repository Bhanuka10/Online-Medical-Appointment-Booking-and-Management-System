/**
 * Resource-level authorization helpers.
 *
 * Identifiers that arrive in the request XML (patientId, doctorId) are only a
 * statement of intent. These helpers compare them with the authenticated
 * identity (req.auth, built from the verified token and the `users`
 * collection) and refuse anything the caller does not own.
 */
import { errors } from '../utils/errors.js';

/** The doctor a doctor/admin call applies to. Doctors can only ever act on themselves. */
export function resolveDoctorId(auth, requestedDoctorId) {
  if (auth.role === 'doctor') {
    if (requestedDoctorId && requestedDoctorId !== auth.doctorId) {
      throw errors.forbidden("You cannot access another doctor's data.");
    }
    return auth.doctorId;
  }
  if (!requestedDoctorId) {
    throw errors.validation('doctorId is required.', [{ field: 'doctorId', message: 'Doctor ID is required' }]);
  }
  return requestedDoctorId;
}

/** The patient a patient/admin call applies to. Patients can only ever act on themselves. */
export function resolvePatientId(auth, requestedPatientId) {
  if (auth.role === 'patient') {
    if (requestedPatientId && requestedPatientId !== auth.patientId) {
      throw errors.forbidden("You cannot access another patient's data.");
    }
    return auth.patientId;
  }
  if (!requestedPatientId) {
    throw errors.validation('patientId is required.', [{ field: 'patientId', message: 'Patient ID is required' }]);
  }
  return requestedPatientId;
}
