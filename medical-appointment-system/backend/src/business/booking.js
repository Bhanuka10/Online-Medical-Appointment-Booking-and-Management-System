/**
 * Appointment booking and rescheduling.
 *
 * Double-booking prevention
 * -------------------------
 * The reservation runs inside a Firestore transaction that
 *   1. reads a lock document for (doctor, date) and one for (patient, date),
 *   2. reads the doctor's availability and both parties' appointments that day,
 *   3. re-checks every rule against that consistent snapshot,
 *   4. writes the appointment and touches both lock documents.
 *
 * Firestore aborts and retries a transaction when a document it read was
 * changed by someone else before it commits. Because every booking for the
 * same doctor and day writes the same lock document, two concurrent requests
 * for one slot can never both commit: the second one is re-run, now sees the
 * first appointment, and fails with SLOT_UNAVAILABLE.
 */
import { appointmentRepository, lockKeys } from '../repositories/appointmentRepository.js';
import { availabilityRepository } from '../repositories/availabilityRepository.js';
import { doctorRepository } from '../repositories/doctorRepository.js';
import { patientRepository } from '../repositories/patientRepository.js';
import { settingsRepository } from '../repositories/settingsRepository.js';
import { reserveId } from '../repositories/counterRepository.js';
import { fromFirestore, now, runTransaction } from '../repositories/baseRepository.js';
import { Timestamp } from '../config/firebase.js';
import { buildDaySlots, overlaps, SLOT_HOLDING_STATUSES } from './slots.js';
import { OPEN_STATUSES, isParticipant } from './appointmentRules.js';
import { errors } from '../utils/errors.js';
import { addDays, timeToMinutes, today, zonedToUtc } from '../utils/dateTime.js';

/**
 * Validates the requested slot against the server clock and the doctor's
 * schedule, and returns the slot's start/end. Throws a ServiceError otherwise.
 */
function resolveSlot({ availability, date, time, appointments, settings, at }) {
  const startAt = zonedToUtc(date, time);

  if (startAt <= at) {
    throw errors.validation('Appointments cannot be booked in the past.', [
      { field: 'appointmentDate', message: 'Choose a date and time in the future' },
    ]);
  }
  const earliestStart = new Date(at.getTime() + settings.minLeadTimeMinutes * 60000);
  if (startAt < earliestStart) {
    throw errors.validation(
      `Appointments must be booked at least ${settings.minLeadTimeMinutes} minutes in advance.`,
      [{ field: 'appointmentTime', message: 'This slot starts too soon' }],
    );
  }
  const lastBookableDate = addDays(today(), settings.maxAdvanceBookingDays);
  if (date > lastBookableDate) {
    throw errors.validation(
      `Appointments can be booked at most ${settings.maxAdvanceBookingDays} days in advance.`,
      [{ field: 'appointmentDate', message: `Choose a date on or before ${lastBookableDate}` }],
    );
  }

  const day = buildDaySlots({ availability, date, appointments, earliestStart });
  if (!day.working) throw errors.conflict(day.note, 'SLOT_UNAVAILABLE');

  const slot = day.slots.find((item) => item.startTime === time);
  if (!slot) {
    throw errors.conflict(
      `${time} is not one of the doctor's appointment slots on ${date}.`,
      'INVALID_SLOT',
    );
  }
  if (slot.status === 'BOOKED') {
    throw errors.conflict('This time slot has just been booked by someone else. Please choose another slot.', 'SLOT_UNAVAILABLE');
  }
  return { startTime: slot.startTime, endTime: slot.endTime, startAt, endAt: zonedToUtc(date, slot.endTime) };
}

/**
 * Checks that the patient has no other open appointment that overlaps
 * with the chosen slot on the same day.
 * When rescheduling, `ignoreAppointmentId` skips the appointment being moved,
 * so it does not clash with itself.
 */
