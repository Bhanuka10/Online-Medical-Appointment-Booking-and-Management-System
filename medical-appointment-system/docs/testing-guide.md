# Testing Guide

This guide covers four kinds of testing:

- the automated test suites
- manual testing of the SOAP service with **SoapUI** and **Postman**
- a functional checklist for the web application
- the evidence to collect for the assignment

All examples assume the local setup from the [README](../README.md): the Firebase emulators, seeded demo data, the backend on port 5050 and the frontend on port 5173.

## 1. Prepare the environment

```bash
# terminal 1 - Firebase Auth + Firestore emulators (needs Java 11+)
npm run emulators

# terminal 2 - demo data (first run; use "npm run seed -- --reset" to start over)
npm run seed

# terminal 3 - SOAP backend
npm run backend

# terminal 4 - React frontend
npm run frontend
```

Check that the backend is running:

```bash
curl http://localhost:5050/health
curl "http://localhost:5050/soap/medicalAppointmentService?wsdl" | head
```

Demo accounts (emulator password `Demo@12345`):

| Role | Email | Linked ID |
|------|-------|-----------|
| Admin | admin@medibook.example.com | |
| Doctor | anjali.fernando@medibook.example.com | DOC001 (Cardiology) |
| Patient | nimal.perera@example.com | PAT001 |
| Patient | kumari.silva@example.com | PAT002 |

> The test suite and manual tests create appointments. Run `npm run seed -- --reset` whenever you want a clean data set, for example before recording evidence.

## 2. Automated tests

| Command | Suite | What it covers | Needs |
|---------|-------|----------------|-------|
| `npm test` | `backend/test/unit` (23 tests) | WSDL ⇄ contract consistency, XML decoding and encoding, envelope inspection, slot generation, schedule validation, Asia/Colombo time conversion, appointment state machine | nothing |
| `npm run test:soap` | `backend/test/soap` (28 tests) | Real HTTP SOAP calls against the running backend, using tokens from the Auth emulator | emulators + seed + backend |
| `npm run lint --prefix frontend` | oxlint | Static analysis of the React code | nothing |
| `npm run build` | Vite | Production build of the frontend | nothing |

Both test suites use the built-in Node.js test runner (`node --test`), so no extra test framework is needed.

### SOAP integration suite (`test/soap/soapEndpoint.test.js`)

The suite signs in through the Auth emulator REST API and then sends hand-written SOAP envelopes with `fetch`. This exercises exactly what SoapUI or Postman would send.

| Group | Test cases |
|-------|-----------|
| WSDL and public operations | WSDL is served; GetAllDoctors hides private contact details; SearchDoctors; GetDoctorById with availability; GetAvailableSlots statuses; unknown doctor → `NOT_FOUND` |
| Authentication and authorization | ValidateUser returns the role chosen by the server; no token → HTTP 401; forged token rejected; patient calling an admin operation → `FORBIDDEN`; admin reads dashboard statistics |
| Appointment booking workflow | Book → PENDING; slot now BOOKED; second patient → `SLOT_UNAVAILABLE`; past date refused; time outside the slot grid → `INVALID_SLOT`; bad input → `VALIDATION_ERROR` with field errors; other patient cannot read the appointment; patient cannot confirm; doctor confirms; second confirm → `INVALID_STATE`; patient cancels and the slot is free again; history shows the cancellation; doctor rejects with a reason; doctor receives a notification |
| Doctor availability | A doctor cannot edit another doctor's schedule; block and unblock a date; end time before start time is refused |

Environment overrides: `SOAP_TEST_ENDPOINT`, `AUTH_EMULATOR_URL` and `SEED_DEFAULT_PASSWORD`.

Expected output (abridged):

```
▶ WSDL and public operations
  ✔ GET ?wsdl returns the WSDL 1.1 contract
  ...
▶ Appointment booking workflow
  ✔ a second patient cannot book the same slot (double booking prevented)
  ...
ℹ tests 28
ℹ pass 28
ℹ fail 0
```

## 3. Getting an ID token for manual tests

Protected operations need `Authorization: Bearer <ID token>`. With the emulator you can get one from the Auth emulator REST API. Any API key is accepted.

```bash
curl -s -X POST \
  "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key" \
  -H "Content-Type: application/json" \
  -d '{"email":"nimal.perera@example.com","password":"Demo@12345","returnSecureToken":true}'
```

Copy the `idToken` value from the JSON response. It is valid for one hour.

Alternatively, sign in to the web app, open the browser dev tools and look at any request to `/soap/medicalAppointmentService`. The `Authorization` header contains the token.

## 4. Testing with SoapUI

1. **File → New SOAP Project**
   - Project name: `MediBook`
   - Initial WSDL: `http://localhost:5050/soap/medicalAppointmentService?wsdl`
   - Tick **Create sample requests for all operations**.
