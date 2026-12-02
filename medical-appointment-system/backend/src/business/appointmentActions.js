/**
 * Status changes of an appointment (confirm, reject, cancel, complete,
 * no-show) and the notifications that follow them.
 */
import { appointmentRepository } from '../repositories/appointmentRepository.js';
import { doctorRepository } from '../repositories/doctorRepository.js';
import { patientRepository } from '../repositories/patientRepository.js';
import { db, fromFirestore, now, runTransaction } from '../repositories/baseRepository.js';
import { assertActionAllowed, isUpcoming } from './appointmentRules.js';
import { logActivity, notify } from './events.js';
import { formatDateLong, formatTime12 } from '../utils/dateTime.js';

export const describeWhen = (appointment) =>
  `${formatDateLong(appointment.appointmentDate)} at ${formatTime12(appointment.startTime)}`;

const ACTIVITY_ACTION = {
  CONFIRM: 'APPOINTMENT_CONFIRMED',
  REJECT: 'APPOINTMENT_REJECTED',
  CANCEL: 'APPOINTMENT_CANCELLED',
  COMPLETE: 'APPOINTMENT_COMPLETED',
  NO_SHOW: 'APPOINTMENT_NO_SHOW',
};

/** Tells the other party (or both, when an administrator acted) what happened. */
async function notifyStatusChange(actionName, appointment, auth, reason) {
  const [doctor, patient] = await Promise.all([
    doctorRepository.get(appointment.doctorId),
    patientRepository.get(appointment.patientId),
  ]);
  const when = describeWhen(appointment);
  const doctorName = doctor?.fullName || 'the doctor';
  const patientName = patient?.fullName || 'The patient';
  const because = reason ? ` Reason: ${reason}` : '';
  const toPatient = (title, message, type) => notify(appointment.patientUid, { title, message, type });
  const toDoctor = (title, message, type) => notify(appointment.doctorUid, { title, message, type });

  switch (actionName) {
    case 'CONFIRM':
      return toPatient('Appointment confirmed', `${doctorName} confirmed your appointment on ${when}.`, 'APPOINTMENT_CONFIRMED');
    case 'REJECT':
      return toPatient(
        'Appointment request declined',
        `${doctorName} could not accept your appointment request for ${when}.${because}`,
        'APPOINTMENT_REJECTED',
      );
    case 'COMPLETE':
      return toPatient('Appointment completed', `Your appointment with ${doctorName} on ${when} was marked as completed.`, 'APPOINTMENT_COMPLETED');
    case 'NO_SHOW':
      return toPatient('Missed appointment', `You were marked as absent for your appointment with ${doctorName} on ${when}.`, 'APPOINTMENT_NO_SHOW');
    case 'CANCEL': {
      const tasks = [];
      if (auth.role === 'patient') {
        tasks.push(toPatient('Appointment cancelled', `You cancelled your appointment with ${doctorName} on ${when}.`, 'APPOINTMENT_CANCELLED'));
        tasks.push(toDoctor('Appointment cancelled by patient', `${patientName} cancelled the appointment on ${when}.${because}`, 'APPOINTMENT_CANCELLED'));
      } else {
        const by = auth.role === 'doctor' ? doctorName : 'the hospital administration';
        tasks.push(toPatient('Appointment cancelled', `Your appointment with ${doctorName} on ${when} was cancelled by ${by}.${because}`, 'APPOINTMENT_CANCELLED'));
        if (auth.role === 'admin') {
          tasks.push(toDoctor('Appointment cancelled', `The appointment with ${patientName} on ${when} was cancelled by the administration.${because}`, 'APPOINTMENT_CANCELLED'));
        }
      }
      return Promise.all(tasks);
    }
    default:
      return undefined;
  }
}

/**
 * Applies one status action inside a transaction, so that two people acting
 * on the same appointment at once cannot both succeed.
 */
export async function changeAppointmentStatus({ actionName, appointmentId, auth, reason, doctorNotes }) {
  const updated = await runTransaction(async (tx) => {
    const appointment = await appointmentRepository.get(appointmentId, tx);
    const action = assertActionAllowed(actionName, appointment, auth);

    const update = { status: action.to, updatedAt: now() };
    if (reason !== undefined) update.statusReason = reason;
    if (doctorNotes !== undefined) update.doctorNotes = doctorNotes;
    if (actionName === 'CANCEL') update.cancelledBy = auth.role;

    await appointmentRepository.update(appointmentId, update, tx);
    return { ...appointment, ...fromFirestore(update) };
  });

  await Promise.all([
    notifyStatusChange(actionName, updated, auth, reason),
    logActivity(
      auth,
      ACTIVITY_ACTION[actionName],
      `Appointment ${updated.appointmentId} (${updated.appointmentDate} ${updated.startTime}) ${updated.status.toLowerCase().replace('_', '-')}`,
    ),
  ]);
  return updated;
}

/**
 * Cancels every upcoming open appointment of a doctor or patient whose
 * account is being deactivated, and notifies the other party.
 * Returns the number of cancelled appointments.
 */
export async function cancelUpcomingAppointments({ doctorId, patientId, reason }) {
  const appointments = doctorId
    ? await appointmentRepository.listByDoctor(doctorId)
    : await appointmentRepository.listByPatient(patientId);
  const upcoming = appointments.filter((appointment) => isUpcoming(appointment));
  if (upcoming.length === 0) return 0;

  const timestamp = now();
  for (let index = 0; index < upcoming.length; index += 400) {
    const batch = db.batch();
    upcoming.slice(index, index + 400).forEach((appointment) => {
      batch.update(appointmentRepository.ref(appointment.appointmentId), {
        status: 'CANCELLED',
        statusReason: reason,
        cancelledBy: 'admin',
        updatedAt: timestamp,
      });
    });
    await batch.commit();
  }

  await Promise.all(
    upcoming.map((appointment) =>
      notify(doctorId ? appointment.patientUid : appointment.doctorUid, {
        title: 'Appointment cancelled',
        message: `The appointment on ${describeWhen(appointment)} was cancelled. Reason: ${reason}`,
        type: 'APPOINTMENT_CANCELLED',
      }),
    ),
  );
  return upcoming.length;
}
