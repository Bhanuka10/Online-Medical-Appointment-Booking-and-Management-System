/**
 * Reusable Zod building blocks for validating decoded SOAP requests.
 * Every operation validates its input on the server, whatever the client did.
 */
import { z } from 'zod';
import {
  ACCOUNT_STATUSES,
  APPOINTMENT_STATUSES,
  DAYS_OF_WEEK,
  GENDERS,
  SPECIALIZATION_ACTIONS,
} from '../soap/definitions/contract.js';
import { isValidDateString, isValidTimeString } from '../utils/dateTime.js';

const text = (label, min, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

export const v = {
  id: (label = 'Identifier') =>
    z
      .string({ error: `${label} is required` })
      .trim()
      .min(1, `${label} is required`)
      .max(128, `${label} is too long`)
      .regex(/^[A-Za-z0-9_-]+$/, `${label} contains invalid characters`),
  fullName: text('Full name', 2, 80),
  email: z
    .string({ error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .max(254, 'Email address is too long')
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address'),
  phone: z
    .string({ error: 'Phone number is required' })
    .trim()
    .regex(/^\+?[0-9][0-9\s-]{7,17}$/, 'Enter a valid phone number (8-15 digits, optional leading +)'),
  address: text('Address', 5, 200),
  date: (label = 'Date') =>
    z.string({ error: `${label} is required` }).refine(isValidDateString, `${label} must be a valid date in the format YYYY-MM-DD`),
  time: (label = 'Time') =>
    z.string({ error: `${label} is required` }).refine(isValidTimeString, `${label} must be a valid time in the format HH:mm`),
  text,
  optionalText: (label, max) => z.string().trim().max(max, `${label} must be at most ${max} characters`).optional(),
  gender: z.enum(GENDERS, { error: `Gender must be one of ${GENDERS.join(', ')}` }),
  accountStatus: z.enum(ACCOUNT_STATUSES, { error: `Account status must be one of ${ACCOUNT_STATUSES.join(', ')}` }),
  appointmentStatus: z.enum(APPOINTMENT_STATUSES, { error: `Status must be one of ${APPOINTMENT_STATUSES.join(', ')}` }),
  dayOfWeek: z.enum(DAYS_OF_WEEK, { error: `Day must be one of ${DAYS_OF_WEEK.join(', ')}` }),
  specializationAction: z.enum(SPECIALIZATION_ACTIONS, {
    error: `Action must be one of ${SPECIALIZATION_ACTIONS.join(', ')}`,
  }),
  /** Only https/http URLs (or empty) are accepted for images - never data: or javascript: URLs. */
  imageUrl: z
    .string()
    .trim()
    .max(500, 'Image URL is too long')
    .refine((value) => value === '' || /^https?:\/\/[^\s<>"']+$/i.test(value), 'Profile image must be an http(s) URL')
    .optional(),
  boolean: z.boolean({ error: 'Value must be true or false' }),
  int: (label, min, max) =>
    z
      .number({ error: `${label} must be a number` })
      .int(`${label} must be a whole number`)
      .min(min, `${label} must be at least ${min}`)
      .max(max, `${label} must be at most ${max}`),
  money: (label) =>
    z
      .number({ error: `${label} must be a number` })
      .min(0, `${label} cannot be negative`)
      .max(1_000_000, `${label} is too large`),
};

export { z };
