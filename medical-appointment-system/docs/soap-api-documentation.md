# SOAP API Documentation

Every business operation of MediBook is exposed as a **SOAP 1.1** web service (document/literal), implemented with `node-soap` on Node.js. This document describes the following:

- the endpoint and the conventions for building a request
- authentication
- the fault model
- every operation, with real request and response XML captured from the running service

> The WSDL is generated from `backend/src/soap/definitions/contract.js` by `npm run wsdl`. When this document and the WSDL disagree, the WSDL is authoritative.

## 1. Service summary

| Item | Value |
|------|-------|
| Service | `MedicalAppointmentService` |
| Port / binding | `MedicalAppointmentPort` / `MedicalAppointmentSoapBinding` |
| Endpoint (local) | `http://localhost:5050/soap/medicalAppointmentService` |
| WSDL | `http://localhost:5050/soap/medicalAppointmentService?wsdl` (static copy: `backend/wsdl/medicalAppointmentService.wsdl`) |
| Target namespace | `http://medicalappointment.example.com/soap` (prefix `med`) |
| SOAP version | 1.1, envelope namespace `http://schemas.xmlsoap.org/soap/envelope/` |
| Style / use | document / literal |
| Transport | HTTP `POST`, `Content-Type: text/xml; charset=utf-8` |
| SOAPAction | `http://medicalappointment.example.com/soap/<OperationName>`. It is optional, but when sent it must match the body element. |
| Operations | 47 |
| Timezone | Dates (`YYYY-MM-DD`) and times (`HH:mm`) are wall-clock values in **Asia/Colombo**. `dateTime` values are ISO-8601 UTC. |

## 2. Message conventions

**Request**: the Body contains exactly one element named `<OperationName>Request` in the `med` namespace. Its children follow the order given in the WSDL. Optional elements can be left out.

```xml
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                  xmlns:med="http://medicalappointment.example.com/soap">
  <soapenv:Header/>
  <soapenv:Body>
    <med:GetAvailableSlotsRequest>
      <med:doctorId>DOC001</med:doctorId>
      <med:date>2026-12-07</med:date>
    </med:GetAvailableSlotsRequest>
  </soapenv:Body>
</soapenv:Envelope>
```

**Response**: `<OperationName>Response` always begins with `<med:success>` and `<med:message>`, followed by the operation's own elements.

```xml
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                  xmlns:med="http://medicalappointment.example.com/soap">
  <soapenv:Body>
    <med:GetAvailableSlotsResponse>
      <med:success>true</med:success>
      <med:message>12 slot(s) available</med:message>
      <med:doctorId>DOC001</med:doctorId>
      <med:date>2026-12-07</med:date>
      <med:working>true</med:working>
      <med:appointmentDuration>30</med:appointmentDuration>
      <med:availableCount>12</med:availableCount>
      <med:slots>
        <med:slot>
          <med:startTime>09:00</med:startTime>
          <med:endTime>09:30</med:endTime>
          <med:available>true</med:available>
          <med:status>AVAILABLE</med:status>
        </med:slot>
        <med:slot>
          <med:startTime>09:30</med:startTime>
          <med:endTime>10:00</med:endTime>
          <med:available>true</med:available>
          <med:status>AVAILABLE</med:status>
        </med:slot>
        <!-- ... -->
      </med:slots>
    </med:GetAvailableSlotsResponse>
  </soapenv:Body>
</soapenv:Envelope>
```

**Lists** are wrapper elements with repeated items, for example `<med:doctors><med:doctor>…</med:doctor>…</med:doctors>` or `<med:workingDays><med:day>MON</med:day>…</med:workingDays>`. An empty list is sent as an empty wrapper.

**Booleans** are `true` or `false`. **Numbers** use `.` as the decimal separator.

## 3. Authentication

Credentials are handled by **Firebase Authentication** and never travel inside a SOAP message.

1. The client signs in with Firebase Auth (Web SDK, or the Auth emulator REST API in tests) and obtains an **ID token** (JWT, valid for one hour).
2. Every non-public call sends it in the HTTP header:
   ```
   Authorization: Bearer eyJhbGciOiJSUzI1NiIsImtpZCI6...
   ```
3. The server verifies the token with the Admin SDK and then loads `users/{uid}`. The role and account status come **from Firestore, not from the request**.
4. The operation's access rule is checked: `public`, any signed-in user, or a list of roles. Ownership rules apply on top. For example, a patient can read only their own appointments, and a doctor can manage only their own schedule.

| Access value | Meaning |
|--------------|---------|
| Public | No token needed |
| Any signed-in user | A valid token and an active profile |
| New Firebase account without profile | A valid token whose `users` document does not exist yet (only `RegisterPatient`) |
| `patient`, `doctor`, `admin` | The caller must have one of the listed roles |

`ValidateUser` is what the frontend calls right after sign-in to learn the role and redirect to the right dashboard:

```xml
<!-- Request (header: Authorization: Bearer <ID token>) -->
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                  xmlns:med="http://medicalappointment.example.com/soap">
  <soapenv:Header/>
  <soapenv:Body>
    <med:ValidateUserRequest>
      <med:recordLogin>true</med:recordLogin>
    </med:ValidateUserRequest>
  </soapenv:Body>
</soapenv:Envelope>

<!-- Response -->
<med:ValidateUserResponse>
  <med:success>true</med:success>
  <med:message>Token is valid</med:message>
  <med:user>
    <med:uid>8XGXesQVbbI7FlzVDhtijAvumevb</med:uid>
    <med:fullName>Kumari Silva</med:fullName>
    <med:email>kumari.silva@example.com</med:email>
    <med:phone>+94 71 123 4502</med:phone>
    <med:role>patient</med:role>
    <med:profileImage></med:profileImage>
    <med:accountStatus>ACTIVE</med:accountStatus>
    <med:patientId>PAT002</med:patientId>
    <med:createdAt>2026-06-25T18:48:56.259Z</med:createdAt>
    <med:updatedAt>2026-12-02T18:39:56.017Z</med:updatedAt>
  </med:user>
</med:ValidateUserResponse>
```

No response ever contains a password, ID token, refresh token or service-account data.

## 4. Faults

Errors are returned as standard **SOAP 1.1 Faults**. The `<detail>` element carries a `med:ServiceFault`, which the WSDL declares as the fault message of every operation:

```xml
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                  xmlns:med="http://medicalappointment.example.com/soap">
  <soapenv:Body>
    <soapenv:Fault>
      <faultcode>soapenv:Client</faultcode>
      <faultstring>Validation failed - reason: Reason for visit must be at least 3 characters</faultstring>
      <detail>
        <med:ServiceFault>
          <med:code>VALIDATION_ERROR</med:code>
          <med:message>Validation failed - reason: Reason for visit must be at least 3 characters</med:message>
          <med:fieldErrors>
            <med:fieldError>
              <med:field>reason</med:field>
              <med:message>Reason for visit must be at least 3 characters</med:message>
            </med:fieldError>
          </med:fieldErrors>
        </med:ServiceFault>
      </detail>
    </soapenv:Fault>
  </soapenv:Body>
</soapenv:Envelope>
```

- `faultcode` is `soapenv:Client` when the caller must change the request, and `soapenv:Server` for internal failures.
- `med:code` is a stable machine-readable code. Clients branch on it, never on the text.
- `med:fieldErrors` is present for validation errors. The React forms use it to highlight the exact fields.
- Unexpected server errors are logged on the server only. The caller receives a generic `INTERNAL_ERROR` with no stack trace or internal details.

### HTTP status policy

SOAP 1.1 (WS-I Basic Profile R1126) requires **HTTP 500** for a response that carries a Fault, so every fault raised while an operation runs uses 500. Problems detected at the transport level, before the operation runs, use the matching HTTP status.

