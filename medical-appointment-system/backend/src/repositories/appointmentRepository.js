/**
 * `appointments` collection - keyed by appointmentId (APT0001, ...).
 * `bookingLocks` collection - one tiny document per doctor/day and patient/day
 * that every booking transaction reads and writes, which forces concurrent
 * bookings for the same day to run one after another (see business/booking.js).
 */
import { createRepository, db, now } from './baseRepository.js';

const base = createRepository('appointments');
const locks = db.collection('bookingLocks');

export const appointmentRepository = {
  ...base,

  listByDoctor: (doctorId, tx) => base.findWhere({ doctorId }, tx),
  listByPatient: (patientId, tx) => base.findWhere({ patientId }, tx),
  listByDoctorAndDate: (doctorId, appointmentDate, tx) => base.findWhere({ doctorId, appointmentDate }, tx),
  listByPatientAndDate: (patientId, appointmentDate, tx) => base.findWhere({ patientId, appointmentDate }, tx),

  /** Read phase: registers the lock documents with the transaction. */
  async readLocks(tx, keys) {
    await Promise.all(keys.map((key) => tx.get(locks.doc(key))));
  },

  /** Write phase: touching the lock makes concurrent transactions on the same key retry. */
  touchLocks(tx, keys) {
    keys.forEach((key) => tx.set(locks.doc(key), { updatedAt: now() }));
  },
};

export const lockKeys = {
  doctorDay: (doctorId, date) => `doctor_${doctorId}_${date}`,
  patientDay: (patientId, date) => `patient_${patientId}_${date}`,
};
