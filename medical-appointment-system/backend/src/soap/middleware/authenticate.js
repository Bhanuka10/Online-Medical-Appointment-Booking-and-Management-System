/**
 * Authentication middleware for the SOAP endpoint.
 *
 * The client signs in with Firebase Authentication and sends the short-lived
 * Firebase ID token in the HTTP header:
 *
 *     Authorization: Bearer <ID token>
 *
 * The token is verified with the Firebase Admin SDK (signature, expiry,
 * audience and revocation). The role is then read from the server-controlled
 * `users` collection - never from the request XML and never from anything the
 * client can edit. The result is attached to req.auth:
 *
 *     { uid, email, role, patientId, doctorId, user }   or   null (anonymous)
 *
 * Whether an operation actually requires authentication, and which roles may
 * call it, is enforced per operation in soap/operation.js.
 */
import { auth } from '../../config/firebase.js';
import { userRepository } from '../../repositories/userRepository.js';
import { operations } from '../definitions/contract.js';
import { errors } from '../../utils/errors.js';
import { sendFault } from '../faults.js';
import { logger } from '../../utils/logger.js';

const REJECTED_TOKEN_CODES = new Set([
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/argument-error',
  'auth/invalid-id-token',
  'auth/user-not-found',
]);

export async function authenticate(req, res, next) {
  if (req.method !== 'POST') return next(); // WSDL download

  // A stale browser token must not make an otherwise public operation fail.
  if (operations[req.soapOperation]?.access === 'public') {
    req.auth = null;
    return next();
  }

  const header = req.headers.authorization;
  if (!header) {
    req.auth = null;
    return next();
  }

  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) {
    return sendFault(res, errors.unauthenticated('The Authorization header must have the form "Bearer <Firebase ID token>".'), {
      'WWW-Authenticate': 'Bearer',
    });
  }

  let decoded;
  try {
    // checkRevoked=true also rejects tokens of disabled users and tokens issued before a forced sign-out.
    decoded = await auth.verifyIdToken(match[1], true);
  } catch (error) {
    if (error?.code === 'auth/user-disabled') return sendFault(res, errors.accountDisabled());
    if (!REJECTED_TOKEN_CODES.has(error?.code)) {
      logger.warn(`Token verification failed: ${error?.code || error?.message}`);
    }
    const message =
      error?.code === 'auth/id-token-expired'
        ? 'Your session has expired. Please sign in again.'
        : 'The authentication token is invalid. Please sign in again.';
    return sendFault(res, errors.unauthenticated(message), { 'WWW-Authenticate': 'Bearer error="invalid_token"' });
  }

  try {
    const user = await userRepository.get(decoded.uid);
    if (user && user.accountStatus !== 'ACTIVE') return sendFault(res, errors.accountDisabled());

    req.auth = {
      uid: decoded.uid,
      email: decoded.email || user?.email || '',
      role: user?.role || null,
      patientId: user?.patientId || null,
      doctorId: user?.doctorId || null,
      user: user || null,
    };
    return next();
  } catch (error) {
    logger.error(`Could not load the user profile: ${error?.stack || error}`);
    return sendFault(res, errors.internal());
  }
}
