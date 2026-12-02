/**
 * SOAP client for the browser.
 *
 * Every business operation of the application goes through `callSoap()`:
 *
 *   1. The WSDL is downloaded once from <endpoint>?wsdl and its XML Schema is
 *      read, so the client knows the element order, the data types and which
 *      elements repeat - exactly as described by the service contract.
 *   2. The request object is serialised into a SOAP 1.1 envelope.
 *   3. The envelope is sent with HTTP POST (Content-Type text/xml, SOAPAction
 *      header, and the Firebase ID token in the Authorization header).
 *   4. The response envelope is parsed back into a plain object, or - when the
 *      service answers with a SOAP Fault - a SoapFault error is thrown.
 */

export const SOAP_ENDPOINT =
  import.meta.env.VITE_SOAP_ENDPOINT || 'http://localhost:5050/soap/medicalAppointmentService';
export const WSDL_URL = `${SOAP_ENDPOINT}?wsdl`;

const SOAP_ENV_NS = 'http://schemas.xmlsoap.org/soap/envelope/';
const XSD_NS = 'http://www.w3.org/2001/XMLSchema';
const WSDL_NS = 'http://schemas.xmlsoap.org/wsdl/';
const PREFIX = 'med';
const REQUEST_TIMEOUT_MS = 20000;

/** Error thrown for SOAP Faults and for transport failures. */
export class SoapFault extends Error {
  constructor({ code, message, faultCode = '', fieldErrors = [], status = 0 }) {
    super(message);
    this.name = 'SoapFault';
    this.code = code;
    this.faultCode = faultCode;
    this.fieldErrors = fieldErrors;
    this.status = status;
  }
}

/* ------------------------------------------------------------------ */
/* Authentication hook-up (set by AuthContext)                         */
/* ------------------------------------------------------------------ */

let tokenProvider = async () => null;
let onSessionExpired = () => {};

/** provider(forceRefresh) must resolve to a Firebase ID token or null. */
export function configureSoapAuth({ getToken, onExpired }) {
  tokenProvider = getToken;
  onSessionExpired = onExpired || (() => {});
}

/* ------------------------------------------------------------------ */
/* SOAP inspector: keeps the latest exchanges for demonstration        */
/* ------------------------------------------------------------------ */

const MAX_EXCHANGES = 40;
let exchanges = [];
const listeners = new Set();

function recordExchange(exchange) {
  exchanges = [exchange, ...exchanges].slice(0, MAX_EXCHANGES);
  listeners.forEach((listener) => listener());
}

export const soapInspector = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => exchanges,
  clear() {
    exchanges = [];
    listeners.forEach((listener) => listener());
  },
};

/* ------------------------------------------------------------------ */
/* WSDL loading                                                        */
/* ------------------------------------------------------------------ */

const localName = (qualifiedName) => (qualifiedName || '').split(':').pop();
const childElements = (node, name) =>
  [...node.children].filter((child) => child.namespaceURI === XSD_NS && child.localName === name);

function readSequence(complexTypeNode) {
  const [sequence] = childElements(complexTypeNode, 'sequence');
  if (!sequence) return [];
  return childElements(sequence, 'element').map((element) => {
    const type = element.getAttribute('type') || 'xs:string';
    return {
      name: element.getAttribute('name'),
      type: localName(type),
      builtIn: type.startsWith('xs:') || type.startsWith('xsd:'),
      repeated: element.getAttribute('maxOccurs') === 'unbounded',
    };
  });
}

