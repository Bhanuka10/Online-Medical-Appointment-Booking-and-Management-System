/**
 * AvailabilityService - bookable slots and the doctor's weekly schedule.
 */
import { defineOperation } from '../operation.js';
import { v, z } from '../../business/validation.js';
import { resolveDoctorId } from '../../business/access.js';
import { getDaySlots } from '../../business/booking.js';
import { assertValidAvailability } from '../../business/slots.js';
import { isOpen } from '../../business/appointmentRules.js';
import { presentAvailability } from '../../business/presenters.js';
import { logActivity } from '../../business/events.js';
import { availabilityRepository, defaultAvailability } from '../../repositories/availabilityRepository.js';
import { doctorRepository } from '../../repositories/doctorRepository.js';
import { appointmentRepository, lockKeys } from '../../repositories/appointmentRepository.js';
import { fromFirestore, now, runTransaction } from '../../repositories/baseRepository.js';
import { errors } from '../../utils/errors.js';
import { formatDateLong, today } from '../../utils/dateTime.js';

const breakSchema = z.object({
  startTime: v.time('Break start'),
  endTime: v.time('Break end'),
  label: v.optionalText('Break label', 60),
});

const scheduleFields = {
  workingDays: z.array(v.dayOfWeek).min(1, 'Select at least one working day').max(7),
  startTime: v.time('Start time'),
  endTime: v.time('End time'),
  appointmentDuration: v
    .int('Appointment duration', 5, 240)
    .refine((value) => value % 5 === 0, 'Appointment duration must be a multiple of 5 minutes'),
  breaks: z.array(breakSchema).max(6, 'At most 6 breaks are allowed'),
};

/**
 * Saves the weekly schedule and mirrors the summary fields onto the doctor
 * document (they are shown on doctor cards without loading the schedule).
 */
async function saveSchedule(doctorId, changes, auth, replace) {
  const availability = await runTransaction(async (tx) => {
    const [doctor, stored] = await Promise.all([
      doctorRepository.get(doctorId, tx),
      availabilityRepository.get(doctorId, tx),
    ]);
    if (!doctor) throw errors.notFound('Doctor');
    const current = stored || defaultAvailability(doctorId);

    const next = {
      ...current,
      ...changes,
      // A full replacement without <breaks> means "no breaks".
      breaks: changes.breaks ?? (replace ? [] : current.breaks || []),
      blockedDates: current.blockedDates || [],
      updatedAt: now(),
    };
    assertValidAvailability(next);
    next.breaks = [...next.breaks].sort((a, b) => a.startTime.localeCompare(b.startTime));

    await availabilityRepository.set(doctorId, next, tx);
    await doctorRepository.update(
      doctorId,
      {
        workingDays: next.workingDays,
        workingHours: { startTime: next.startTime, endTime: next.endTime },
        appointmentDuration: next.appointmentDuration,
        updatedAt: next.updatedAt,
      },
      tx,
    );
    return fromFirestore(next);
  });

  await logActivity(auth, 'AVAILABILITY_UPDATED', `Weekly schedule of ${doctorId} was updated`);
  return availability;
}