| HTTP | `med:code` | Cause |
|------|-----------|-------|
| 400 | `MALFORMED_REQUEST` | Body is not well-formed XML, or not a SOAP 1.1 envelope with a Body |
| 401 | `UNAUTHENTICATED` | Missing, malformed, expired or revoked ID token on a non-public operation |
| 403 | `ACCOUNT_DISABLED` | The account is `INACTIVE` |
| 405 | (plain text) | Method other than `POST`, or `GET` without `?wsdl` |
| 413 | `PAYLOAD_TOO_LARGE` | Body larger than `MAX_SOAP_BODY_BYTES` (256 KB by default) |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` is not `text/xml` |
| 429 | `RATE_LIMITED` | Too many requests from this IP address |
| 500 | everything below | Fault raised by the operation |

### Fault codes

| Code | Raised when |
|------|-------------|
| `VERSION_MISMATCH` | A SOAP 1.2 envelope was sent |
| `UNKNOWN_OPERATION` | The Body is empty, the element is in the wrong namespace, or the operation does not exist |
| `SOAP_ACTION_MISMATCH` | The `SOAPAction` header names a different operation than the Body element |
| `VALIDATION_ERROR` | Input failed validation: missing or ill-formatted field, past date, outside the booking window, and so on (includes `fieldErrors`) |
| `FORBIDDEN` | The role may not call the operation, or the caller does not own the resource |
| `NOT_FOUND` | Doctor, patient, appointment, specialization or availability does not exist, or is not visible to the caller |
| `PROFILE_NOT_FOUND` | The token is valid but no `users` profile exists yet. The client should show the "complete profile" form and call `RegisterPatient`. |
| `ALREADY_REGISTERED` | `RegisterPatient` was called for an account that already has a profile |
| `EMAIL_IN_USE` | `AddDoctor` used an email that already has an account |
| `INVALID_SLOT` | The requested time is not one of the slots generated by the doctor's schedule |
| `SLOT_UNAVAILABLE` | The slot is taken (including when the slot is lost to a concurrent booking), the day is blocked or not a working day, or the doctor is inactive |
| `PATIENT_DOUBLE_BOOKING` | The patient already has an overlapping appointment at that time |
| `INVALID_STATE` | The appointment status does not allow the action, e.g. confirming a cancelled appointment or completing before the start time |
| `DATE_HAS_APPOINTMENTS` | `BlockDoctorDate` on a date that still has open (pending or confirmed) appointments |
| `DATE_ALREADY_BLOCKED` | `BlockDoctorDate` on a date that is already blocked |
| `DUPLICATE_NAME` | A specialization with that name already exists |
| `SPECIALIZATION_IN_USE` | Deleting a specialization that active doctors still use |
| `INTERNAL_ERROR` | Unexpected server error (`soapenv:Server`) |

## 5. Data types

**Simple types**

| Type | Definition |
|------|-----------|
| `DateString` | `\d{4}-\d{2}-\d{2}` (Asia/Colombo date) |
| `TimeString` | `([01]\d\|2[0-3]):[0-5]\d` (24-hour) |
| `AppointmentStatus` | `PENDING`, `CONFIRMED`, `REJECTED`, `CANCELLED`, `COMPLETED`, `NO_SHOW` |
| `UserRole` | `patient`, `doctor`, `admin` |
| `AccountStatus` | `ACTIVE`, `INACTIVE` |
| `DayOfWeek` | `MON` … `SUN` |
| `Gender` | `MALE`, `FEMALE`, `OTHER` |
| `SpecializationAction` | `ADD`, `UPDATE`, `DELETE` |
| `SlotStatus` | `AVAILABLE`, `BOOKED`, `PAST` |

**Main complex types** (`?` means optional, `minOccurs="0"`)

| Type | Elements |
|------|---------|
| `User` | uid, fullName, email, phone?, role, profileImage?, accountStatus, patientId?, doctorId?, createdAt?, updatedAt? |
| `Doctor` | doctorId, uid?, fullName, email?, phone?, specializationId, specializationName?, qualifications, experience, biography?, consultationFee, profileImage?, workingDays?, workingHours? (startTime, endTime), appointmentDuration?, accountStatus, createdAt?, updatedAt? |
| `Patient` | patientId, uid?, fullName, email?, phone?, dateOfBirth?, gender?, address?, accountStatus?, totalAppointments?, lastAppointmentDate?, createdAt?, updatedAt? |
| `Appointment` | appointmentId, patientId, patientName?, patientEmail?, patientPhone?, doctorId, doctorName?, specializationName?, appointmentDate, startTime, endTime, startAtUtc?, endAtUtc?, reason?, status, statusReason?, doctorNotes?, createdAt?, updatedAt? |
| `Availability` | availabilityId, doctorId, workingDays, startTime, endTime, appointmentDuration, breaks (`<break>`: startTime, endTime, label?), blockedDates (`<blockedDate>`: date, reason?), updatedAt? |
| `Slot` | startTime, endTime, available, status |
| `Specialization` | specializationId, name, description?, icon?, doctorCount?, createdAt? |
| `Notification` | notificationId, userId, title, message, type, isRead, createdAt |
| `ActivityLog` | logId, userId?, userName?, userRole?, action, description, timestamp |
| `PlatformSettings` | hospitalName, tagline?, contactEmail, contactPhone, address, openingHours, timezone, maxAdvanceBookingDays, minLeadTimeMinutes, allowPatientRegistration, updatedAt? |
| `LabelCount` | label, count (used for chart series) |
| `DashboardStatistics`, `DoctorStatistics`, `PublicStatistics` | Counters. See the WSDL for the full element lists. |

Fields marked optional are left out of a response when the caller may not see them. For example, a doctor's private email and phone are left out of the public directory.

## 6. Operation reference

This reference is generated from `contract.js`. Request elements must appear in the order listed. A `?` marks an optional element.

### AuthenticationService

| Operation | Access | Request (`<med:{Op}Request>`) | Response (after `success`, `message`) |
|---|---|---|---|
| **ValidateUser**<br/>Verifies the Firebase ID token sent in the HTTP Authorization header and returns the server-side identity and role. Used for role-based redirection after sign-in. | Any signed-in user | `recordLogin`?: boolean | `user`: User |
| **RegisterPatient**<br/>Creates the patient profile for a freshly created Firebase Authentication account. The role is always set to "patient" by the server. | New Firebase account without profile | `fullName`: string<br/>`phone`: string<br/>`dateOfBirth`: DateString<br/>`gender`: Gender<br/>`address`: string | `user`: User<br/>`patient`: Patient |
| **GetUserProfile**<br/>Returns the profile of the signed-in user together with the linked patient or doctor record. | Any signed-in user | _(empty)_ | `user`: User<br/>`patient`?: Patient<br/>`doctor`?: Doctor |
| **UpdateUserProfile**<br/>Updates the basic account details (name, phone, profile image) of the signed-in user. | Any signed-in user | `fullName`?: string<br/>`phone`?: string<br/>`profileImage`?: string | `user`: User |

### DoctorService

| Operation | Access | Request (`<med:{Op}Request>`) | Response (after `success`, `message`) |
|---|---|---|---|
| **GetAllDoctors**<br/>Lists every active doctor. | Public | _(empty)_ | `total`: int<br/>`doctors`: DoctorList (`<doctor>` items) |
| **GetDoctorById**<br/>Returns one doctor with the weekly availability. Inactive doctors are only visible to administrators and to the doctor themself. | Public | `doctorId`: string | `doctor`: Doctor<br/>`availability`?: Availability |
| **SearchDoctors**<br/>Searches active doctors by name, qualification or specialization name, optionally restricted to one specialization. | Public | `query`?: string<br/>`specializationId`?: string | `total`: int<br/>`doctors`: DoctorList (`<doctor>` items) |
| **GetDoctorsBySpecialization**<br/>Lists the active doctors of one specialization. | Public | `specializationId`: string | `total`: int<br/>`doctors`: DoctorList (`<doctor>` items) |
| **GetDoctorAvailability**<br/>Returns the working days, working hours, slot duration, breaks and blocked dates of a doctor. | Public | `doctorId`: string | `availability`: Availability |
| **AddDoctor**<br/>Creates a doctor account (Firebase Authentication user, role and profile). No password travels over SOAP: the response contains a one-time link the doctor uses to choose a password. | admin | `fullName`: string<br/>`email`: string<br/>`phone`: string<br/>`specializationId`: string<br/>`qualifications`: string<br/>`experience`: int<br/>`biography`?: string<br/>`consultationFee`: decimal<br/>`profileImage`?: string | `doctor`: Doctor<br/>`passwordSetupLink`?: string |
| **UpdateDoctor**<br/>Updates a doctor profile. Administrators may change every field; a doctor may only change their own phone, biography, qualifications and profile image. | admin, doctor | `doctorId`: string<br/>`fullName`?: string<br/>`phone`?: string<br/>`specializationId`?: string<br/>`qualifications`?: string<br/>`experience`?: int<br/>`biography`?: string<br/>`consultationFee`?: decimal<br/>`profileImage`?: string<br/>`accountStatus`?: AccountStatus | `doctor`: Doctor |
| **DeactivateDoctor**<br/>Deactivates a doctor: the account can no longer sign in, the doctor disappears from the public directory and all upcoming appointments are cancelled with a notification to each patient. | admin | `doctorId`: string<br/>`reason`?: string | `doctor`: Doctor<br/>`cancelledAppointments`: int |

### PatientService

| Operation | Access | Request (`<med:{Op}Request>`) | Response (after `success`, `message`) |
|---|---|---|---|
| **GetPatientById**<br/>Returns a patient record. Patients can read only their own record; doctors only patients who have an appointment with them. | patient, doctor, admin | `patientId`: string | `patient`: Patient |
| **UpdatePatient**<br/>Updates a patient record. Only administrators may change accountStatus. | patient, admin | `patientId`: string<br/>`fullName`?: string<br/>`phone`?: string<br/>`dateOfBirth`?: DateString<br/>`gender`?: Gender<br/>`address`?: string<br/>`accountStatus`?: AccountStatus | `patient`: Patient |
| **GetPatientAppointments**<br/>Upcoming appointments (PENDING or CONFIRMED and not yet finished) of a patient. patientId defaults to the caller. | patient, admin | `patientId`?: string | `total`: int<br/>`appointments`: AppointmentList (`<appointment>` items) |
| **GetPatientAppointmentHistory**<br/>Past and closed appointments (completed, cancelled, rejected, no-show or already elapsed) of a patient. patientId defaults to the caller. | patient, admin | `patientId`?: string | `total`: int<br/>`appointments`: AppointmentList (`<appointment>` items) |

### AppointmentService

| Operation | Access | Request (`<med:{Op}Request>`) | Response (after `success`, `message`) |
|---|---|---|---|
| **BookAppointment**<br/>Books a slot for the signed-in patient. The slot is validated against the doctor availability and reserved inside a Firestore transaction, so two patients can never obtain the same slot. | patient | `doctorId`: string<br/>`appointmentDate`: DateString<br/>`appointmentTime`: TimeString<br/>`reason`: string | `appointmentId`: string<br/>`status`: AppointmentStatus<br/>`appointment`: Appointment |
| **GetAppointmentById**<br/>Returns one appointment. Patients and doctors can only read appointments they take part in. | patient, doctor, admin | `appointmentId`: string | `appointment`: Appointment |
| **GetAllAppointments**<br/>Lists all appointments with optional filters. | admin | `status`?: AppointmentStatus<br/>`doctorId`?: string<br/>`patientId`?: string<br/>`dateFrom`?: DateString<br/>`dateTo`?: DateString<br/>`query`?: string | `total`: int<br/>`appointments`: AppointmentList (`<appointment>` items) |
| **GetAppointmentsByPatient**<br/>Lists every appointment of a patient, optionally filtered by status. | patient, admin | `patientId`: string<br/>`status`?: AppointmentStatus | `total`: int<br/>`appointments`: AppointmentList (`<appointment>` items) |
| **GetAppointmentsByDoctor**<br/>Lists the appointments of a doctor, optionally filtered by status and date range. doctorId defaults to the calling doctor. | doctor, admin | `doctorId`?: string<br/>`status`?: AppointmentStatus<br/>`dateFrom`?: DateString<br/>`dateTo`?: DateString | `total`: int<br/>`appointments`: AppointmentList (`<appointment>` items) |
| **UpdateAppointment**<br/>Updates an open appointment. Patients and administrators may change the reason or move it to another free slot (which returns it to PENDING); the doctor may record notes. | patient, doctor, admin | `appointmentId`: string<br/>`appointmentDate`?: DateString<br/>`appointmentTime`?: TimeString<br/>`reason`?: string<br/>`doctorNotes`?: string | `appointment`: Appointment |
| **CancelAppointment**<br/>Cancels a PENDING or CONFIRMED appointment and frees the slot. | patient, doctor, admin | `appointmentId`: string<br/>`reason`?: string | `appointmentId`: string<br/>`status`: AppointmentStatus<br/>`appointment`: Appointment |
| **ConfirmAppointment**<br/>Accepts a PENDING appointment request. | doctor, admin | `appointmentId`: string | `appointmentId`: string<br/>`status`: AppointmentStatus<br/>`appointment`: Appointment |
| **RejectAppointment**<br/>Rejects a PENDING appointment request with a reason and frees the slot. | doctor, admin | `appointmentId`: string<br/>`reason`: string | `appointmentId`: string<br/>`status`: AppointmentStatus<br/>`appointment`: Appointment |
| **CompleteAppointment**<br/>Marks a CONFIRMED appointment whose start time has passed as COMPLETED. | doctor, admin | `appointmentId`: string<br/>`doctorNotes`?: string | `appointmentId`: string<br/>`status`: AppointmentStatus<br/>`appointment`: Appointment |
| **MarkAppointmentNoShow**<br/>Marks a CONFIRMED appointment whose start time has passed as NO_SHOW (the patient did not attend). | doctor, admin | `appointmentId`: string | `appointmentId`: string<br/>`status`: AppointmentStatus<br/>`appointment`: Appointment |

### AvailabilityService

| Operation | Access | Request (`<med:{Op}Request>`) | Response (after `success`, `message`) |
|---|---|---|---|
| **GetAvailableSlots**<br/>Generates the slots of a doctor for one date and flags each as AVAILABLE, BOOKED or PAST. | Public | `doctorId`: string<br/>`date`: DateString | `doctorId`: string<br/>`date`: DateString<br/>`working`: boolean<br/>`note`?: string<br/>`appointmentDuration`: int<br/>`availableCount`: int<br/>`slots`: SlotList (`<slot>` items) |
| **SetDoctorAvailability**<br/>Replaces the weekly schedule of a doctor (working days, hours, slot duration and breaks). Blocked dates are kept. | doctor, admin | `doctorId`?: string<br/>`workingDays`: DayList (`<day>` items)<br/>`startTime`: TimeString<br/>`endTime`: TimeString<br/>`appointmentDuration`: int<br/>`breaks`?: BreakList (`<break>` items) | `availability`: Availability |
| **UpdateDoctorAvailability**<br/>Partially updates the weekly schedule of a doctor; omitted elements keep their current value. | doctor, admin | `doctorId`?: string<br/>`workingDays`?: DayList (`<day>` items)<br/>`startTime`?: TimeString<br/>`endTime`?: TimeString<br/>`appointmentDuration`?: int<br/>`breaks`?: BreakList (`<break>` items) | `availability`: Availability |
| **BlockDoctorDate**<br/>Marks a date as unavailable. Refused while the doctor still has open appointments on that date. | doctor, admin | `doctorId`?: string<br/>`date`: DateString<br/>`reason`?: string | `availability`: Availability |
| **RemoveBlockedDate**<br/>Makes a previously blocked date bookable again. | doctor, admin | `doctorId`?: string<br/>`date`: DateString | `availability`: Availability |

### AdminService

| Operation | Access | Request (`<med:{Op}Request>`) | Response (after `success`, `message`) |
|---|---|---|---|
| **GetDashboardStatistics**<br/>Headline counters for the administrator dashboard plus the latest registrations and appointments. | admin | _(empty)_ | `statistics`: DashboardStatistics<br/>`recentPatients`: PatientList (`<patient>` items)<br/>`recentAppointments`: AppointmentList (`<appointment>` items) |
| **GetAllPatients**<br/>Lists patients with optional text search and status filter. | admin | `query`?: string<br/>`accountStatus`?: AccountStatus | `total`: int<br/>`patients`: PatientList (`<patient>` items) |
| **AdminGetAllDoctors**<br/>AdminService.GetAllDoctors — lists doctors including inactive ones and private contact details. (Named AdminGetAllDoctors on the wire because operation names must be unique within a WSDL port type.) | admin | `query`?: string<br/>`specializationId`?: string<br/>`accountStatus`?: AccountStatus | `total`: int<br/>`doctors`: DoctorList (`<doctor>` items) |
| **ManageSpecializations**<br/>Adds, updates or deletes a specialization. A specialization referenced by an active doctor cannot be deleted. | admin | `action`: SpecializationAction<br/>`specializationId`?: string<br/>`name`?: string<br/>`description`?: string<br/>`icon`?: string | `specialization`?: Specialization<br/>`specializations`: SpecializationList (`<specialization>` items) |
| **GetSystemActivityLogs**<br/>Returns the most recent audit log entries, newest first. | admin | `limit`?: int<br/>`action`?: string<br/>`query`?: string | `total`: int<br/>`logs`: ActivityLogList (`<log>` items) |
| **GetAppointmentAnalytics**<br/>Aggregated appointment analytics for reports: bookings per month, per status, per specialization, per doctor and per weekday. | admin | `dateFrom`?: DateString<br/>`dateTo`?: DateString | `totalAppointments`: int<br/>`completionRate`: decimal<br/>`cancellationRate`: decimal<br/>`noShowRate`: decimal<br/>`monthlyBookings`: LabelCountList (`<entry>` items)<br/>`statusBreakdown`: LabelCountList (`<entry>` items)<br/>`bySpecialization`: LabelCountList (`<entry>` items)<br/>`byDoctor`: LabelCountList (`<entry>` items)<br/>`byWeekday`: LabelCountList (`<entry>` items) |
| **GetPlatformSettings**<br/>Public platform settings: hospital contact details, timezone and booking rules. | Public | _(empty)_ | `settings`: PlatformSettings |
| **UpdatePlatformSettings**<br/>Updates the platform settings. | admin | `hospitalName`?: string<br/>`tagline`?: string<br/>`contactEmail`?: string<br/>`contactPhone`?: string<br/>`address`?: string<br/>`openingHours`?: string<br/>`maxAdvanceBookingDays`?: int<br/>`minLeadTimeMinutes`?: int<br/>`allowPatientRegistration`?: boolean | `settings`: PlatformSettings |

### SupportService

| Operation | Access | Request (`<med:{Op}Request>`) | Response (after `success`, `message`) |
|---|---|---|---|
| **GetSpecializations**<br/>Lists the medical specializations with the number of active doctors in each. | Public | _(empty)_ | `total`: int<br/>`specializations`: SpecializationList (`<specialization>` items) |
| **GetPublicStatistics**<br/>Anonymous headline numbers shown on the public website. | Public | _(empty)_ | `statistics`: PublicStatistics |
| **GetNotifications**<br/>Notifications of the signed-in user, newest first. | Any signed-in user | `unreadOnly`?: boolean | `total`: int<br/>`unreadCount`: int<br/>`notifications`: NotificationList (`<notification>` items) |
| **MarkNotificationRead**<br/>Marks one notification (notificationId) or all notifications (all=true) of the signed-in user as read. | Any signed-in user | `notificationId`?: string<br/>`all`?: boolean | `unreadCount`: int |
| **GetDoctorPatients**<br/>Patients who have (or had) at least one appointment with the calling doctor. | doctor | _(empty)_ | `total`: int<br/>`patients`: PatientList (`<patient>` items) |
| **GetDoctorStatistics**<br/>Appointment counters and the weekly workload of a doctor. doctorId defaults to the calling doctor. | doctor, admin | `doctorId`?: string | `statistics`: DoctorStatistics |
| **SubmitContactMessage**<br/>Stores a message sent through the public contact form. | Public | `fullName`: string<br/>`email`: string<br/>`subject`: string<br/>`message`: string | `reference`: string |

## 7. Worked examples

The responses below were captured from the running service, with the outer envelope shortened and the XML indented for readability. The headers sent with each request are:

```
POST /soap/medicalAppointmentService HTTP/1.1
Content-Type: text/xml; charset=utf-8
SOAPAction: "http://medicalappointment.example.com/soap/<OperationName>"
Authorization: Bearer <Firebase ID token>      (non-public operations only)
```

### 7.1 BookAppointment (patient)

Request:

```xml
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                  xmlns:med="http://medicalappointment.example.com/soap">
  <soapenv:Header/>
  <soapenv:Body>
    <med:BookAppointmentRequest>
      <med:doctorId>DOC003</med:doctorId>
      <med:appointmentDate>2026-12-15</med:appointmentDate>
      <med:appointmentTime>10:00</med:appointmentTime>
      <med:reason>Recurring headaches for two weeks</med:reason>
    </med:BookAppointmentRequest>
  </soapenv:Body>
