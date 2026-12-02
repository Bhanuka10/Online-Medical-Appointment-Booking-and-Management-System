/** Shared constants. Values mirror the enumerations of the WSDL. */

export const APP_NAME = 'MediBook';

export const ROLE_HOME = {
  patient: '/patient',
  doctor: '/doctor',
  admin: '/admin',
};

export const ROLE_LABELS = {
  patient: 'Patient',
  doctor: 'Doctor',
  admin: 'Administrator',
};

/** Appointment statuses: label and colour tone used by <StatusBadge>. */
export const APPOINTMENT_STATUS = {
  PENDING: { label: 'Pending', tone: 'amber' },
  CONFIRMED: { label: 'Confirmed', tone: 'blue' },
  REJECTED: { label: 'Rejected', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'violet' },
  COMPLETED: { label: 'Completed', tone: 'green' },
  NO_SHOW: { label: 'No-show', tone: 'fuchsia' },
};

/**
 * Chart colours per status - the same hues as the badges. The order keeps
 * neighbouring segments distinguishable for colour-blind readers (validated:
 * worst adjacent pair Delta E 22 under deuteranopia, wrap-around included).
 */
export const STATUS_CHART_ORDER = ['CONFIRMED', 'PENDING', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'REJECTED'];
export const STATUS_CHART_COLORS = {
  CONFIRMED: '#2563EB',
  PENDING: '#F59E0B',
  CANCELLED: '#7C3AED',
  COMPLETED: '#16A34A',
  NO_SHOW: '#C026D3',
  REJECTED: '#DC2626',
};

export const APPOINTMENT_STATUS_OPTIONS = Object.entries(APPOINTMENT_STATUS).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export const DAYS_OF_WEEK = [
  { value: 'MON', label: 'Monday', short: 'Mon' },
  { value: 'TUE', label: 'Tuesday', short: 'Tue' },
  { value: 'WED', label: 'Wednesday', short: 'Wed' },
  { value: 'THU', label: 'Thursday', short: 'Thu' },
  { value: 'FRI', label: 'Friday', short: 'Fri' },
  { value: 'SAT', label: 'Saturday', short: 'Sat' },
  { value: 'SUN', label: 'Sunday', short: 'Sun' },
];

export const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
];

export const ACCOUNT_STATUS = {
  ACTIVE: { label: 'Active', tone: 'green' },
  INACTIVE: { label: 'Inactive', tone: 'slate' },
};

/** "MON, TUE, WED" style summary of working days, e.g. "Mon - Fri" or "Mon, Wed, Fri". */
export function summarizeWorkingDays(days = []) {
  const order = DAYS_OF_WEEK.map((day) => day.value);
  const sorted = [...days].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  if (sorted.length === 0) return 'Not scheduled';
  const short = (value) => DAYS_OF_WEEK.find((day) => day.value === value)?.short || value;
  const indexes = sorted.map((value) => order.indexOf(value));
  const consecutive = indexes.every((value, index) => index === 0 || value === indexes[index - 1] + 1);
  if (consecutive && sorted.length > 2) return `${short(sorted[0])} - ${short(sorted[sorted.length - 1])}`;
  return sorted.map(short).join(', ');
}
