/**
 * Transport-level validation of everything that arrives on the SOAP endpoint.
 *
 * Runs before authentication and before node-soap. It rejects requests that
 * are not valid SOAP 1.1 calls for this service with the proper HTTP status,
 * and records which operation is being called (req.soapOperation) so that
 * later middleware (rate limiting, logging) can use it.
 */
import sax from 'sax';
import { NAMESPACE, operations, soapActionFor } from '../definitions/contract.js';
import { ServiceError } from '../../utils/errors.js';
import { sendFault } from '../faults.js';

const SOAP_11_NS = 'http://schemas.xmlsoap.org/soap/envelope/';
const SOAP_12_NS = 'http://www.w3.org/2003/05/soap-envelope';
const ACCEPTED_TYPES = ['text/xml', 'application/xml'];

const transportError = (code, message, httpStatus) => new ServiceError(code, message, { httpStatus });

/**
 * Finds the first element inside <Envelope><Body> using a streaming parser.
 * Throws when the document is not well-formed XML.
 */
export function inspectEnvelope(xml) {
  const parser = sax.parser(true, { xmlns: true, position: false });
  const info = { envelopeNs: null, hasBody: false, operationElement: null, operationNs: null };
  let depth = 0;
  let inBody = false;
  let failure = null;

  parser.onerror = (error) => {
    failure = failure || error;
    parser.resume();
  };
  parser.onopentag = (node) => {
    depth += 1;
    if (depth === 1 && node.local === 'Envelope') info.envelopeNs = node.uri;
    else if (depth === 2 && node.local === 'Body' && node.uri === info.envelopeNs) {
      info.hasBody = true;
      inBody = true;
    } else if (depth === 3 && inBody && !info.operationElement) {
      info.operationElement = node.local;
      info.operationNs = node.uri;
    }
  };
  parser.onclosetag = () => {
    if (depth === 2) inBody = false;
    depth -= 1;
  };

  parser.write(xml).close();
  if (failure) throw failure;
  return info;
}

export function soapTransport(req, res, next) {
  // GET is only used to download the WSDL.
  if (req.method === 'GET' || req.method === 'HEAD') {
    const wantsWsdl = Object.keys(req.query).some((key) => key.toLowerCase() === 'wsdl');
    if (wantsWsdl) return next();
    res.set('Allow', 'POST');
    return res
      .status(405)
      .type('text/plain')
      .send('This is a SOAP endpoint. Send SOAP 1.1 envelopes with HTTP POST, or append ?wsdl to download the WSDL.');
  }
  if (req.method !== 'POST') {
    res.set('Allow', 'GET, POST');
    return res.status(405).type('text/plain').send('Method not allowed. Use HTTP POST for SOAP requests.');
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!ACCEPTED_TYPES.some((type) => contentType.startsWith(type))) {
    return sendFault(
      res,
      transportError(
        'UNSUPPORTED_MEDIA_TYPE',
        'SOAP 1.1 requests must use the Content-Type "text/xml; charset=utf-8".',
        415,
      ),
    );
  }

  const xml = typeof req.body === 'string' ? req.body : '';
  if (xml.trim() === '') {
    return sendFault(res, transportError('MALFORMED_REQUEST', 'The request body is empty. A SOAP envelope is required.', 400));
  }
  // DTDs are never needed in SOAP messages and are the vehicle for XXE / entity-expansion attacks.
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) {
    return sendFault(res, transportError('MALFORMED_REQUEST', 'DOCTYPE and ENTITY declarations are not allowed.', 400));
  }

  let info;
  try {
    info = inspectEnvelope(xml);
  } catch {
    return sendFault(res, transportError('MALFORMED_REQUEST', 'The request body is not well-formed XML.', 400));
  }

  if (info.envelopeNs === SOAP_12_NS) {
    return sendFault(
      res,
      new ServiceError('VERSION_MISMATCH', 'This service supports SOAP 1.1 only. Use the envelope namespace ' + SOAP_11_NS + '.'),
    );
  }
  if (info.envelopeNs !== SOAP_11_NS || !info.hasBody) {
    return sendFault(
      res,
      transportError('MALFORMED_REQUEST', 'The request is not a SOAP 1.1 envelope with a Body element.', 400),
    );
  }
  if (!info.operationElement) {
    return sendFault(res, new ServiceError('UNKNOWN_OPERATION', 'The SOAP Body is empty. It must contain one request element.'));
  }
  if (info.operationNs !== NAMESPACE) {
    return sendFault(
      res,
      new ServiceError(
        'UNKNOWN_OPERATION',
        `Element "${info.operationElement}" must be in the namespace ${NAMESPACE}.`,
      ),
    );
  }

  const operationName = info.operationElement.endsWith('Request') ? info.operationElement.slice(0, -'Request'.length) : null;
  if (!operationName || !operations[operationName]) {
    return sendFault(
      res,
      new ServiceError(
        'UNKNOWN_OPERATION',
        `"${info.operationElement}" is not an operation of this service. See the WSDL for the available operations.`,
      ),
    );
  }

  // SOAPAction is optional, but when it is sent it has to agree with the body.
  const soapAction = String(req.headers.soapaction || '').replace(/^"|"$/g, '');
  if (soapAction && soapAction !== soapActionFor(operationName)) {
    return sendFault(
      res,
      new ServiceError(
        'SOAP_ACTION_MISMATCH',
        `The SOAPAction header "${soapAction}" does not match the request element "${info.operationElement}".`,
      ),
    );
  }

  req.soapOperation = operationName;
  return next();
}
