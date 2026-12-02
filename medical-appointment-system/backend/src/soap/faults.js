/**
 * SOAP 1.1 Fault construction.
 *
 * Every fault produced by the service looks like this:
 *
 *   <soapenv:Fault>
 *     <faultcode>soapenv:Client</faultcode>
 *     <faultstring>The selected time slot is no longer available.</faultstring>
 *     <detail>
 *       <med:ServiceFault>
 *         <med:code>SLOT_UNAVAILABLE</med:code>
 *         <med:message>The selected time slot is no longer available.</med:message>
 *       </med:ServiceFault>
 *     </detail>
 *   </soapenv:Fault>
 *
 * faultcode is soapenv:Client when the caller has to change the request and
 * soapenv:Server when the failure is on our side. The <med:ServiceFault>
 * detail element is declared in the WSDL.
 */
import { ZodError } from 'zod';
import { NAMESPACE, NS_PREFIX } from './definitions/contract.js';
import { ServiceError, errors } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export const ENVELOPE_PREFIX = 'soapenv';
const SOAP_ENVELOPE_NS = 'http://schemas.xmlsoap.org/soap/envelope/';

export const escapeXml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** Turns anything that was thrown into a ServiceError that is safe to show to the caller. */
export function normalizeError(error, context = '') {
  if (error instanceof ServiceError) return error;

  if (error instanceof ZodError) {
    const fieldErrors = error.issues.map((issue) => ({
      field: issue.path.join('.') || 'request',
      message: issue.message,
    }));
    const first = fieldErrors[0];
    const summary = first ? `${first.field}: ${first.message}` : 'The request is not valid.';
    return errors.validation(`Validation failed - ${summary}`, fieldErrors);
  }

  // Unknown failure: log the details on the server, reveal nothing to the caller.
  logger.error(`Unhandled error${context ? ` in ${context}` : ''}: ${error?.stack || error}`);
  return errors.internal();
}

function serviceFaultXml(error) {
  const p = NS_PREFIX;
  let fieldErrors = '';
  if (error.fieldErrors?.length) {
    const items = error.fieldErrors
      .map(
        (item) =>
          `<${p}:fieldError><${p}:field>${escapeXml(item.field)}</${p}:field><${p}:message>${escapeXml(item.message)}</${p}:message></${p}:fieldError>`,
      )
      .join('');
    fieldErrors = `<${p}:fieldErrors>${items}</${p}:fieldErrors>`;
  }
  return `<${p}:ServiceFault><${p}:code>${escapeXml(error.code)}</${p}:code><${p}:message>${escapeXml(error.message)}</${p}:message>${fieldErrors}</${p}:ServiceFault>`;
}

/** Shape node-soap expects from a service method that wants to return a SOAP 1.1 Fault. */
export function toSoapFault(error) {
  return {
    Fault: {
      faultcode: `${ENVELOPE_PREFIX}:${error.faultParty}`,
      faultstring: error.message,
      detail: { $xml: serviceFaultXml(error) },
      statusCode: error.httpStatus,
    },
  };
}

/** Complete fault envelope, for failures detected before node-soap gets the request. */
export function faultEnvelope(error) {
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    `<${ENVELOPE_PREFIX}:Envelope xmlns:${ENVELOPE_PREFIX}="${SOAP_ENVELOPE_NS}" xmlns:${NS_PREFIX}="${NAMESPACE}">` +
    `<${ENVELOPE_PREFIX}:Body><${ENVELOPE_PREFIX}:Fault>` +
    `<faultcode>${ENVELOPE_PREFIX}:${error.faultParty}</faultcode>` +
    `<faultstring>${escapeXml(error.message)}</faultstring>` +
    `<detail>${serviceFaultXml(error)}</detail>` +
    `</${ENVELOPE_PREFIX}:Fault></${ENVELOPE_PREFIX}:Body></${ENVELOPE_PREFIX}:Envelope>`
  );
}

/** Sends a fault from Express middleware. */
export function sendFault(res, error, extraHeaders = {}) {
  const normalized = normalizeError(error);
  res.status(normalized.httpStatus);
  res.set({ 'Content-Type': 'text/xml; charset=utf-8', ...extraHeaders });
  res.send(faultEnvelope(normalized));
}
