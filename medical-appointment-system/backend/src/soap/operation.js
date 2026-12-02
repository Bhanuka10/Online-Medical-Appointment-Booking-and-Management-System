/**
 * defineOperation() wraps a business handler into a node-soap service method
 * and applies, in order, the steps every SOAP operation must perform:
 *
 *   1. decode the request XML according to the contract
 *   2. verify authentication (req.auth is set by middleware/authenticate.js)
 *   3. check the caller's role against the operation's access rule
 *   4. validate the input with the operation's Zod schema
 *   5. run the business logic (which talks to Firestore through repositories)
 *   6. encode a structured response - or convert any error into a SOAP Fault
 */
import { z } from 'zod';
import { operations } from './definitions/contract.js';
import { decodeRequest, encodeResponse } from './definitions/codec.js';
import { normalizeError, toSoapFault } from './faults.js';
import { errors } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

function authorize(operationName, access, auth) {
  if (access === 'public') return;

  if (!auth) throw errors.unauthenticated();

  if (access === 'registration') return; // valid token, profile created by this very call

  if (!auth.user || !auth.role) {
    throw errors.conflict(
      'Your account has no profile yet. Please complete your registration.',
      'PROFILE_NOT_FOUND',
    );
  }
  if (access === 'authenticated') return;

  if (!access.includes(auth.role)) {
    throw errors.forbidden(`The role "${auth.role}" is not allowed to call ${operationName}.`);
  }
}

export function defineOperation(operationName, { schema = z.object({}), handler }) {
  const definition = operations[operationName];
  if (!definition) throw new Error(`defineOperation: "${operationName}" is not declared in the contract`);

  return async function soapMethod(args, _callback, _soapHeaders, req) {
    const startedAt = Date.now();
    const auth = req?.auth ?? null;
    try {
      authorize(operationName, definition.access, auth);
      const input = schema.parse(decodeRequest(operationName, args));
      const result = (await handler(input, { auth, ip: req?.ip })) || {};
      logger.debug(`${operationName} ok ${Date.now() - startedAt}ms`);
      return encodeResponse(operationName, {
        success: true,
        message: result.message || 'OK',
        ...result,
      });
    } catch (error) {
      const normalized = normalizeError(error, operationName);
      logger.debug(`${operationName} fault ${normalized.code} ${Date.now() - startedAt}ms`);
      throw toSoapFault(normalized);
    }
  };
}
