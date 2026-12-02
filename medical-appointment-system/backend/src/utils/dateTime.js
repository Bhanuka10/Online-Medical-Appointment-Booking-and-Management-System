/**
 * Date and time helpers.
 *
 * Storage rule: every instant is stored in UTC (Firestore Timestamp).
 * Display rule: dates and times shown to people are in the hospital timezone
 * (APP_TIMEZONE, default Asia/Colombo). Appointment documents therefore keep
 * both the local calendar values (appointmentDate, startTime, endTime) and the
 * exact UTC instants (startAtUtc, endAtUtc).
 */
import { env } from '../config/env.js';

const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const pad = (n) => String(n).padStart(2, '0');

function zoneParts(date, timeZone = env.timezone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

/** Offset of the timezone from UTC, in minutes, at the given instant. */
function offsetMinutes(date, timeZone = env.timezone) {
  const p = zoneParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

export function isValidDateString(value) {
  const m = DATE_RE.exec(value || '');
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

export const isValidTimeString = (value) => TIME_RE.test(value || '');

export function timeToMinutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes) {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** Converts a local date + time in the hospital timezone to the UTC instant. */
export function zonedToUtc(dateString, timeString, timeZone = env.timezone) {
  const [y, mo, d] = dateString.split('-').map(Number);
  const [h, mi] = timeString.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi, 0);
  let result = guess - offsetMinutes(new Date(guess), timeZone) * 60000;
  // Second pass keeps the result correct across daylight-saving transitions.
  const offset = offsetMinutes(new Date(result), timeZone);
  result = guess - offset * 60000;
  return new Date(result);
}

/** Local calendar date (YYYY-MM-DD) of an instant in the hospital timezone. */
export function toZonedDateString(date = new Date(), timeZone = env.timezone) {
  const p = zoneParts(date, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Local wall-clock time (HH:mm) of an instant in the hospital timezone. */
export function toZonedTimeString(date = new Date(), timeZone = env.timezone) {
  const p = zoneParts(date, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export const today = () => toZonedDateString(new Date());

/** Day code (MON..SUN) of a calendar date. Pure calendar arithmetic. */
export function dayCodeOf(dateString) {
  const [y, mo, d] = dateString.split('-').map(Number);
  return DAY_CODES[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
}

export function addDays(dateString, days) {
  const [y, mo, d] = dateString.split('-').map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Whole days from one calendar date to another (b - a). */
export function daysBetween(a, b) {
  const toUtc = (s) => {
    const [y, mo, d] = s.split('-').map(Number);
    return Date.UTC(y, mo - 1, d);
  };
  return Math.round((toUtc(b) - toUtc(a)) / 86400000);
}

/** "2026-12-10" -> "Thu, 10 Dec 2026" */
export function formatDateLong(dateString) {
  const [y, mo, d] = dateString.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, mo - 1, d)));
}

/** "14:30" -> "2:30 PM" */
export function formatTime12(time) {
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${suffix}`;
}
