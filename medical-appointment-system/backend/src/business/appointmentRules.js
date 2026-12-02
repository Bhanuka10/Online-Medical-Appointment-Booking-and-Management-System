/**
 * Appointment life cycle and the rules about who may change it.
 *
 *                 +-> CONFIRMED -+-> COMPLETED
 *   PENDING ------+              +-> NO_SHOW
 *      |          +-> REJECTED   +-> CANCELLED
 *      +-> CANCELLED
 *
 * REJECTED, CANCELLED, COMPLETED and NO_SHOW are final.
 */
import { errors } from '../utils/errors.js';

export const OPEN_STATUSES = ['PENDING', 'CONFIRMED'];
export const FINAL_STATUSES = ['REJECTED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'];

const STATUS_LABELS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
  NO_SHOW: 'marked as no-show',
};

export const ACTIONS = {
  CONFIRM: { from: ['PENDING'], to: 'CONFIRMED', roles: ['doctor', 'admin'], verb: 'confirmed' },
  REJECT: { from: ['PENDING'], to: 'REJECTED', roles: ['doctor', 'admin'], verb: 'rejected' },
  CANCEL: { from: ['PENDING', 'CONFIRMED'], to: 'CANCELLED', roles: ['patient', 'doctor', 'admin'], verb: 'cancelled' },
  COMPLETE: { from: ['CONFIRMED'], to: 'COMPLETED', roles: ['doctor', 'admin'], verb: 'completed' },
  NO_SHOW: { from: ['CONFIRMED'], to: 'NO_SHOW', roles: ['doctor', 'admin'], verb: 'marked as no-show' },
};

export const isOpen = (appointment) => OPEN_STATUSES.includes(appointment.status);

/** Open and not finished yet - what patients and doctors see as "upcoming". */
export const isUpcoming = (appointment, at = new Date()) =>
  isOpen(appointment) && new Date(appointment.endAtUtc) > at;

/** True when the caller takes part in the appointment (or is an administrator). */
export function isParticipant(auth, appointment) {
  if (auth.role === 'admin') return true;
  if (auth.role === 'patient') return appointment.patientId === auth.patientId;
  if (auth.role === 'doctor') return appointment.doctorId === auth.doctorId;
  return false;
}

/** Callers must not learn whether an appointment they may not see exists. */
export function assertCanView(auth, appointment) {
  if (!appointment || !isParticipant(auth, appointment)) throw errors.notFound('Appointment');
}

/**
 * Checks that `auth` may perform `actionName` on `appointment` right now.
 * Throws the appropriate ServiceError otherwise.
 */
export function assertActionAllowed(actionName, appointment, auth, at = new Date()) {
  const action = ACTIONS[actionName];
  assertCanView(auth, appointment);

  if (!action.roles.includes(auth.role)) {
    throw errors.forbidden(`A ${auth.role} cannot perform this action on an appointment.`);
  }
  if (!action.from.includes(appointment.status)) {
    const current = STATUS_LABELS[appointment.status];
    if (actionName === 'CANCEL' && appointment.status === 'COMPLETED') {
      throw errors.invalidState('A completed appointment cannot be cancelled.');
    }
    throw errors.invalidState(`This appointment is already ${current} and cannot be ${action.verb}.`);
  }

  const start = new Date(appointment.startAtUtc);
  const end = new Date(appointment.endAtUtc);

  if (actionName === 'CONFIRM' && end <= at) {
    throw errors.invalidState('This appointment time has already passed, so it can no longer be confirmed.');
  }
  if (actionName === 'CANCEL' && auth.role === 'patient' && start <= at) {
    throw errors.invalidState('This appointment has already started and can no longer be cancelled.');
  }
  if ((actionName === 'COMPLETE' || actionName === 'NO_SHOW') && start > at) {
    throw errors.invalidState(
      `An appointment can only be ${action.verb} after its start time (${appointment.appointmentDate} ${appointment.startTime}).`,
    );
  }
  return action;
}