export const availabilityService = {
  GetAvailableSlots: defineOperation('GetAvailableSlots', {
    schema: z.object({ doctorId: v.id('Doctor ID'), date: v.date('Date') }),
    handler: async ({ doctorId, date }) => {
      const day = await getDaySlots(doctorId, date);
      const availableCount = day.slots.filter((slot) => slot.available).length;
      return {
        message: day.working ? `${availableCount} slot(s) available` : day.note,
        doctorId: day.doctorId,
        date: day.date,
        working: day.working,
        note: day.note || undefined,
        appointmentDuration: day.appointmentDuration,
        availableCount,
        slots: day.slots,
      };
    },
  }),

  SetDoctorAvailability: defineOperation('SetDoctorAvailability', {
    schema: z.object({
      doctorId: v.id('Doctor ID').optional(),
      workingDays: scheduleFields.workingDays,
      startTime: scheduleFields.startTime,
      endTime: scheduleFields.endTime,
      appointmentDuration: scheduleFields.appointmentDuration,
      breaks: scheduleFields.breaks.optional(),
    }),
    handler: async ({ doctorId, ...schedule }, { auth }) => {
      const availability = await saveSchedule(resolveDoctorId(auth, doctorId), schedule, auth, true);
      return { message: 'Availability saved', availability: presentAvailability(availability) };
    },
  }),

  UpdateDoctorAvailability: defineOperation('UpdateDoctorAvailability', {
    schema: z.object({
      doctorId: v.id('Doctor ID').optional(),
      workingDays: scheduleFields.workingDays.optional(),
      startTime: scheduleFields.startTime.optional(),
      endTime: scheduleFields.endTime.optional(),
      appointmentDuration: scheduleFields.appointmentDuration.optional(),
      breaks: scheduleFields.breaks.optional(),
    }),
    handler: async ({ doctorId, ...changes }, { auth }) => {
      const provided = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
      if (Object.keys(provided).length === 0) throw errors.validation('Provide at least one field to update.');
      const availability = await saveSchedule(resolveDoctorId(auth, doctorId), provided, auth, false);
      return { message: 'Availability updated', availability: presentAvailability(availability) };
    },
  }),

  BlockDoctorDate: defineOperation('BlockDoctorDate', {
    schema: z.object({
      doctorId: v.id('Doctor ID').optional(),
      date: v.date('Date').refine((value) => value >= today(), 'You can only block today or a future date'),
      reason: v.optionalText('Reason', 120),
    }),
    handler: async ({ doctorId, date, reason }, { auth }) => {
      const resolvedId = resolveDoctorId(auth, doctorId);
      const lock = [lockKeys.doctorDay(resolvedId, date)];

      const availability = await runTransaction(async (tx) => {
        // Same lock as bookings: a booking and a block for the same day cannot interleave.
        await appointmentRepository.readLocks(tx, lock);
        const [stored, appointments] = await Promise.all([
          availabilityRepository.get(resolvedId, tx),
          appointmentRepository.listByDoctorAndDate(resolvedId, date, tx),
        ]);
        if (!stored) throw errors.notFound('Availability');
        if ((stored.blockedDates || []).some((item) => item.date === date)) {
          throw errors.conflict(`${formatDateLong(date)} is already blocked.`, 'DATE_ALREADY_BLOCKED');
        }
        const open = appointments.filter(isOpen);
        if (open.length > 0) {
          throw errors.conflict(
            `There ${open.length === 1 ? 'is 1 open appointment' : `are ${open.length} open appointments`} on ${formatDateLong(date)}. Cancel or reject ${open.length === 1 ? 'it' : 'them'} before blocking the date.`,
            'DATE_HAS_APPOINTMENTS',
          );
        }
        const next = {
          ...stored,
          blockedDates: [...(stored.blockedDates || []), { date, reason: reason || '' }],
          updatedAt: now(),
        };
        await availabilityRepository.set(resolvedId, next, tx);
        appointmentRepository.touchLocks(tx, lock);
        return fromFirestore(next);
      });

      await logActivity(auth, 'DATE_BLOCKED', `${resolvedId} blocked ${date}${reason ? ` (${reason})` : ''}`);
      return { message: `${formatDateLong(date)} is now blocked`, availability: presentAvailability(availability) };
    },
  }),

  RemoveBlockedDate: defineOperation('RemoveBlockedDate', {
    schema: z.object({ doctorId: v.id('Doctor ID').optional(), date: v.date('Date') }),
    handler: async ({ doctorId, date }, { auth }) => {
      const resolvedId = resolveDoctorId(auth, doctorId);
      const availability = await runTransaction(async (tx) => {
        const stored = await availabilityRepository.get(resolvedId, tx);
        if (!stored) throw errors.notFound('Availability');
        const remaining = (stored.blockedDates || []).filter((item) => item.date !== date);
        if (remaining.length === (stored.blockedDates || []).length) throw errors.notFound('Blocked date');
        const next = { ...stored, blockedDates: remaining, updatedAt: now() };
        await availabilityRepository.set(resolvedId, next, tx);
        return fromFirestore(next);
      });

      await logActivity(auth, 'DATE_UNBLOCKED', `${resolvedId} unblocked ${date}`);
      return { message: `${formatDateLong(date)} is bookable again`, availability: presentAvailability(availability) };
    },
  }),
};