2. SoapUI reads the WSDL and lists all 47 operations under `MedicalAppointmentSoapBinding`, each with a generated request.
3. Open **GetSpecializations → Request 1**, delete the `?` placeholders and press **Run**. The response shows the 8 seeded specializations.
4. For protected operations, open the request's **Headers** tab (bottom of the request editor) and add:
   - Name `Authorization`, value `Bearer <ID token>`
5. Remove the optional elements you don't need. An empty `<med:status>?</med:status>` is sent as the literal `?` and fails validation.
6. Add **assertions** for the evidence (right-click the request → **Add Assertion**):
   - *SOAP Response* and *Schema Compliance* (validates against the WSDL)
   - *XPath Match*: `declare namespace med='http://medicalappointment.example.com/soap'; //med:success` = `true`
   - For negative tests: *SOAP Fault* plus an XPath Match on `//med:code`, e.g. `SLOT_UNAVAILABLE`
7. Optional: group the requests into a **TestSuite → TestCase** in the order of section 6, and use **Property Transfer** to pass `appointmentId` from BookAppointment to ConfirmAppointment.

## 5. Testing with Postman

Postman can import a WSDL, or you can build the requests by hand.

**Option A: import**

1. **Import → Link** → `http://localhost:5050/soap/medicalAppointmentService?wsdl`. Postman creates a collection with one request per operation.

**Option B: manual request**

1. Method `POST`, URL `http://localhost:5050/soap/medicalAppointmentService`.
2. Headers:
   - `Content-Type: text/xml; charset=utf-8`
   - `SOAPAction: "http://medicalappointment.example.com/soap/BookAppointment"` (optional)
   - `Authorization: Bearer {{patientToken}}`
3. Body → **raw** → XML:
   ```xml
   <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                     xmlns:med="http://medicalappointment.example.com/soap">
     <soapenv:Header/>
     <soapenv:Body>
       <med:BookAppointmentRequest>
         <med:doctorId>DOC001</med:doctorId>
         <med:appointmentDate>2026-12-15</med:appointmentDate>
         <med:appointmentTime>09:00</med:appointmentTime>
         <med:reason>Chest discomfort when climbing stairs</med:reason>
       </med:BookAppointmentRequest>
     </soapenv:Body>
   </soapenv:Envelope>
   ```
   Pick a date within the next 60 days that is a working day for the doctor. `GetAvailableSlots` shows the free times.

**Automating the token**: create an environment with `email` and `password`, and add this collection-level *Pre-request Script*:

```javascript
pm.sendRequest({
  url: 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key',
  method: 'POST',
  header: { 'Content-Type': 'application/json' },
  body: { mode: 'raw', raw: JSON.stringify({ email: pm.environment.get('email'), password: pm.environment.get('password'), returnSecureToken: true }) },
}, (err, res) => pm.environment.set('token', res.json().idToken));
```

**Test script** example for a request's *Tests* tab:

```javascript
const xml = xml2Json(pm.response.text());
const body = xml['soapenv:Envelope']['soapenv:Body'];
pm.test('HTTP 200', () => pm.response.to.have.status(200));
pm.test('success is true', () => pm.expect(body['med:BookAppointmentResponse']['med:success']).to.eql('true'));
pm.environment.set('appointmentId', body['med:BookAppointmentResponse']['med:appointmentId']);
```

## 6. Manual SOAP test cases

Run these in order after a fresh `npm run seed -- --reset`. The *Token* column names the account to sign in as.

