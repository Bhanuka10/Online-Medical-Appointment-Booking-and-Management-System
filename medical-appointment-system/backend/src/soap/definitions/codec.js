/**
 * Contract-driven codec between SOAP XML (as parsed/serialised by node-soap)
 * and plain JavaScript objects.
 *
 *   decodeRequest('BookAppointment', args)  -> { doctorId, appointmentDate, ... }
 *   encodeResponse('BookAppointment', data) -> object node-soap turns into XML
 *
 * Decoding normalises what node-soap hands over: list wrappers become arrays
 * (even with zero or one item), numbers and booleans get real types, and
 * absent elements become undefined. Encoding emits the elements in the order
 * declared in the WSDL (xs:sequence is order-sensitive), wraps arrays in their
 * list element and drops undefined / null values.
 */
import { complexTypes, listTypes, operations, fieldsOf, outputDefinition, parseField } from './contract.js';

const isBlank = (value) => value === undefined || value === null || value === '';

/** node-soap wraps text in { $value } when the element carries attributes. */
const unwrap = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && '$value' in value ? value.$value : value;

const toArray = (value) => (isBlank(value) ? [] : Array.isArray(value) ? value : [value]);

function decodePrimitive(type, raw) {
  const value = unwrap(raw);
  switch (type) {
    case 'string':
      if (value === undefined || value === null) return undefined;
      return typeof value === 'object' ? undefined : String(value);
    case 'int':
    case 'decimal':
      if (isBlank(value)) return undefined;
      return typeof value === 'number' ? value : Number(String(value).trim());
    case 'boolean':
      if (isBlank(value)) return undefined;
      if (value === true || value === 'true' || value === '1' || value === 1) return true;
      if (value === false || value === 'false' || value === '0' || value === 0) return false;
      return value; // left as-is so validation reports it
    case 'dateTime':
      if (isBlank(value)) return undefined;
      return value instanceof Date ? value.toISOString() : String(value);
    default:
      return value;
  }
}

function decodeValue(field, raw) {
  switch (field.kind) {
    case 'primitive':
      return decodePrimitive(field.type, raw);
    case 'simple': {
      const value = unwrap(raw);
      // Enumerations and date/time patterns: an empty element means "not provided".
      if (isBlank(value)) return undefined;
      return value instanceof Date ? value.toISOString() : String(value).trim();
    }
    case 'complex':
      if (isBlank(raw) || typeof raw !== 'object') return undefined;
      return decodeObject(complexTypes[field.type], raw);
    case 'list': {
      if (raw === undefined) return undefined;
      const { item, type } = listTypes[field.type];
      const itemField = parseField(item, type);
      const items = isBlank(raw) || typeof raw !== 'object' ? [] : toArray(raw[item]);
      return items.map((entry) => decodeValue(itemField, entry)).filter((entry) => entry !== undefined);
    }
    default:
      return undefined;
  }
}

function decodeObject(definition, raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const result = {};
  for (const field of fieldsOf(definition)) {
    const value = decodeValue(field, source[field.name]);
    if (value !== undefined) result[field.name] = value;
  }
  return result;
}

function encodePrimitive(type, value) {
  switch (type) {
    case 'int':
      return Math.trunc(Number(value));
    case 'decimal':
      return Number(value);
    case 'boolean':
      return Boolean(value);
    case 'dateTime':
      return value instanceof Date ? value.toISOString() : String(value);
    default:
      return String(value);
  }
}

function encodeValue(field, value) {
  switch (field.kind) {
    case 'primitive':
      return encodePrimitive(field.type, value);
    case 'simple':
      return String(value);
    case 'complex':
      return encodeObject(complexTypes[field.type], value);
    case 'list': {
      const { item, type } = listTypes[field.type];
      const itemField = parseField(item, type);
      return { [item]: toArray(value).map((entry) => encodeValue(itemField, entry)) };
    }
    default:
      return undefined;
  }
}

function encodeObject(definition, source) {
  const result = {};
  for (const field of fieldsOf(definition)) {
    const value = source?.[field.name];
    if (value === undefined || value === null) {
      // Required lists are still emitted (as an empty wrapper) to keep the response schema-valid.
      if (field.kind === 'list' && !field.optional) result[field.name] = encodeValue(field, []);
      continue;
    }
    result[field.name] = encodeValue(field, value);
  }
  return result;
}

export function decodeRequest(operationName, args) {
  return decodeObject(operations[operationName].input, args);
}

export function encodeResponse(operationName, payload) {
  return encodeObject(outputDefinition(operationName), payload);
}