function parseWsdl(text) {
  const document = new DOMParser().parseFromString(text, 'application/xml');
  if (document.querySelector('parsererror')) throw new Error('The WSDL is not valid XML.');
  const schema = document.getElementsByTagNameNS(XSD_NS, 'schema')[0];
  const definitions = document.documentElement;
  if (!schema || definitions.namespaceURI !== WSDL_NS) throw new Error('The WSDL has no schema.');

  const namespace = schema.getAttribute('targetNamespace');
  const types = new Map();
  childElements(schema, 'complexType').forEach((node) => types.set(node.getAttribute('name'), readSequence(node)));

  const elements = new Map();
  childElements(schema, 'element').forEach((node) => {
    const [inline] = childElements(node, 'complexType');
    if (inline) elements.set(node.getAttribute('name'), readSequence(inline));
    else elements.set(node.getAttribute('name'), types.get(localName(node.getAttribute('type'))) || []);
  });

  const operations = new Set(
    [...document.getElementsByTagNameNS(WSDL_NS, 'portType')].flatMap((portType) =>
      [...portType.getElementsByTagNameNS(WSDL_NS, 'operation')].map((operation) => operation.getAttribute('name')),
    ),
  );

  /** A list type is a wrapper whose only child element repeats: <doctors><doctor/>...</doctors>. */
  const listItemOf = (typeName) => {
    const fields = types.get(typeName);
    return fields && fields.length === 1 && fields[0].repeated ? fields[0] : null;
  };

  return { namespace, types, elements, operations, listItemOf };
}

let contractPromise = null;

export function loadContract() {
  if (!contractPromise) {
    contractPromise = fetch(WSDL_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`WSDL request failed with HTTP ${response.status}`);
        return response.text();
      })
      .then(parseWsdl)
      .catch((error) => {
        contractPromise = null; // allow a retry on the next call
        throw new SoapFault({
          code: 'NETWORK_ERROR',
          message: 'The server cannot be reached right now. Please check that the backend is running and try again.',
          faultCode: String(error?.message || error),
        });
      });
  }
  return contractPromise;
}

/* ------------------------------------------------------------------ */
/* Object -> XML                                                       */
/* ------------------------------------------------------------------ */

const escapeXml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const tag = (name, content) => `<${PREFIX}:${name}>${content}</${PREFIX}:${name}>`;

function serializeValue(contract, field, value) {
  if (field.builtIn || !contract.types.has(field.type)) return escapeXml(value);
  const item = contract.listItemOf(field.type);
  if (item) {
    const items = Array.isArray(value) ? value : [value];
    return items.map((entry) => tag(item.name, serializeValue(contract, item, entry))).join('');
  }
  return serializeFields(contract, contract.types.get(field.type), value);
}

function serializeFields(contract, fields, source) {
  return fields
    .map((field) => {
      const value = source?.[field.name];
      if (value === undefined || value === null) return '';
      if (field.repeated) {
        return (Array.isArray(value) ? value : [value])
          .map((entry) => tag(field.name, serializeValue(contract, field, entry)))
          .join('');
      }
      return tag(field.name, serializeValue(contract, field, value));
    })
    .join('');
}

export function buildEnvelope(contract, operation, params) {
  const requestElement = `${operation}Request`;
  const fields = contract.elements.get(requestElement);
  if (!fields) throw new Error(`Operation "${operation}" is not described by the WSDL.`);
  return (
    '<?xml version="1.0" encoding="UTF-8"?>' +
    `<soapenv:Envelope xmlns:soapenv="${SOAP_ENV_NS}" xmlns:${PREFIX}="${contract.namespace}">` +
    '<soapenv:Header/>' +
    `<soapenv:Body>${tag(requestElement, serializeFields(contract, fields, params))}</soapenv:Body>` +
    '</soapenv:Envelope>'
  );
}

/* ------------------------------------------------------------------ */
/* XML -> object                                                       */
/* ------------------------------------------------------------------ */

function parsePrimitive(type, text) {
  switch (type) {
    case 'int':
    case 'integer':
    case 'long':
    case 'decimal':
    case 'double':
    case 'float':
      return text === '' ? undefined : Number(text);
    case 'boolean':
      return text === 'true' || text === '1';
    default:
      return text;
  }
}

function parseValue(contract, field, node) {
  if (field.builtIn || !contract.types.has(field.type)) return parsePrimitive(field.type, node.textContent ?? '');
  const item = contract.listItemOf(field.type);
  if (item) {
    return [...node.children].filter((child) => child.localName === item.name).map((child) => parseValue(contract, item, child));
  }
  return parseFields(contract, contract.types.get(field.type), node);
}

