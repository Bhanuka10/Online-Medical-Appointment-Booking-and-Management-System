import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertValidAvailability, buildDaySlots, dayUnavailableReason, generateSlots } from '../../src/business/slots.js';
import { ServiceError } from '../../src/utils/errors.js';

const schedule = {
  workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
  startTime: '09:00',
  endTime: '12:00',
  appointmentDuration: 30,
  breaks: [{ startTime: '10:00', endTime: '10:30' }],
  blockedDates: [{ date: '2030-01-08', reason: 'Conference' }],
};
const MONDAY = '2030-01-07';
const TUESDAY_BLOCKED = '2030-01-08';
const SUNDAY = '2030-01-06';
const longAgo = new Date('2000-01-01T00:00:00Z');

test('generateSlots lays slots back to back and skips breaks', () => {
  assert.deepEqual(
    generateSlots(schedule).map((slot) => slot.startTime),
    ['09:00', '09:30', '10:30', '11:00', '11:30'],
  );
});

test('generateSlots never produces a slot that runs past the end time', () => {
  const slots = generateSlots({ ...schedule, breaks: [], appointmentDuration: 45, endTime: '11:00' });
  assert.deepEqual(slots, [
    { startTime: '09:00', endTime: '09:45' },
    { startTime: '09:45', endTime: '10:30' },
  ]);
});

test('a slot that would overlap a break resumes after the break', () => {
  const slots = generateSlots({ ...schedule, appointmentDuration: 40, breaks: [{ startTime: '10:00', endTime: '10:30' }] });
  assert.deepEqual(slots.map((slot) => slot.startTime), ['09:00', '10:30', '11:10']);
});

test('dayUnavailableReason reports non-working days and blocked dates', () => {
  assert.equal(dayUnavailableReason(schedule, MONDAY), null);
  assert.match(dayUnavailableReason(schedule, SUNDAY), /does not work on Sundays/);
  assert.match(dayUnavailableReason(schedule, TUESDAY_BLOCKED), /Conference/);
  assert.match(dayUnavailableReason(null, MONDAY), /not published a schedule/);
});

test('buildDaySlots marks booked slots and frees cancelled or rejected ones', () => {
  const appointments = [
    { startTime: '09:00', endTime: '09:30', status: 'CONFIRMED' },
    { startTime: '09:30', endTime: '10:00', status: 'CANCELLED' },
    { startTime: '10:30', endTime: '11:00', status: 'PENDING' },
    { startTime: '11:00', endTime: '11:30', status: 'REJECTED' },
  ];
  const day = buildDaySlots({ availability: schedule, date: MONDAY, appointments, earliestStart: longAgo });
  assert.equal(day.working, true);
  assert.deepEqual(
    day.slots.map((slot) => [slot.startTime, slot.status]),
    [
      ['09:00', 'BOOKED'],
      ['09:30', 'AVAILABLE'],
      ['10:30', 'BOOKED'],
      ['11:00', 'AVAILABLE'],
      ['11:30', 'AVAILABLE'],
    ],
  );
});

test('buildDaySlots detects overlap even when the slot duration changed after booking', () => {
  // Booked 09:15-10:00 under an older 45-minute schedule: blocks both 09:00 and 09:30.
  const appointments = [{ startTime: '09:15', endTime: '10:00', status: 'CONFIRMED' }];
  const day = buildDaySlots({ availability: schedule, date: MONDAY, appointments, earliestStart: longAgo });
  assert.deepEqual(day.slots.slice(0, 2).map((slot) => slot.status), ['BOOKED', 'BOOKED']);
});

test('buildDaySlots marks slots before the earliest bookable instant as PAST', () => {
  // 10:45 Asia/Colombo (UTC+05:30) = 05:15 UTC
  const earliestStart = new Date('2030-01-07T05:15:00Z');
  const day = buildDaySlots({ availability: schedule, date: MONDAY, appointments: [], earliestStart });
  assert.deepEqual(
    day.slots.map((slot) => [slot.startTime, slot.status]),
    [
      ['09:00', 'PAST'],
      ['09:30', 'PAST'],
      ['10:30', 'PAST'],
      ['11:00', 'AVAILABLE'],
      ['11:30', 'AVAILABLE'],
    ],
  );
});

test('buildDaySlots returns no slots on a blocked date', () => {
  const day = buildDaySlots({ availability: schedule, date: TUESDAY_BLOCKED, appointments: [], earliestStart: longAgo });
  assert.equal(day.working, false);
  assert.equal(day.slots.length, 0);
});

test('assertValidAvailability accepts a sensible schedule', () => {
  assert.doesNotThrow(() => assertValidAvailability(schedule));
});

test('assertValidAvailability rejects inconsistent schedules', () => {
  const invalid = [
    { ...schedule, startTime: '13:00' }, // start after end
    { ...schedule, breaks: [{ startTime: '08:00', endTime: '09:30' }] }, // break outside hours
    { ...schedule, breaks: [{ startTime: '10:00', endTime: '11:00' }, { startTime: '10:30', endTime: '11:30' }] }, // overlapping breaks
    { ...schedule, breaks: [{ startTime: '11:00', endTime: '10:00' }] }, // reversed break
    { ...schedule, appointmentDuration: 240 }, // no slot fits
    { ...schedule, workingDays: ['MON', 'MON'] }, // duplicate day
  ];
  for (const candidate of invalid) {
    assert.throws(
      () => assertValidAvailability(candidate),
      (error) => error instanceof ServiceError && error.code === 'VALIDATION_ERROR' && error.fieldErrors.length > 0,
    );
  }
});
