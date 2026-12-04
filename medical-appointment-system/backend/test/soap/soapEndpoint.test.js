/**
 * End-to-end tests of the running SOAP service.
 *
 * They send real SOAP 1.1 envelopes over HTTP to the endpoint and use real
 * Firebase ID tokens from the Authentication emulator, exactly like the React
 * frontend, Postman or SoapUI would.
 *
 * Prerequisites (three terminals, from the project root):
 *   npm run emulators          Firebase Auth + Firestore emulators
 *   npm run seed               demo data (password Demo@12345)
 *   npm run backend            SOAP server on http://localhost:5050
 * then:
 *   npm run test:soap
 *
 * The tests create a few appointments of their own; re-seed for a clean state.
 * Environment overrides: SOAP_TEST_ENDPOINT, AUTH_EMULATOR_URL, SEED_DEFAULT_PASSWORD.
 */
import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';

const ENDPOINT = process.env.SOAP_TEST_ENDPOINT || 'http://localhost:5050/soap/medicalAppointmentService';
const AUTH_EMULATOR = process.env.AUTH_EMULATOR_URL || 'http://127.0.0.1:9099';
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD || 'Demo@12345';
const NS = 'http://medicalappointment.example.com/soap';

const ACCOUNTS = {
  admin: 'admin@medibook.example.com',
  doctor: 'anjali.fernando@medibook.example.com',
  patient: 'nimal.perera@example.com',
  otherPatient: 'kumari.silva@example.com',
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const escapeXml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** { a: 1, list: { day: ['MON', 'TUE'] } } -> <med:a>1</med:a><med:list><med:day>MON</med:day>...</med:list> */
function toXml(fields) {
  return Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => {
      if (Array.isArray(value)) return value.map((item) => toXml({ [name]: item })).join('');
      if (value !== null && typeof value === 'object') return `<med:${name}>${toXml(value)}</med:${name}>`;
      return `<med:${name}>${escapeXml(value)}</med:${name}>`;
    })
    .join('');
}

const envelope = (operation, fields = {}) =>
  `<?xml version="1.0" encoding="UTF-8"?>` +
  `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:med="${NS}">` +
  `<soapenv:Header/><soapenv:Body><med:${operation}Request>${toXml(fields)}</med:${operation}Request></soapenv:Body></soapenv:Envelope>`;

/** Text of every <med:name> element in document order. */
const all = (xml, name) => [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}>([^<]*)</(?:\\w+:)?${name}>`, 'g'))].map((match) => match[1]);
const first = (xml, name) => all(xml, name)[0];

/** Blocks of repeated complex elements, e.g. every <med:appointment>...</med:appointment>. */
const blocks = (xml, name) => [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}>([\\s\\S]*?)</(?:\\w+:)?${name}>`, 'g'))].map((match) => match[1]);

async function call(operation, fields = {}, token) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      SOAPAction: `"${NS}/${operation}"`,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: envelope(operation, fields),
  });
  const xml = await response.text();
  const fault = /<(?:\w+:)?Fault>/.test(xml);
  return { status: response.status, xml, fault, code: fault ? first(xml, 'code') : null };
}

/** Calls an operation that must succeed and returns the response XML. */
async function ok(operation, fields, token) {
  const result = await call(operation, fields, token);
  assert.equal(result.fault, false, `${operation} returned a fault: ${first(result.xml, 'faultstring')}`);
  assert.equal(result.status, 200);
  assert.equal(first(result.xml, 'success'), 'true');
  return result.xml;
}

async function signIn(email) {
  const response = await fetch(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  });
  const body = await response.json();
  assert.ok(body.idToken, `Sign-in failed for ${email}: ${JSON.stringify(body.error || body)}. Did you run "npm run seed"?`);
  return body.idToken;
}