function parseFields(contract, fields, node) {
  const result = {};
  const children = [...node.children];
  fields.forEach((field) => {
    const matches = children.filter((child) => child.localName === field.name);
    if (field.repeated) {
      result[field.name] = matches.map((child) => parseValue(contract, field, child));
    } else if (matches[0]) {
      result[field.name] = parseValue(contract, field, matches[0]);
    } else if (contract.listItemOf(field.type)) {
      result[field.name] = []; // an absent list reads as an empty list
    }
  });
  return result;
}

function parseFault(faultNode, status) {
  const text = (name) => [...faultNode.children].find((child) => child.localName === name)?.textContent?.trim() || '';
  const detail = [...faultNode.children].find((child) => child.localName === 'detail');
  const serviceFault = detail && [...detail.children].find((child) => child.localName === 'ServiceFault');
  const pick = (node, name) => [...(node?.children || [])].find((child) => child.localName === name);

  const fieldErrors = [...(pick(serviceFault, 'fieldErrors')?.children || [])].map((item) => ({
    field: pick(item, 'field')?.textContent || '',
    message: pick(item, 'message')?.textContent || '',
  }));

  return new SoapFault({
    code: pick(serviceFault, 'code')?.textContent || 'SOAP_FAULT',
    message: pick(serviceFault, 'message')?.textContent || text('faultstring') || 'The request could not be completed.',
    faultCode: text('faultcode'),
    fieldErrors,
    status,
  });
}

export function parseEnvelope(contract, operation, xml, status) {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (document.querySelector('parsererror')) {
    throw new SoapFault({ code: 'INVALID_RESPONSE', message: 'The server returned an unreadable response.', status });
  }
  const body = document.getElementsByTagNameNS(SOAP_ENV_NS, 'Body')[0];
  const fault = body && [...body.children].find((child) => child.localName === 'Fault' && child.namespaceURI === SOAP_ENV_NS);
  if (fault) throw parseFault(fault, status);

  const responseElement = `${operation}Response`;
  const responseNode = body && [...body.children].find((child) => child.localName === responseElement);
  if (!responseNode) {
    throw new SoapFault({ code: 'INVALID_RESPONSE', message: 'The server returned an unexpected response.', status });
  }
  return parseFields(contract, contract.elements.get(responseElement) || [], responseNode);
}

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

async function post(contract, operation, envelope, token) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = performance.now();
  const exchange = { id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, operation, request: envelope, time: new Date() };

  try {
    const response = await fetch(SOAP_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        SOAPAction: `"${contract.namespace}/${operation}"`,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: envelope,
      signal: controller.signal,
    });
    const text = await response.text();
    recordExchange({
      ...exchange,
      response: text,
      status: response.status,
      durationMs: Math.round(performance.now() - startedAt),
      authenticated: Boolean(token),
    });
    return { text, status: response.status };
  } catch (error) {
    const timedOut = error?.name === 'AbortError';
    recordExchange({ ...exchange, response: '', status: 0, durationMs: Math.round(performance.now() - startedAt), authenticated: Boolean(token) });
    throw new SoapFault({
      code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
      message: timedOut
        ? 'The server took too long to respond. Please try again.'
        : 'The server cannot be reached right now. Please check your connection and try again.',
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls a SOAP operation and resolves with the parsed response object.
 * Rejects with a SoapFault when the service returns a fault.
 */
export async function callSoap(operation, params = {}) {
  const contract = await loadContract();
  if (!contract.operations.has(operation)) throw new Error(`Unknown SOAP operation "${operation}".`);
  const envelope = buildEnvelope(contract, operation, params);

  let token = await tokenProvider(false);
  let { text, status } = await post(contract, operation, envelope, token);

  // An expired token is refreshed once and the call repeated transparently.
  if (status === 401 && token) {
    token = await tokenProvider(true);
    if (token) ({ text, status } = await post(contract, operation, envelope, token));
  }

  try {
    return parseEnvelope(contract, operation, text, status);
  } catch (error) {
    if (error instanceof SoapFault && token && (error.code === 'UNAUTHENTICATED' || error.code === 'ACCOUNT_DISABLED')) {
      onSessionExpired(error);
    }
    throw error;
  }
}
