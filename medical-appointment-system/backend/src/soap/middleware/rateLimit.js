/**
 * Rate limiting for the SOAP endpoint.
 *
 *  - generalLimiter: every request, per IP address.
 *  - writeLimiter:   stricter limit for anonymous-reachable or abuse-prone
 *                    operations (registration, booking, contact form).
 *
 * A limited request receives HTTP 429 with a SOAP Fault body, so SOAP clients
 * can still parse the answer.
 */
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { ServiceError } from '../../utils/errors.js';
import { sendFault } from '../faults.js';

const SENSITIVE_OPERATIONS = new Set(['RegisterPatient', 'BookAppointment', 'SubmitContactMessage', 'AddDoctor']);

const tooMany = (req, res) =>
  sendFault(
    res,
    new ServiceError('RATE_LIMITED', 'Too many requests. Please wait a moment and try again.', { httpStatus: 429 }),
  );

export const generalLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: env.rateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => req.method !== 'POST',
  handler: tooMany,
});

export const writeLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: env.rateLimitWriteMax,
  standardHeaders: false,
  legacyHeaders: false,
  skip: (req) => !SENSITIVE_OPERATIONS.has(req.soapOperation),
  handler: tooMany,
});