</soapenv:Envelope>
```

Response (HTTP 200):

```xml
<med:BookAppointmentResponse>
  <med:success>true</med:success>
  <med:message>Appointment booked successfully</med:message>
  <med:appointmentId>APT0033</med:appointmentId>
  <med:status>PENDING</med:status>
  <med:appointment>
    <med:appointmentId>APT0033</med:appointmentId>
    <med:patientId>PAT002</med:patientId>
    <med:patientName>Kumari Silva</med:patientName>
    <med:doctorId>DOC003</med:doctorId>
    <med:doctorName>Dr. Tharushi Wickramasinghe</med:doctorName>
    <med:specializationName>Dermatology</med:specializationName>
    <med:appointmentDate>2026-12-15</med:appointmentDate>
    <med:startTime>10:00</med:startTime>
    <med:endTime>10:30</med:endTime>
    <med:startAtUtc>2026-12-15T04:30:00.000Z</med:startAtUtc>
    <med:endAtUtc>2026-12-15T05:00:00.000Z</med:endAtUtc>
    <med:reason>Recurring headaches for two weeks</med:reason>
    <med:status>PENDING</med:status>
    <med:createdAt>2026-12-02T19:01:00.944Z</med:createdAt>
    <med:updatedAt>2026-12-02T19:01:00.944Z</med:updatedAt>
  </med:appointment>
