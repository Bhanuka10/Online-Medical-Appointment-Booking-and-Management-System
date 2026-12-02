import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  dayCodeOf,
  daysBetween,
  formatDateLong,
  formatTime12,
  isValidDateString,
  isValidTimeString,
  minutesToTime,
  timeToMinutes,
  toZonedDateString,
  toZonedTimeString,
  zonedToUtc,
} from '../../src/utils/dateTime.js';

const COLOMBO = 'Asia/Colombo';

test('zonedToUtc converts Asia/Colombo wall time (UTC+05:30) to UTC', () => {
  assert.equal(zonedToUtc('2026-12-10', '10:30', COLOMBO).toISOString(), '2026-12-10T05:00:00.000Z');
  // Early morning local time falls on the previous UTC day.
  assert.equal(zonedToUtc('2026-12-10', '02:00', COLOMBO).toISOString(), '2026-12-09T20:30:00.000Z');
});

test('zonedToUtc handles daylight-saving timezones', () => {
  assert.equal(zonedToUtc('2026-01-15', '09:00', 'Europe/London').toISOString(), '2026-01-15T09:00:00.000Z');
  assert.equal(zonedToUtc('2026-07-15', '09:00', 'Europe/London').toISOString(), '2026-07-15T08:00:00.000Z');
});

test('UTC instants are displayed in the hospital timezone', () => {
  const instant = new Date('2026-12-09T20:30:00Z');
  assert.equal(toZonedDateString(instant, COLOMBO), '2026-12-10');
  assert.equal(toZonedTimeString(instant, COLOMBO), '02:00');
});

test('date and time strings are validated strictly', () => {
  assert.equal(isValidDateString('2026-12-10'), true);
  assert.equal(isValidDateString('2028-02-29'), true); // leap year
  assert.equal(isValidDateString('2026-02-29'), false);
  assert.equal(isValidDateString('2026-13-01'), false);
  assert.equal(isValidDateString('10-12-2026'), false);
  assert.equal(isValidDateString(''), false);
  assert.equal(isValidTimeString('00:00'), true);
  assert.equal(isValidTimeString('23:59'), true);
  assert.equal(isValidTimeString('24:00'), false);
  assert.equal(isValidTimeString('9:30'), false);
});

test('calendar helpers', () => {
  assert.equal(dayCodeOf('2026-12-10'), 'THU');
  assert.equal(dayCodeOf('2026-12-13'), 'SUN');
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(daysBetween('2026-12-01', '2026-12-31'), 30);
  assert.equal(timeToMinutes('10:30'), 630);
  assert.equal(minutesToTime(630), '10:30');
  assert.equal(formatTime12('14:05'), '2:05 PM');
  assert.equal(formatTime12('00:15'), '12:15 AM');
  assert.equal(formatDateLong('2026-12-10'), 'Thu, 10 Dec 2026');
});