/** First AVAILABLE slot of the doctor in the next 30 days: { date, time }. */
async function findFreeSlot(doctorId, skip = new Set()) {
  const today = new Date();
  for (let offset = 1; offset <= 30; offset += 1) {
    const date = new Date(today.getTime() + offset * 86400000).toISOString().slice(0, 10);
    const xml = await ok('GetAvailableSlots', { doctorId, date });
    for (const slot of blocks(xml, 'slot')) {
      const time = first(slot, 'startTime');
      if (first(slot, 'available') === 'true' && !skip.has(`${date} ${time}`)) return { date, time };
    }
  }
  throw new Error(`No free slot found for ${doctorId}`);
}

/* ------------------------------------------------------------------ */
/* Tests                                                               */
/* ------------------------------------------------------------------ */

const tokens = {};
let doctorId;

before(async () => {
  try {
    await fetch(`${ENDPOINT}?wsdl`);
  } catch {
    throw new Error(`The SOAP service is not reachable at ${ENDPOINT}. Start it with "npm run backend".`);
  }
  for (const [role, email] of Object.entries(ACCOUNTS)) tokens[role] = await signIn(email);
});

describe('WSDL and public operations', () => {
  test('GET ?wsdl returns the WSDL 1.1 contract', async () => {
    const response = await fetch(`${ENDPOINT}?wsdl`);
    const wsdl = await response.text();
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /xml/);
    assert.match(wsdl, /<wsdl:definitions/);
    assert.match(wsdl, /<wsdl:service name="MedicalAppointmentService">/);
    assert.match(wsdl, /<soap:address location="[^"]+\/soap\/medicalAppointmentService"/);
    for (const operation of ['BookAppointment', 'CancelAppointment', 'GetAvailableSlots', 'GetAllDoctors']) {
      assert.match(wsdl, new RegExp(`<wsdl:operation name="${operation}">`));
    }
  });

  test('GetAllDoctors lists the active doctors without private contact details', async () => {
    const xml = await ok('GetAllDoctors');
    const doctors = blocks(xml, 'doctor');
    assert.ok(doctors.length >= 1);
    assert.equal(Number(first(xml, 'total')), doctors.length);
    assert.equal(all(xml, 'email').length, 0, 'emails must not be public');
    const anjali = doctors.find((block) => first(block, 'fullName') === 'Dr. Anjali Fernando');
    assert.ok(anjali, 'seeded doctor Dr. Anjali Fernando is listed');
    doctorId = first(anjali, 'doctorId');
  });

  test('SearchDoctors finds a doctor by name', async () => {
    const xml = await ok('SearchDoctors', { query: 'Fernando' });
    assert.ok(all(xml, 'fullName').includes('Dr. Anjali Fernando'));
  });

  test('GetDoctorById returns the doctor and the weekly availability', async () => {
    const xml = await ok('GetDoctorById', { doctorId });
    assert.equal(first(xml, 'doctorId'), doctorId);
    assert.ok(blocks(xml, 'availability').length === 1);
    assert.ok(all(xml, 'day').length >= 1, 'working days are listed');
  });

  test('GetAvailableSlots flags each slot as AVAILABLE, BOOKED or PAST', async () => {
    const { date } = await findFreeSlot(doctorId);
    const xml = await ok('GetAvailableSlots', { doctorId, date });
    assert.equal(first(xml, 'working'), 'true');
    for (const status of all(xml, 'status')) assert.ok(['AVAILABLE', 'BOOKED', 'PAST'].includes(status));
  });

  test('unknown doctor returns a NOT_FOUND SOAP Fault', async () => {
    const result = await call('GetDoctorById', { doctorId: 'DOC999' });
    assert.equal(result.fault, true);
    assert.equal(result.status, 500);
    assert.equal(result.code, 'NOT_FOUND');
    assert.match(result.xml, /<faultcode>soapenv:Client<\/faultcode>/);
  });
});