</med:BookAppointmentResponse>
```

`10:00` in Asia/Colombo is `04:30Z`. The doctor and the patient each receive a notification, and an activity-log entry is written.

### 7.2 Double booking: the same slot requested by another patient

The same request sent with another patient's token returns HTTP 500:

```xml
<soapenv:Fault>
  <faultcode>soapenv:Client</faultcode>
  <faultstring>This time slot has just been booked by someone else. Please choose another slot.</faultstring>
  <detail>
    <med:ServiceFault>
      <med:code>SLOT_UNAVAILABLE</med:code>
      <med:message>This time slot has just been booked by someone else. Please choose another slot.</med:message>
    </med:ServiceFault>
  </detail>
</soapenv:Fault>
```

### 7.3 Booking in the past

Booking `2020-01-06` at `09:00` returns HTTP 500:

```xml
<soapenv:Fault>
  <faultcode>soapenv:Client</faultcode>
  <faultstring>Appointments cannot be booked in the past.</faultstring>
  <detail>
    <med:ServiceFault>
      <med:code>VALIDATION_ERROR</med:code>
      <med:message>Appointments cannot be booked in the past.</med:message>
      <med:fieldErrors>
        <med:fieldError>
          <med:field>appointmentDate</med:field>
          <med:message>Choose a date and time in the future</med:message>
        </med:fieldError>
      </med:fieldErrors>
    </med:ServiceFault>
  </detail>
