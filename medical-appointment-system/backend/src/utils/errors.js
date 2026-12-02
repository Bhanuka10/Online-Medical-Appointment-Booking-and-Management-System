/**
 * ServiceError is the only error type the business layer throws on purpose.
 * The SOAP layer converts it into a SOAP 1.1 Fault (see soap/faults.js).
 *
 * code        machine-readable code placed in <med:ServiceFault><med:code>
 * faultParty  'Client' when the caller must change the request, 'Server' otherwise
 * httpStatus  HTTP status used for the response carrying the fault
 */
export class ServiceError extends Error {
  constructor(code, message, { faultParty = 'Client', httpStatus = 500, fieldErrors } = {}) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
    this.faultParty = faultParty;
    this.httpStatus = httpStatus;
    this.fieldErrors = fieldErrors;
  }
}

/*
 * HTTP status policy
 * ------------------
 * SOAP 1.1 over HTTP (and WS-I Basic Profile R1126) requires a response that
 * carries a Fault to use HTTP 500, so every fault raised while executing an
 * operation uses 500. Failures detected at the transport level, before the
 * operation runs, use the matching HTTP status instead:
 *   400 malformed XML / not a SOAP envelope      401 missing or invalid token
 *   403 disabled account                          405 wrong HTTP method
 *   413 body too large                            415 wrong Content-Type
 *   429 rate limit exceeded
 */

export const errors = {
  validation: (message, fieldErrors) => new ServiceError('VALIDATION_ERROR', message, { fieldErrors }),
  unauthenticated: (message = 'Authentication is required. Send a valid Firebase ID token in the Authorization header.') =>
    new ServiceError('UNAUTHENTICATED', message, { httpStatus: 401 }),
  accountDisabled: (message = 'This account has been deactivated. Please contact the hospital administration.') =>
    new ServiceError('ACCOUNT_DISABLED', message, { httpStatus: 403 }),
  forbidden: (message = 'You are not allowed to perform this operation.') => new ServiceError('FORBIDDEN', message),
  notFound: (what = 'Resource') => new ServiceError('NOT_FOUND', `${what} was not found.`),
  conflict: (message, code = 'CONFLICT') => new ServiceError(code, message),
  invalidState: (message) => new ServiceError('INVALID_STATE', message),
  internal: (message = 'An unexpected error occurred. Please try again later.') =>
    new ServiceError('INTERNAL_ERROR', message, { faultParty: 'Server' }),
};
