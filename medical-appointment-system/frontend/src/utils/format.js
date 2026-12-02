/**
 * Formatting and small date helpers.
 *
 * The service stores instants in UTC and speaks in hospital-local dates
 * ("2026-12-10") and times ("14:30"). Everything is displayed in the
 * configured hospital timezone (Asia/Colombo), whatever the browser's own
 * timezone is.
 */
export const TIMEZONE = import.meta.env.VITE_APP_TIMEZONE || 'Asia/Colombo';

const pad = (value) => String(value).padStart(2, '0');
const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** Joins class names, skipping falsy values. */
export const cn = (...classes) => classes.filter(Boolean).join(' ');

const utcDate = (dateString) => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

/** Today's calendar date in the hospital timezone, as YYYY-MM-DD. */
export function todayInZone() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function addDays(dateString, days) {
  const date = utcDate(dateString);
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** MON..SUN for a YYYY-MM-DD date. */
export const dayCodeOf = (dateString) => DAY_CODES[utcDate(dateString).getUTCDay()];

/** "2026-12-10" -> "Thu, 10 Dec 2026" (variant: 'long' | 'short' | 'weekday' | 'full'). */
export function formatDate(dateString, variant = 'long') {
  if (!dateString) return '-';
  const options = {
    long: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
    short: { day: 'numeric', month: 'short', year: 'numeric' },
    weekday: { weekday: 'long' },
    full: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
    dayMonth: { day: 'numeric', month: 'short' },
  }[variant];
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(utcDate(dateString));
}

/** "14:30" -> "2:30 PM" */
export function formatTime(time) {
  if (!time) return '-';
  const [hours, minutes] = time.split(':').map(Number);
  return `${hours % 12 === 0 ? 12 : hours % 12}:${pad(minutes)} ${hours >= 12 ? 'PM' : 'AM'}`;
}

export const formatTimeRange = (start, end) => `${formatTime(start)} - ${formatTime(end)}`;

/** ISO instant -> "10 Dec 2026, 2:30 PM" in the hospital timezone. */
export function formatDateTime(isoString) {
  if (!isoString) return '-';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(new Date(isoString))
    .replace(/\b(am|pm)\b/, (match) => match.toUpperCase());
}

/** ISO instant -> "5 minutes ago", "yesterday", "3 days ago", or a date for older values. */
export function timeAgo(isoString) {
  if (!isoString) return '';
  const seconds = Math.round((Date.now() - new Date(isoString).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return formatDateTime(isoString).split(',')[0];
}

/** Friendly label for a date relative to today: "Today", "Tomorrow" or the formatted date. */
export function relativeDay(dateString) {
  const today = todayInZone();
  if (dateString === today) return 'Today';
  if (dateString === addDays(today, 1)) return 'Tomorrow';
  if (dateString === addDays(today, -1)) return 'Yesterday';
  return formatDate(dateString);
}

export const formatCurrency = (amount) =>
  `LKR ${new Intl.NumberFormat('en-LK', { maximumFractionDigits: 0 }).format(Number(amount) || 0)}`;

export const formatNumber = (value) => new Intl.NumberFormat('en-US').format(Number(value) || 0);

export function initials(name = '') {
  const words = name.replace(/^Dr\.?\s+/i, '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
}

/** Age in whole years from a YYYY-MM-DD date of birth. */
export function ageFrom(dateOfBirth) {
  if (!dateOfBirth) return null;
  const today = todayInZone();
  let age = Number(today.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
  if (today.slice(5) < dateOfBirth.slice(5)) age -= 1;
  return age;
}

/** "MALE" -> "Male", "NO_SHOW" -> "No show" */
export const titleCase = (value = '') =>
  value.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase());