| # | Operation | Token | Input | Expected |
|---|-----------|-------|-------|----------|
| S1 | `GET ?wsdl` | none | | WSDL 1.1 XML with 47 operations |
| S2 | GetSpecializations | none | | 8 specializations, `success=true` |
| S3 | SearchDoctors | none | `query=Fernando` | Dr. Anjali Fernando (DOC001), no email or phone |
| S4 | GetAvailableSlots | none | DOC001, next Monday | `working=true`, 30-minute slots, lunch break 12:30–13:30 missing |
| S5 | GetAvailableSlots | none | DOC001, a Sunday | `working=false` with a `note` |
| S6 | ValidateUser | none | | HTTP 401, `UNAUTHENTICATED` |
| S7 | ValidateUser | patient | | `role=patient`, `patientId=PAT001` |
| S8 | GetDashboardStatistics | patient | | `FORBIDDEN` |
| S9 | BookAppointment | patient (Nimal) | DOC001, free slot from S4 | `PENDING`, new `APT00xx` |
| S10 | BookAppointment | patient (Kumari) | same slot | `SLOT_UNAVAILABLE` |
| S11 | BookAppointment | patient | time `09:10` | `INVALID_SLOT` |
| S12 | BookAppointment | patient | date `2020-01-06` | `VALIDATION_ERROR`, fieldError `appointmentDate` |
| S13 | BookAppointment | patient | `reason` empty | `VALIDATION_ERROR`, fieldError `reason` |
| S14 | GetAppointmentById | patient (Kumari) | id from S9 | `NOT_FOUND` |
| S15 | ConfirmAppointment | patient | id from S9 | `FORBIDDEN` |
| S16 | GetAppointmentsByDoctor | doctor | `status=PENDING` | contains S9 |
| S17 | ConfirmAppointment | doctor | id from S9 | `CONFIRMED` |
| S18 | ConfirmAppointment | doctor | same id | `INVALID_STATE` |
| S19 | CompleteAppointment | doctor | same id (still in the future) | `INVALID_STATE` (cannot complete before the start time) |
| S20 | CancelAppointment | patient (Nimal) | same id, reason | `CANCELLED`; S4 shows the slot `AVAILABLE` again |
| S21 | GetNotifications | patient | | Booked, confirmed and cancelled notifications |
| S22 | BlockDoctorDate | doctor | a future working date | the date is in `blockedDates`; GetAvailableSlots on that date → `working=false` |
| S23 | RemoveBlockedDate | doctor | same date | date removed |
| S24 | SetDoctorAvailability | doctor | `doctorId=DOC002` | `FORBIDDEN` |
| S25 | SetDoctorAvailability | doctor | start `17:00`, end `09:00` | `VALIDATION_ERROR` |
| S26 | ManageSpecializations | admin | `ADD`, name `Cardiology` | `DUPLICATE_NAME` |
| S27 | ManageSpecializations | admin | `DELETE`, `SPEC001` | `SPECIALIZATION_IN_USE` |
| S28 | AddDoctor | admin | new doctor details | doctor `DOC011` + `passwordSetupLink` (no password in the response) |
| S29 | GetAppointmentAnalytics | admin | year range | rates and `LabelCount` series |
| S30 | (any) | any | `Content-Type: application/json` | HTTP 415 `UNSUPPORTED_MEDIA_TYPE` |
| S31 | (any) | any | body `<not-soap>` | HTTP 400 `MALFORMED_REQUEST` |

## 7. Web application checklist

**Public site**
- [ ] Home, About, Doctors, Doctor profile and Contact pages load data through SOAP
- [ ] Doctor search and filter by specialization
- [ ] The contact form returns a reference number

**Authentication**
- [ ] Patient registration (form validation, then redirect to the patient dashboard)
- [ ] Login redirects each role to its own dashboard
- [ ] A patient opening `/admin` is redirected back
- [ ] Forgot password: the emulator shows the reset link in the emulator terminal or UI, and the reset works

**Patient**
- [ ] Book: choose a specialization, doctor, date and slot, enter a reason, confirm. Booked and past slots cannot be selected.
- [ ] My appointments: details, reschedule, cancel
- [ ] History with filters, notifications, profile update, password change

**Doctor**
- [ ] The overview shows today's timeline and charts
- [ ] Requests: confirm or reject with a reason
- [ ] Schedule calendar, upcoming appointments, complete or no-show after the start time, add notes
- [ ] Availability: change working days, hours, duration and breaks (the preview updates live); block and unblock dates
- [ ] Patients list and profile

**Admin**
- [ ] The dashboard shows statistics
- [ ] Add a doctor (the setup link is shown), edit, deactivate (the doctor's upcoming appointments are cancelled), reactivate
- [ ] Patients: view details, deactivate, reactivate
- [ ] Appointments: filters plus every action, including reschedule
- [ ] Specializations CRUD (delete is blocked while the specialization is in use)
- [ ] Reports, with CSV export
- [ ] Activity logs
- [ ] Platform settings (turning off "allow patient registration" blocks sign-up)

**Concurrency demo**: sign in as two different patients in two browsers (or one normal and one private window). Open the same doctor, date and slot in both and press *Confirm* in both. Exactly one booking succeeds. The other shows "This time slot has just been booked by someone else."

**SOAP inspector**: with `VITE_ENABLE_SOAP_INSPECTOR=true`, the floating **SOAP** button shows the XML request and response of every call. Use it for screenshots that prove the frontend talks SOAP.

## 8. Evidence checklist for the report

- [ ] Screenshot of the WSDL in a browser (`?wsdl`)
- [ ] SoapUI project tree showing all operations
- [ ] SoapUI or Postman: a successful BookAppointment request and response
- [ ] SoapUI or Postman: the `SLOT_UNAVAILABLE` fault (double booking)
- [ ] SoapUI or Postman: the HTTP 401 `UNAUTHENTICATED` fault and a `FORBIDDEN` fault
- [ ] SoapUI or Postman: a `VALIDATION_ERROR` fault with `fieldErrors`
- [ ] Terminal output of `npm test` and `npm run test:soap` (all passing)
- [ ] Browser dev tools Network tab showing a `text/xml` POST to `/soap/medicalAppointmentService`
- [ ] SOAP inspector panel in the app
- [ ] Firestore emulator UI (`http://127.0.0.1:4000/firestore`) showing the `appointments` collection after a booking
- [ ] Each dashboard (patient, doctor, admin) and the mobile layout