function assertPatientIsFree({ patientAppointments, slot, ignoreAppointmentId }) {
  const start = timeToMinutes(slot.startTime);
  const end = timeToMinutes(slot.endTime);
  const clash = patientAppointments.find(
    (appointment) =>
      appointment.appointmentId !== ignoreAppointmentId &&
      OPEN_STATUSES.includes(appointment.status) &&
      overlaps(start, end, timeToMinutes(appointment.startTime), timeToMinutes(appointment.endTime)),
  );
  if (clash) {
    throw errors.conflict(
      `You already have an appointment (${clash.appointmentId}) from ${clash.startTime} to ${clash.endTime} on that day.`,
      'PATIENT_DOUBLE_BOOKING',
    );
  }
}

/**
 * Loads a doctor and makes sure the doctor can take bookings.
 * Missing or non-ACTIVE doctors are treated as "not found",
 * so patients cannot book with a disabled account.
 */
async function loadBookableDoctor(doctorId) {
  const doctor = await doctorRepository.get(doctorId);
  if (!doctor || doctor.accountStatus !== 'ACTIVE') throw errors.notFound('Doctor');
  return doctor;
}

/**
 * Books a new appointment for `patient`. Returns the stored appointment.
 */
export async function bookAppointment({ patient, doctorId, date, time, reason }) {
  if (patient.accountStatus !== 'ACTIVE') throw errors.accountDisabled();
  const [doctor, settings] = await Promise.all([loadBookableDoctor(doctorId), settingsRepository.get()]);
  const locks = [lockKeys.doctorDay(doctorId, date), lockKeys.patientDay(patient.patientId, date)];

  return runTransaction(async (tx) => {
    // ---- read phase ----
    await appointmentRepository.readLocks(tx, locks);
    const reservedId = await reserveId(tx, 'appointments');
    const [availability, doctorAppointments, patientAppointments] = await Promise.all([
      availabilityRepository.get(doctorId, tx),
      appointmentRepository.listByDoctorAndDate(doctorId, date, tx),
      appointmentRepository.listByPatientAndDate(patient.patientId, date, tx),
    ]);

    // ---- validation against the transaction's snapshot ----
    const at = new Date();
    const slot = resolveSlot({ availability, date, time, appointments: doctorAppointments, settings, at });
    assertPatientIsFree({ patientAppointments, slot });

    // ---- write phase ----
    const timestamp = now();
    const appointment = {
      appointmentId: reservedId.id,
      patientId: patient.patientId,
      patientUid: patient.uid,
      doctorId,
      doctorUid: doctor.uid,
      appointmentDate: date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      startAtUtc: Timestamp.fromDate(slot.startAt),
      endAtUtc: Timestamp.fromDate(slot.endAt),
      reason,
      status: 'PENDING',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    reservedId.commit();
    await appointmentRepository.create(appointment.appointmentId, appointment, tx);
    appointmentRepository.touchLocks(tx, locks);
    return { appointment: fromFirestore(appointment), doctor };
  });
}

/**
 * Updates an open appointment: reason, doctor notes and/or a move to another
 * slot. Moving requires the new slot to be free and returns the appointment
 * to PENDING so the doctor can approve the new time.
 */
export async function updateAppointment({ appointmentId, auth, changes }) {
  const { appointmentDate, appointmentTime, reason, doctorNotes } = changes;
  const settings = await settingsRepository.get();

  return runTransaction(async (tx) => {
    const current = await appointmentRepository.get(appointmentId, tx);
    if (!current || !isParticipant(auth, current)) throw errors.notFound('Appointment');

    const isReschedule =
      (appointmentDate !== undefined || appointmentTime !== undefined) &&
      (appointmentDate ?? current.appointmentDate) + (appointmentTime ?? current.startTime) !==
        current.appointmentDate + current.startTime;

    const update = { updatedAt: now() };

    if (doctorNotes !== undefined) {
      if (auth.role === 'patient') throw errors.forbidden('Only the doctor can record consultation notes.');
      if (!['CONFIRMED', 'COMPLETED'].includes(current.status)) {
        throw errors.invalidState('Notes can only be recorded on confirmed or completed appointments.');
      }
      update.doctorNotes = doctorNotes;
    }

    if (reason !== undefined || isReschedule) {
      if (auth.role === 'doctor') {
        throw errors.forbidden('Doctors cannot change the reason or time of an appointment. Reject or cancel it instead.');
      }
      if (!OPEN_STATUSES.includes(current.status)) {
        throw errors.invalidState(`A ${current.status.toLowerCase().replace('_', '-')} appointment can no longer be changed.`);
      }
      if (auth.role === 'patient' && new Date(current.startAtUtc) <= new Date()) {
        throw errors.invalidState('This appointment has already started and can no longer be changed.');
      }
      if (reason !== undefined) update.reason = reason;
    }

    if (!isReschedule) {
      if (Object.keys(update).length === 1) {
        throw errors.validation('Nothing to update. Provide a new date/time, reason or doctor notes.');
      }
      await appointmentRepository.update(appointmentId, update, tx);
      return { appointment: { ...current, ...fromFirestore(update) }, rescheduled: false, previous: current };
    }

    // ---- reschedule: same guarantees as a new booking ----
    const date = appointmentDate ?? current.appointmentDate;
    const time = appointmentTime ?? current.startTime;
    const locks = [lockKeys.doctorDay(current.doctorId, date), lockKeys.patientDay(current.patientId, date)];
    await appointmentRepository.readLocks(tx, locks);
    const [doctor, patient, availability, doctorAppointments, patientAppointments] = await Promise.all([
      doctorRepository.get(current.doctorId, tx),
      patientRepository.get(current.patientId, tx),
      availabilityRepository.get(current.doctorId, tx),
      appointmentRepository.listByDoctorAndDate(current.doctorId, date, tx),
      appointmentRepository.listByPatientAndDate(current.patientId, date, tx),
    ]);
    if (!doctor || doctor.accountStatus !== 'ACTIVE') throw errors.conflict('This doctor is no longer available for booking.', 'SLOT_UNAVAILABLE');
    if (!patient) throw errors.notFound('Patient');

    const slot = resolveSlot({
      availability,
      date,
      time,
      // The appointment being moved must not block its own new slot.
      appointments: doctorAppointments.filter((item) => item.appointmentId !== appointmentId),
      settings,
      at: new Date(),
    });
    assertPatientIsFree({ patientAppointments, slot, ignoreAppointmentId: appointmentId });

    Object.assign(update, {
      appointmentDate: date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      startAtUtc: Timestamp.fromDate(slot.startAt),
      endAtUtc: Timestamp.fromDate(slot.endAt),
      status: 'PENDING',
      statusReason: null,
    });
    await appointmentRepository.update(appointmentId, update, tx);
    appointmentRepository.touchLocks(tx, locks);
    return { appointment: { ...current, ...fromFirestore(update) }, rescheduled: true, previous: current };
  });
}

/** Slots of a doctor for one date, as shown to people choosing a time. */
export async function getDaySlots(doctorId, date) {
  const [doctor, availability, settings, appointments] = await Promise.all([
    doctorRepository.get(doctorId),
    availabilityRepository.get(doctorId),
    settingsRepository.get(),
    appointmentRepository.listByDoctorAndDate(doctorId, date),
  ]);
  if (!doctor || doctor.accountStatus !== 'ACTIVE') throw errors.notFound('Doctor');

  const duration = availability?.appointmentDuration ?? 0;
  const base = { doctorId, date, appointmentDuration: duration };

  if (date < today()) return { ...base, working: false, note: 'This date is in the past.', slots: [] };
  if (date > addDays(today(), settings.maxAdvanceBookingDays)) {
    return {
      ...base,
      working: false,
      note: `Appointments can be booked at most ${settings.maxAdvanceBookingDays} days in advance.`,
      slots: [],
    };
  }

  const earliestStart = new Date(Date.now() + settings.minLeadTimeMinutes * 60000);
  const day = buildDaySlots({ availability, date, appointments, earliestStart });
  return { ...base, working: day.working, note: day.note, slots: day.slots };
}

export { SLOT_HOLDING_STATUSES };
