/**
 * Slot generation - pure functions, no I/O, fully unit-tested.
 *
 * A doctor's availability is: working days + one start/end time + a slot
 * duration + optional breaks + blocked dates. Slots are laid out back to back
 * from startTime; a slot is dropped when it would run past endTime or overlap
 * a break.
 */
import { dayCodeOf, minutesToTime, timeToMinutes, zonedToUtc } from '../utils/dateTime.js';
import { errors } from '../utils/errors.js';

/** Statuses that occupy a slot. Rejected and cancelled appointments free it again. */
export const SLOT_HOLDING_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW'];

const DAY_NAMES = {
  MON: 'Mondays',
  TUE: 'Tuesdays',
  WED: 'Wednesdays',
  THU: 'Thursdays',
  FRI: 'Fridays',
  SAT: 'Saturdays',
  SUN: 'Sundays',
};

export const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

/** All slots of a working day, ignoring bookings: [{ startTime, endTime }]. */
export function generateSlots(availability) {
  const start = timeToMinutes(availability.startTime);
  const end = timeToMinutes(availability.endTime);
  const duration = availability.appointmentDuration;
  const breaks = (availability.breaks || []).map((item) => [timeToMinutes(item.startTime), timeToMinutes(item.endTime)]);

  const slots = [];
  let cursor = start;
  while (cursor + duration <= end) {
    const slotEnd = cursor + duration;
    const blocking = breaks.find(([breakStart, breakEnd]) => overlaps(cursor, slotEnd, breakStart, breakEnd));
    if (blocking) {
      cursor = blocking[1]; // continue right after the break
      continue;
    }
    slots.push({ startTime: minutesToTime(cursor), endTime: minutesToTime(slotEnd) });
    cursor = slotEnd;
  }
  return slots;
}

/** Why the doctor cannot be booked on this date, or null when it is a working day. */
export function dayUnavailableReason(availability, date) {
  if (!availability) return 'The doctor has not published a schedule yet.';
  const blocked = (availability.blockedDates || []).find((item) => item.date === date);
  if (blocked) return blocked.reason ? `The doctor is unavailable on this date (${blocked.reason}).` : 'The doctor is unavailable on this date.';
  const day = dayCodeOf(date);
  if (!availability.workingDays.includes(day)) return `The doctor does not work on ${DAY_NAMES[day]}.`;
  return null;
}

/**
 * Slots of one date with their bookable state.
 *   appointments  the doctor's appointments on that date (any status)
 *   earliestStart instants before this are no longer bookable (now + lead time)
 */
export function buildDaySlots({ availability, date, appointments, earliestStart }) {
  const reason = dayUnavailableReason(availability, date);
  if (reason) return { working: false, note: reason, slots: [] };

  const taken = appointments
    .filter((appointment) => SLOT_HOLDING_STATUSES.includes(appointment.status))
    .map((appointment) => [timeToMinutes(appointment.startTime), timeToMinutes(appointment.endTime)]);

  const slots = generateSlots(availability).map((slot) => {
    const start = timeToMinutes(slot.startTime);
    const end = timeToMinutes(slot.endTime);
    let status = 'AVAILABLE';
    if (taken.some(([takenStart, takenEnd]) => overlaps(start, end, takenStart, takenEnd))) status = 'BOOKED';
    else if (zonedToUtc(date, slot.startTime) < earliestStart) status = 'PAST';
    return { ...slot, available: status === 'AVAILABLE', status };
  });

  return { working: true, note: null, slots };
}

/** Validates the shape of a schedule before it is saved. Throws a VALIDATION_ERROR. */
export function assertValidAvailability(availability) {
  const fieldErrors = [];
  const start = timeToMinutes(availability.startTime);
  const end = timeToMinutes(availability.endTime);

  if (new Set(availability.workingDays).size !== availability.workingDays.length) {
    fieldErrors.push({ field: 'workingDays', message: 'Each working day may be listed only once' });
  }
  if (start >= end) {
    fieldErrors.push({ field: 'endTime', message: 'End time must be later than start time' });
  }

  const breaks = [...(availability.breaks || [])].sort((a, b) => a.startTime.localeCompare(b.startTime));
  breaks.forEach((item, index) => {
    const breakStart = timeToMinutes(item.startTime);
    const breakEnd = timeToMinutes(item.endTime);
    if (breakStart >= breakEnd) {
      fieldErrors.push({ field: 'breaks', message: `Break ${item.startTime}-${item.endTime}: end must be later than start` });
    } else if (breakStart < start || breakEnd > end) {
      fieldErrors.push({ field: 'breaks', message: `Break ${item.startTime}-${item.endTime} must be inside the working hours` });
    }
    const previous = breaks[index - 1];
    if (previous && timeToMinutes(previous.endTime) > breakStart) {
      fieldErrors.push({ field: 'breaks', message: `Break ${item.startTime}-${item.endTime} overlaps another break` });
    }
  });

  if (fieldErrors.length === 0 && generateSlots(availability).length === 0) {
    fieldErrors.push({
      field: 'appointmentDuration',
      message: 'These working hours and breaks leave no room for a single appointment slot',
    });
  }

  if (fieldErrors.length > 0) {
    throw errors.validation(`Validation failed - ${fieldErrors[0].field}: ${fieldErrors[0].message}`, fieldErrors);
  }
}