</soapenv:Fault>
```

### 7.4 Role check: a patient tries to confirm

```xml
<!-- Request -->
<med:ConfirmAppointmentRequest>
  <med:appointmentId>APT0033</med:appointmentId>
</med:ConfirmAppointmentRequest>

<!-- Response (HTTP 500) -->
<soapenv:Fault>
  <faultcode>soapenv:Client</faultcode>
  <faultstring>The role "patient" is not allowed to call ConfirmAppointment.</faultstring>
  <detail>
    <med:ServiceFault>
      <med:code>FORBIDDEN</med:code>
      <med:message>The role "patient" is not allowed to call ConfirmAppointment.</med:message>
    </med:ServiceFault>
  </detail>
</soapenv:Fault>
```

### 7.5 CancelAppointment and the state machine

```xml
<!-- Request (patient who owns APT0033) -->
<med:CancelAppointmentRequest>
  <med:appointmentId>APT0033</med:appointmentId>
  <med:reason>Feeling better</med:reason>
</med:CancelAppointmentRequest>

<!-- Response (HTTP 200) -->
<med:CancelAppointmentResponse>
  <med:success>true</med:success>
  <med:message>Appointment cancelled successfully</med:message>
  <med:appointmentId>APT0033</med:appointmentId>
  <med:status>CANCELLED</med:status>
  <med:appointment>
    <!-- ... same fields as above ... -->
    <med:status>CANCELLED</med:status>
    <med:statusReason>Feeling better</med:statusReason>
  </med:appointment>
