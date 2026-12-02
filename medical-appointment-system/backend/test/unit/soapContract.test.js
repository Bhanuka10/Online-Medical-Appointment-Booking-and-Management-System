import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decodeRequest, encodeResponse } from '../../src/soap/definitions/codec.js';
import { buildWsdl } from '../../src/soap/definitions/wsdlBuilder.js';
import { NAMESPACE, operationNames, operations } from '../../src/soap/definitions/contract.js';
import { inspectEnvelope } from '../../src/soap/middleware/transport.js';
import { assertActionAllowed } from '../../src/business/appointmentRules.js';
import { ServiceError } from '../../src/utils/errors.js';

test('the committed WSDL matches the contract (run "npm run wsdl" after changing it)', () => {
  const file = fileURLToPath(new URL('../../wsdl/medicalAppointmentService.wsdl', import.meta.url));
  assert.equal(readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), buildWsdl());
});

test('the WSDL declares every operation with request, response, binding and fault', () => {
  const wsdl = buildWsdl();
  for (const name of operationNames) {
    assert.ok(wsdl.includes(`<xs:element name="${name}Request">`), `${name}Request element`);
    assert.ok(wsdl.includes(`<xs:element name="${name}Response">`), `${name}Response element`);
    assert.ok(wsdl.includes(`soapAction="${NAMESPACE}/${name}"`), `${name} soapAction`);
  }
  assert.equal(wsdl.match(/<wsdl:fault name="ServiceFault" message=/g).length, operationNames.length);
});

test('all operations required by the specification exist', () => {
  const required = [
    'ValidateUser', 'GetUserProfile', 'UpdateUserProfile',
    'GetAllDoctors', 'GetDoctorById', 'SearchDoctors', 'GetDoctorsBySpecialization', 'GetDoctorAvailability', 'AddDoctor', 'UpdateDoctor', 'DeactivateDoctor',
    'GetPatientById', 'UpdatePatient', 'GetPatientAppointments', 'GetPatientAppointmentHistory',
    'BookAppointment', 'GetAppointmentById', 'GetAllAppointments', 'GetAppointmentsByPatient', 'GetAppointmentsByDoctor', 'UpdateAppointment', 'CancelAppointment', 'ConfirmAppointment', 'RejectAppointment', 'CompleteAppointment',
    'GetAvailableSlots', 'SetDoctorAvailability', 'UpdateDoctorAvailability', 'BlockDoctorDate', 'RemoveBlockedDate',
    'GetDashboardStatistics', 'GetAllPatients', 'AdminGetAllDoctors', 'ManageSpecializations', 'GetSystemActivityLogs', 'GetAppointmentAnalytics',
  ];
  for (const name of required) assert.ok(operations[name], `${name} is missing from the contract`);
});

test('decodeRequest normalises what node-soap parses', () => {
  const decoded = decodeRequest('SetDoctorAvailability', {
    workingDays: { day: 'MON' }, // a single item arrives as a scalar
    startTime: '09:00',
    endTime: '17:00',
    appointmentDuration: '30', // numbers may arrive as text
    breaks: { break: [{ startTime: '12:00', endTime: '13:00', label: '' }] },
  });
  assert.deepEqual(decoded, {
    workingDays: ['MON'],
    startTime: '09:00',
    endTime: '17:00',
    appointmentDuration: 30,
    breaks: [{ startTime: '12:00', endTime: '13:00', label: '' }],
  });
});

test('decodeRequest treats empty and missing elements correctly', () => {
  assert.deepEqual(decodeRequest('GetAllDoctors', null), {});
  // Empty list wrapper = empty array; absent wrapper = undefined.
  assert.deepEqual(decodeRequest('UpdateDoctorAvailability', { breaks: '' }), { breaks: [] });
  assert.deepEqual(decodeRequest('UpdateDoctorAvailability', {}), {});
  // Empty enum / number elements mean "not provided"; unknown elements are dropped.
  assert.deepEqual(decodeRequest('UpdateDoctor', { doctorId: 'DOC001', accountStatus: '', experience: '', role: 'admin' }), {
    doctorId: 'DOC001',
  });
  assert.deepEqual(decodeRequest('MarkNotificationRead', { all: 'true' }), { all: true });
});

test('encodeResponse orders elements as in the WSDL, wraps lists and drops empty values', () => {
  const encoded = encodeResponse('GetAllDoctors', {
    doctors: [
      {
        accountStatus: 'ACTIVE',
        doctorId: 'DOC001',
        fullName: 'Dr. Test',
        specializationId: 'SPEC001',
        qualifications: 'MBBS',
        experience: '5',
        consultationFee: 2500,
        workingDays: ['MON', 'TUE'],
        email: undefined,
        biography: null,
        secretField: 'must not leak',
      },
    ],
    total: 1,
    message: 'ok',
    success: true,
  });
  assert.deepEqual(Object.keys(encoded), ['success', 'message', 'total', 'doctors']);
  const [doctor] = encoded.doctors.doctor;
  assert.deepEqual(Object.keys(doctor), [
    'doctorId', 'fullName', 'specializationId', 'qualifications', 'experience', 'consultationFee', 'workingDays', 'accountStatus',
  ]);
  assert.equal(doctor.experience, 5);
  assert.deepEqual(doctor.workingDays, { day: ['MON', 'TUE'] });
});

