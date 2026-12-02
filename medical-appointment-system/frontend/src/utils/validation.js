/**
 * Zod schemas shared by the forms. They mirror the server-side rules so that
 * people get immediate feedback, but the server validates everything again.
 */
import { z } from 'zod';
import { todayInZone } from './format';

export const fields = {
  fullName: z.string().trim().min(2, 'Enter your full name').max(80, 'Name is too long'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required')
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .regex(/^\+?[0-9][0-9\s-]{7,17}$/, 'Enter a valid phone number, e.g. +94 77 123 4567'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .max(72, 'Password is too long')
    .regex(/[a-z]/, 'Include a lowercase letter')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/[0-9]/, 'Include a number'),
  dateOfBirth: z
    .string()
    .min(1, 'Date of birth is required')
    .refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value), 'Enter a valid date')
    .refine((value) => value < todayInZone(), 'Date of birth must be in the past')
    .refine((value) => value >= '1900-01-01', 'Enter a realistic date of birth'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER'], { error: 'Select a gender' }),
  address: z.string().trim().min(5, 'Enter your address').max(200, 'Address is too long'),
  reason: z.string().trim().min(3, 'Briefly describe the reason for your visit').max(500, 'Keep it under 500 characters'),
};

export const loginSchema = z.object({
  email: fields.email,
  password: z.string().min(1, 'Password is required'),
});

export const patientProfileSchema = z.object({
  fullName: fields.fullName,
  phone: fields.phone,
  dateOfBirth: fields.dateOfBirth,
  gender: fields.gender,
  address: fields.address,
});

export const registerSchema = patientProfileSchema
  .extend({
    email: fields.email,
    password: fields.password,
    confirmPassword: z.string().min(1, 'Confirm your password'),
    acceptTerms: z.boolean().refine((value) => value === true, 'Please accept the terms to continue'),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match',
  });

export const newPasswordSchema = z
  .object({
    password: fields.password,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match',
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    password: fields.password,
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match',
  })
  .refine((value) => value.password !== value.currentPassword, {
    path: ['password'],
    message: 'Choose a password different from the current one',
  });

export const contactSchema = z.object({
  fullName: fields.fullName,
  email: fields.email,
  subject: z.string().trim().min(3, 'Enter a subject').max(120, 'Subject is too long'),
  message: z.string().trim().min(10, 'Tell us a little more (at least 10 characters)').max(2000, 'Message is too long'),
});

/**
 * Copies field errors from a SOAP validation fault onto a react-hook-form form.
 * Returns true when at least one error was attached to a visible field.
 */
export function applyFieldErrors(fault, setError, knownFields) {
  let applied = false;
  (fault?.fieldErrors || []).forEach(({ field, message }) => {
    const name = field.split('.')[0];
    if (!knownFields || knownFields.includes(name)) {
      setError(name, { type: 'server', message });
      applied = true;
    }
  });
  return applied;
}