describe('Authentication and authorization', () => {
  test('ValidateUser returns the role decided by the server', async () => {
    assert.equal(first(await ok('ValidateUser', {}, tokens.patient), 'role'), 'patient');
    assert.equal(first(await ok('ValidateUser', {}, tokens.doctor), 'role'), 'doctor');
    assert.equal(first(await ok('ValidateUser', {}, tokens.admin), 'role'), 'admin');
  });

  test('a protected operation without a token is rejected with HTTP 401', async () => {
    const result = await call('GetPatientAppointments');
    assert.equal(result.status, 401);
    assert.equal(result.code, 'UNAUTHENTICATED');
  });

  test('a forged token is rejected', async () => {
    const result = await call('ValidateUser', {}, 'not-a-real-token');
    assert.equal(result.status, 401);
    assert.equal(result.code, 'UNAUTHENTICATED');
  });

  test('a public operation ignores a stale or invalid token', async () => {
    const result = await call('GetSpecializations', {}, 'not-a-real-token');
    assert.equal(result.status, 200);
    assert.equal(result.fault, false);
    assert.equal(first(result.xml, 'success'), 'true');
  });

  test('a patient cannot call administrator operations', async () => {
    const result = await call('GetDashboardStatistics', {}, tokens.patient);
    assert.equal(result.code, 'FORBIDDEN');
  });

  test('an administrator can read the dashboard statistics', async () => {
    const xml = await ok('GetDashboardStatistics', {}, tokens.admin);
    assert.ok(Number(first(xml, 'totalDoctors')) >= 1);
    assert.ok(Number(first(xml, 'totalPatients')) >= 1);
  });
});

describe('Appointment booking workflow', () => {
  const used = new Set();
  let booked;

  test('BookAppointment creates a PENDING appointment for the caller', async () => {
    const slot = await findFreeSlot(doctorId, used);
    used.add(`${slot.date} ${slot.time}`);
    const xml = await ok(
      'BookAppointment',
      { doctorId, appointmentDate: slot.date, appointmentTime: slot.time, reason: 'Automated SOAP test booking' },
      tokens.patient,
    );
    assert.equal(first(xml, 'status'), 'PENDING');
    booked = { id: first(xml, 'appointmentId'), ...slot };
    assert.match(booked.id, /^APT/);
  });

  test('the booked slot is no longer available', async () => {
    const xml = await ok('GetAvailableSlots', { doctorId, date: booked.date });
    const slot = blocks(xml, 'slot').find((block) => first(block, 'startTime') === booked.time);
    assert.equal(first(slot, 'status'), 'BOOKED');
  });

  test('a second patient cannot book the same slot (double booking prevented)', async () => {
    const result = await call(
      'BookAppointment',
      { doctorId, appointmentDate: booked.date, appointmentTime: booked.time, reason: 'Trying to take the same slot' },
      tokens.otherPatient,
    );
    assert.equal(result.fault, true);
    assert.equal(result.code, 'SLOT_UNAVAILABLE');
  });

  test('a booking in the past is refused', async () => {
    const result = await call(
      'BookAppointment',
      { doctorId, appointmentDate: '2020-01-06', appointmentTime: '10:00', reason: 'Past booking' },
      tokens.patient,
    );
    assert.equal(result.fault, true);
    assert.ok(['INVALID_SLOT', 'VALIDATION_ERROR'].includes(result.code), `got ${result.code}`);
  });

  test('a time that is not one of the doctor slots is refused', async () => {
    const result = await call(
      'BookAppointment',
      { doctorId, appointmentDate: booked.date, appointmentTime: '03:07', reason: 'Odd time' },
      tokens.patient,
    );
    assert.equal(result.fault, true);
    assert.equal(result.code, 'INVALID_SLOT');
  });

  test('malformed input returns a VALIDATION_ERROR with field errors', async () => {
    const result = await call(
      'BookAppointment',
      { doctorId, appointmentDate: '10-12-2026', appointmentTime: '25:00', reason: 'x' },
      tokens.patient,
    );
    assert.equal(result.code, 'VALIDATION_ERROR');
    const fields = all(result.xml, 'field');
    assert.ok(fields.includes('appointmentDate'));
    assert.ok(fields.includes('appointmentTime'));
  });

  test('another patient cannot read the appointment', async () => {
    const result = await call('GetAppointmentById', { appointmentId: booked.id }, tokens.otherPatient);
    assert.equal(result.code, 'NOT_FOUND');
  });

  test('a patient cannot confirm their own appointment', async () => {
    const result = await call('ConfirmAppointment', { appointmentId: booked.id }, tokens.patient);
    assert.equal(result.code, 'FORBIDDEN');
  });

  test('the doctor sees the request and confirms it', async () => {
    const requests = await ok('GetAppointmentsByDoctor', { status: 'PENDING' }, tokens.doctor);
    assert.ok(all(requests, 'appointmentId').includes(booked.id));
    const xml = await ok('ConfirmAppointment', { appointmentId: booked.id }, tokens.doctor);
    assert.equal(first(xml, 'status'), 'CONFIRMED');
  });

  test('a confirmed appointment cannot be confirmed again', async () => {
    const result = await call('ConfirmAppointment', { appointmentId: booked.id }, tokens.doctor);
    assert.equal(result.code, 'INVALID_STATE');
  });

  test('the patient cancels it and the slot becomes available again', async () => {
    const xml = await ok('CancelAppointment', { appointmentId: booked.id, reason: 'Test finished' }, tokens.patient);
    assert.equal(first(xml, 'status'), 'CANCELLED');
    const slots = await ok('GetAvailableSlots', { doctorId, date: booked.date });
    const slot = blocks(slots, 'slot').find((block) => first(block, 'startTime') === booked.time);
    assert.equal(first(slot, 'available'), 'true');
  });

  test('the cancelled appointment appears in the patient history', async () => {
    const xml = await ok('GetPatientAppointmentHistory', {}, tokens.patient);
    const entry = blocks(xml, 'appointment').find((block) => first(block, 'appointmentId') === booked.id);
    assert.ok(entry);
    assert.equal(first(entry, 'status'), 'CANCELLED');
  });

  test('the doctor rejects a request with a reason', async () => {
    const slot = await findFreeSlot(doctorId, used);
    used.add(`${slot.date} ${slot.time}`);
    const bookedXml = await ok(
      'BookAppointment',
      { doctorId, appointmentDate: slot.date, appointmentTime: slot.time, reason: 'Automated SOAP test - to be rejected' },
      tokens.patient,
    );
    const appointmentId = first(bookedXml, 'appointmentId');

    const missingReason = await call('RejectAppointment', { appointmentId }, tokens.doctor);
    assert.equal(missingReason.code, 'VALIDATION_ERROR');

    const xml = await ok('RejectAppointment', { appointmentId, reason: 'Not available at that time' }, tokens.doctor);
    assert.equal(first(xml, 'status'), 'REJECTED');
    assert.equal(first(xml, 'statusReason'), 'Not available at that time');
  });

  test('booking notifications reach the doctor', async () => {
    const xml = await ok('GetNotifications', {}, tokens.doctor);
    assert.ok(all(xml, 'type').includes('APPOINTMENT_REQUEST'));
  });
});