test('inspectEnvelope finds the operation element and rejects malformed XML', () => {
  const xml = `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:med="${NAMESPACE}">
    <soapenv:Header/><soapenv:Body><med:GetDoctorByIdRequest><med:doctorId>DOC001</med:doctorId></med:GetDoctorByIdRequest></soapenv:Body></soapenv:Envelope>`;
  assert.deepEqual(inspectEnvelope(xml), {
    envelopeNs: 'http://schemas.xmlsoap.org/soap/envelope/',
    hasBody: true,
    operationElement: 'GetDoctorByIdRequest',
    operationNs: NAMESPACE,
  });
  assert.throws(() => inspectEnvelope('<soapenv:Envelope><unclosed></soapenv:Envelope>'));
});

test('appointment state machine', () => {
  const past = new Date(Date.now() - 86400000).toISOString();
  const future = new Date(Date.now() + 86400000).toISOString();
  const base = { appointmentId: 'APT0001', patientId: 'PAT001', doctorId: 'DOC001', appointmentDate: '2030-01-07', startTime: '09:00' };
  const upcoming = (status) => ({ ...base, status, startAtUtc: future, endAtUtc: future });
  const elapsed = (status) => ({ ...base, status, startAtUtc: past, endAtUtc: past });
  const patient = { role: 'patient', patientId: 'PAT001' };
  const otherPatient = { role: 'patient', patientId: 'PAT002' };
  const doctor = { role: 'doctor', doctorId: 'DOC001' };
  const otherDoctor = { role: 'doctor', doctorId: 'DOC002' };
  const admin = { role: 'admin' };
  const codeOf = (fn) => {
    try {
      fn();
      return 'OK';
    } catch (error) {
      assert.ok(error instanceof ServiceError);
      return error.code;
    }
  };

  // Allowed transitions
  assert.equal(codeOf(() => assertActionAllowed('CONFIRM', upcoming('PENDING'), doctor)), 'OK');
  assert.equal(codeOf(() => assertActionAllowed('REJECT', upcoming('PENDING'), doctor)), 'OK');
  assert.equal(codeOf(() => assertActionAllowed('CANCEL', upcoming('CONFIRMED'), patient)), 'OK');
  assert.equal(codeOf(() => assertActionAllowed('CANCEL', upcoming('PENDING'), admin)), 'OK');
  assert.equal(codeOf(() => assertActionAllowed('COMPLETE', elapsed('CONFIRMED'), doctor)), 'OK');
  assert.equal(codeOf(() => assertActionAllowed('NO_SHOW', elapsed('CONFIRMED'), doctor)), 'OK');

  // Role restrictions
  assert.equal(codeOf(() => assertActionAllowed('CONFIRM', upcoming('PENDING'), patient)), 'FORBIDDEN');
  assert.equal(codeOf(() => assertActionAllowed('COMPLETE', elapsed('CONFIRMED'), patient)), 'FORBIDDEN');

  // Other people's appointments look like they do not exist
  assert.equal(codeOf(() => assertActionAllowed('CANCEL', upcoming('PENDING'), otherPatient)), 'NOT_FOUND');
  assert.equal(codeOf(() => assertActionAllowed('CONFIRM', upcoming('PENDING'), otherDoctor)), 'NOT_FOUND');
  assert.equal(codeOf(() => assertActionAllowed('CONFIRM', null, doctor)), 'NOT_FOUND');

  // State restrictions
  assert.equal(codeOf(() => assertActionAllowed('CANCEL', elapsed('COMPLETED'), patient)), 'INVALID_STATE');
  assert.equal(codeOf(() => assertActionAllowed('CANCEL', upcoming('CANCELLED'), patient)), 'INVALID_STATE');
  assert.equal(codeOf(() => assertActionAllowed('CONFIRM', upcoming('CONFIRMED'), doctor)), 'INVALID_STATE');
  assert.equal(codeOf(() => assertActionAllowed('REJECT', upcoming('CONFIRMED'), doctor)), 'INVALID_STATE');
  assert.equal(codeOf(() => assertActionAllowed('COMPLETE', upcoming('PENDING'), doctor)), 'INVALID_STATE');

  // Time restrictions
  assert.equal(codeOf(() => assertActionAllowed('COMPLETE', upcoming('CONFIRMED'), doctor)), 'INVALID_STATE');
  assert.equal(codeOf(() => assertActionAllowed('CONFIRM', elapsed('PENDING'), doctor)), 'INVALID_STATE');
  assert.equal(codeOf(() => assertActionAllowed('CANCEL', elapsed('CONFIRMED'), patient)), 'INVALID_STATE');
});