</med:CancelAppointmentResponse>
```

Cancelling it a second time returns:

```xml
<soapenv:Fault>
  <faultcode>soapenv:Client</faultcode>
  <faultstring>This appointment is already cancelled and cannot be cancelled.</faultstring>
  <detail>
    <med:ServiceFault>
      <med:code>INVALID_STATE</med:code>
      <med:message>This appointment is already cancelled and cannot be cancelled.</med:message>
    </med:ServiceFault>
  </detail>
</soapenv:Fault>
```

The slot `10:00` is now reported as `AVAILABLE` again by `GetAvailableSlots`.

### 7.6 Missing token (HTTP 401)

```xml
<soapenv:Fault>
  <faultcode>soapenv:Client</faultcode>
  <faultstring>Authentication is required. Send a valid Firebase ID token in the Authorization header.</faultstring>
  <detail>
    <med:ServiceFault>
      <med:code>UNAUTHENTICATED</med:code>
      <med:message>Authentication is required. Send a valid Firebase ID token in the Authorization header.</med:message>
    </med:ServiceFault>
  </detail>
</soapenv:Fault>
```

### 7.7 Transport errors

| Request | Result |
|---------|--------|
| Body `<not-soap>` | HTTP 400, `MALFORMED_REQUEST`: "The request body is not well-formed XML." |
| `Content-Type: application/json` | HTTP 415, `UNSUPPORTED_MEDIA_TYPE`: "SOAP 1.1 requests must use the Content-Type "text/xml; charset=utf-8"." |
| `<med:DeleteEverythingRequest/>` | HTTP 500, `UNKNOWN_OPERATION` |
| SOAPAction `…/GetAllDoctors` with a `GetSpecializationsRequest` body | HTTP 500, `SOAP_ACTION_MISMATCH` |

### 7.8 More request bodies

```xml
<!-- RegisterPatient (token of a freshly created Firebase account) -->
<med:RegisterPatientRequest>
  <med:fullName>Sahan Perera</med:fullName>
  <med:phone>+94 77 123 4567</med:phone>
  <med:dateOfBirth>1995-04-12</med:dateOfBirth>
  <med:gender>MALE</med:gender>
  <med:address>12 Lake Road, Kandy</med:address>