describe('Doctor availability', () => {
  test('a doctor cannot change another doctor’s schedule', async () => {
    const doctors = await ok('GetAllDoctors');
    const otherId = all(doctors, 'doctorId').find((id) => id !== doctorId);
    const result = await call('BlockDoctorDate', { doctorId: otherId, date: '2099-01-05' }, tokens.doctor);
    assert.equal(result.fault, true);
    assert.equal(result.code, 'FORBIDDEN');
  });

  test('a doctor blocks and unblocks a date', async () => {
    const date = '2099-01-05';
    const blocked = await ok('BlockDoctorDate', { date, reason: 'SOAP test' }, tokens.doctor);
    assert.ok(all(blocked, 'date').includes(date));
    const slots = await ok('GetAvailableSlots', { doctorId, date });
    assert.equal(first(slots, 'working'), 'false');
    const unblocked = await ok('RemoveBlockedDate', { date }, tokens.doctor);
    assert.ok(!all(unblocked, 'date').includes(date));
  });

  test('an invalid schedule (end before start) is refused', async () => {
    const result = await call(
      'UpdateDoctorAvailability',
      { startTime: '17:00', endTime: '09:00' },
      tokens.doctor,
    );
    assert.equal(result.code, 'VALIDATION_ERROR');
  });
});