</med:RegisterPatientRequest>

<!-- SearchDoctors (public) -->
<med:SearchDoctorsRequest>
  <med:query>cardio</med:query>
</med:SearchDoctorsRequest>

<!-- RejectAppointment (doctor) -->
<med:RejectAppointmentRequest>
  <med:appointmentId>APT0034</med:appointmentId>
  <med:reason>Doctor unavailable on this day, please book another date</med:reason>
</med:RejectAppointmentRequest>

<!-- CompleteAppointment (doctor, after the start time) -->
<med:CompleteAppointmentRequest>
  <med:appointmentId>APT0020</med:appointmentId>
  <med:doctorNotes>BP 130/85. Continue medication, review in 4 weeks.</med:doctorNotes>
</med:CompleteAppointmentRequest>

<!-- SetDoctorAvailability (doctor; doctorId defaults to the caller) -->
<med:SetDoctorAvailabilityRequest>
  <med:workingDays>
    <med:day>MON</med:day>
    <med:day>WED</med:day>
    <med:day>FRI</med:day>
  </med:workingDays>
  <med:startTime>08:30</med:startTime>
  <med:endTime>14:00</med:endTime>
  <med:appointmentDuration>20</med:appointmentDuration>
  <med:breaks>
    <med:break>
      <med:startTime>11:00</med:startTime>
      <med:endTime>11:20</med:endTime>
      <med:label>Tea break</med:label>
    </med:break>
  </med:breaks>
</med:SetDoctorAvailabilityRequest>

<!-- BlockDoctorDate (doctor) -->
<med:BlockDoctorDateRequest>
  <med:date>2026-12-25</med:date>
  <med:reason>Christmas holiday</med:reason>
</med:BlockDoctorDateRequest>

<!-- AddDoctor (admin) - the response contains doctor + passwordSetupLink -->
<med:AddDoctorRequest>
  <med:fullName>Dr. Priyanka Senanayake</med:fullName>
  <med:email>priyanka.senanayake@medibook.example.com</med:email>
  <med:phone>+94 77 555 1234</med:phone>
  <med:specializationId>SPEC004</med:specializationId>
  <med:qualifications>MBBS, MD (Paediatrics)</med:qualifications>
  <med:experience>8</med:experience>
  <med:consultationFee>3500</med:consultationFee>
</med:AddDoctorRequest>

<!-- ManageSpecializations (admin) -->
<med:ManageSpecializationsRequest>
  <med:action>ADD</med:action>
  <med:name>Psychiatry</med:name>
  <med:description>Mental health assessment and treatment.</med:description>
  <med:icon>brain</med:icon>
</med:ManageSpecializationsRequest>

<!-- GetAppointmentAnalytics (admin) -->
<med:GetAppointmentAnalyticsRequest>
  <med:dateFrom>2026-01-01</med:dateFrom>
  <med:dateTo>2026-12-31</med:dateTo>
</med:GetAppointmentAnalyticsRequest>
```

See [testing-guide.md](testing-guide.md) for running these requests from SoapUI or Postman.
