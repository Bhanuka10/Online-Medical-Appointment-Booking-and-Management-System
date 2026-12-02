# System Architecture

MediBook is a three-tier web application. The browser runs a React single-page app. Every business operation goes to a Node.js server as a SOAP 1.1 request, and only that server talks to Firebase.

## 1. High-level view

```mermaid
flowchart LR
    subgraph Browser
        UI[React + Vite SPA<br/>Tailwind CSS]
        FBAuthSDK[Firebase Auth<br/>Web SDK]
    end

    subgraph Backend["Node.js backend (Express)"]
        MW[Transport middleware<br/>helmet · CORS · rate limit<br/>XML checks · token check]
        SOAP[node-soap server<br/>WSDL-driven]
        BIZ[Business layer<br/>validation · rules · booking]
        REPO[Repositories]
    end

    subgraph Firebase
        AUTH[(Firebase<br/>Authentication)]
        FS[(Cloud<br/>Firestore)]
    end

    UI -- "SOAP/XML over HTTP POST<br/>Authorization: Bearer &lt;ID token&gt;" --> MW
    MW --> SOAP --> BIZ --> REPO
    REPO -- "Admin SDK" --> FS
    MW -- "verifyIdToken (Admin SDK)" --> AUTH
    FBAuthSDK -- "sign-in / sign-up / password reset" --> AUTH
    UI --- FBAuthSDK
```

| Tier | Technology | Responsibility |
|------|------------|----------------|
| Presentation | React 19, Vite, Tailwind CSS 4, React Router 7, react-hook-form + zod, Recharts, Framer Motion | Public website, the patient, doctor and admin dashboards, client-side validation |
| Service | Node.js 20+, Express 5, node-soap, zod, Firebase Admin SDK | SOAP endpoint, WSDL, authentication, authorization, business rules, faults |
| Data | Firebase Authentication, Cloud Firestore | Credentials, persistent data |

### Rules the design enforces

1. **Business operations use SOAP only.** Doctors, patients, appointments, availability, administration, statistics and notifications are all SOAP operations. The only other HTTP routes are `GET /` (a text banner) and `GET /health` (an uptime probe for hosting platforms). Neither carries business data.
2. **The browser never touches Firestore.** `firestore.rules` denies every client read and write. The backend uses the Admin SDK, which bypasses those rules. Even with the public Firebase web config, a user cannot read or change data without going through the SOAP business rules.
3. **Firebase Auth handles credentials only.** The browser uses the Firebase Web SDK to sign in, register and reset passwords. Roles and profiles are kept in Firestore and returned by the SOAP operation `ValidateUser`. Passwords never travel inside SOAP messages.
4. **Admin credentials stay on the server.** The service account is read from `FIREBASE_SERVICE_ACCOUNT_PATH` or `FIREBASE_SERVICE_ACCOUNT_JSON` on the backend. Those files are listed in `.gitignore`.

## 2. SOAP communication flow

```mermaid
sequenceDiagram
    autonumber
    actor P as Patient
    participant R as React app
    participant C as soapClient.js
    participant A as Firebase Auth
    participant S as SOAP server
    participant F as Firestore

    P->>R: Choose doctor, date and slot, click "Confirm booking"
    R->>A: getIdToken()
    A-->>R: ID token (JWT)
    R->>C: appointmentApi.book({...})
    C->>C: Build envelope from WSDL schema<br/>&lt;med:BookAppointmentRequest&gt;
    C->>S: POST /soap/medicalAppointmentService<br/>SOAPAction + Authorization: Bearer
    S->>S: Rate limit, XML/Content-Type checks
    S->>A: verifyIdToken(token)
    S->>F: Load users/{uid}: role, accountStatus
    S->>S: Role check (BookAppointment → patient)<br/>zod validation of the request
    S->>F: runTransaction: read locks, availability,<br/>same-day appointments → write appointment
    F-->>S: commit OK (or retry → SLOT_UNAVAILABLE)
    S->>F: notification + activity log
    S-->>C: 200 &lt;BookAppointmentResponse&gt;<br/>or 500 &lt;soapenv:Fault&gt;
    C-->>R: JS object or SoapFault (code, message, fieldErrors)
    R-->>P: Success screen or inline error
```

### Request pipeline (backend)

`backend/src/soap/index.js` mounts this chain on `/soap/medicalAppointmentService`:

| Step | Module | Behaviour |
|------|--------|-----------|
| 1 | `middleware/rateLimit.js` | General limiter per IP (`RATE_LIMIT_MAX` per `RATE_LIMIT_WINDOW_MS`). Returns `429 RATE_LIMITED` as a SOAP Fault. |
| 2 | `middleware/transport.js` | `GET ?wsdl` serves the WSDL. POST must be `text/xml` with a well-formed SOAP 1.1 envelope and a known operation. Size, media type, version and SOAPAction problems give 400/405/413/415 faults. |
| 3 | `middleware/rateLimit.js` | Stricter limiter for write operations (`RATE_LIMIT_WRITE_MAX`). |
| 4 | `middleware/authenticate.js` | Public operations pass through. Every other operation needs a Firebase ID token in `Authorization: Bearer` (missing or invalid → `401 UNAUTHENTICATED`). The user profile is loaded, and an inactive account gets `403 ACCOUNT_DISABLED`. |
| 5 | node-soap + `operation.js` | Decodes the XML into JS with `definitions/codec.js`, checks the role against `access` in the contract, runs the service method, and encodes the response. Any thrown error becomes a SOAP Fault (`faults.js`). |

## 3. Single source of truth: the contract

`backend/src/soap/definitions/contract.js` declares the namespace, the XSD simple and complex types, the list types and all **47 operations**. Each operation has its access rule, input and output.

```mermaid
flowchart TD
    C[contract.js] -->|npm run wsdl| W[wsdl/medicalAppointmentService.wsdl]
    C --> CO[codec.js<br/>XML ⇄ JS]
    C --> OP[operation.js<br/>role checks]
    W -->|"GET ?wsdl"| CL[SoapUI · Postman · React soapClient]
```

The WSDL, the request decoder and the response encoder all come from the same definitions, so the published contract always matches what the server runs. The `soapContract.test.js` unit test enforces this.

The WSDL uses **document/literal** style. Every operation has a `<Name>Request` and `<Name>Response` element and declares `ServiceFault` as a fault message.

### Logical services

The WSDL has one port type. The operations fall into seven logical services:

| Service | Operations |
|---------|-----------|
| AuthenticationService | ValidateUser, RegisterPatient, GetUserProfile, UpdateUserProfile |
| DoctorService | GetAllDoctors, GetDoctorById, SearchDoctors, GetDoctorsBySpecialization, GetDoctorAvailability, AddDoctor, UpdateDoctor, DeactivateDoctor |
| PatientService | GetPatientById, UpdatePatient, GetPatientAppointments, GetPatientAppointmentHistory |
| AppointmentService | BookAppointment, GetAppointmentById, GetAllAppointments, GetAppointmentsByPatient, GetAppointmentsByDoctor, UpdateAppointment, CancelAppointment, ConfirmAppointment, RejectAppointment, CompleteAppointment, MarkAppointmentNoShow |
| AvailabilityService | GetAvailableSlots, SetDoctorAvailability, UpdateDoctorAvailability, BlockDoctorDate, RemoveBlockedDate |
| AdminService | GetDashboardStatistics, GetAllPatients, AdminGetAllDoctors, ManageSpecializations, GetSystemActivityLogs, GetAppointmentAnalytics, GetPlatformSettings, UpdatePlatformSettings |
| SupportService | GetSpecializations, GetPublicStatistics, GetNotifications, MarkNotificationRead, GetDoctorPatients, GetDoctorStatistics, SubmitContactMessage |

## 4. Backend layers

```
backend/
├── src/
│   ├── server.js / app.js       Express bootstrap, helmet, CORS, /health
│   ├── config/                  env.js (validated config), firebase.js (Admin SDK init)
│   ├── soap/
│   │   ├── definitions/         contract.js, wsdlBuilder.js, codec.js
│   │   ├── middleware/          transport.js, authenticate.js, rateLimit.js
│   │   ├── services/            one file per logical service (thin adapters)
│   │   ├── operation.js         role check + error → fault wrapper
│   │   └── faults.js            SOAP 1.1 Fault construction
│   ├── business/                validation.js (zod), access.js, accounts.js,
│   │                            booking.js, slots.js, appointmentRules.js,
│   │                            appointmentActions.js, presenters.js, events.js
│   ├── repositories/            the only modules that touch Firestore
│   └── utils/                   dateTime.js (Asia/Colombo), errors.js, logger.js
├── scripts/                     seed.js, create-admin.js, generate-wsdl.js
├── wsdl/                        generated WSDL
└── test/                        unit/ and soap/ (live endpoint) tests
```

- **Service adapters** (`soap/services/*`) map SOAP arguments to business calls. They contain no rules.
- **Business layer** owns every rule:
  - who may do what (`access.js`)
  - input validation with zod (`validation.js`)
  - slot generation (`slots.js`)
  - the appointment state machine (`appointmentRules.js`)
  - transactional booking (`booking.js`)
  - notifications and activity logs (`events.js`)
- **Presenters** (`presenters.js`) whitelist the fields each role may see. Uids, lock data and internal fields are never sent to the client.
- **Repositories** convert Firestore Timestamps into ISO-8601 strings so that the upper layers never deal with Firestore types.

## 5. Frontend structure

```
frontend/src/
├── services/
│   ├── firebase.js       Firebase Web SDK init (emulator or real project)
│   ├── authService.js    sign-in, sign-up, password reset (Firebase Auth only)
│   ├── soapClient.js     loads the WSDL, builds envelopes, parses responses & faults
│   └── api.js            one function per SOAP operation (authApi, doctorApi, …)
├── context/              AuthContext (user + role from ValidateUser), NotificationContext
├── hooks/                useSoapQuery, usePagination, useDebounce, usePlatformSettings, …
├── routes/               AppRoutes, ProtectedRoute (role guard), navigation.js
├── components/           common UI kit, layout, charts, appointments, doctor workflow
└── pages/                public/, auth/, patient/, doctor/, admin/, shared/
```

Pages never build XML themselves. They call functions such as `appointmentApi.book()`. `soapClient.js` turns the call into an envelope that follows the WSDL schema. It parses the response into plain objects and turns any fault into a `SoapFault` error that carries `code`, `message` and `fieldErrors`. When `VITE_ENABLE_SOAP_INSPECTOR=true`, a floating **SOAP** button shows the raw XML of recent requests and responses, which is useful in demonstrations.

### Authentication and role-based routing

```mermaid
flowchart LR
    L[Login form] -->|email + password| FA[Firebase Auth]
    FA -->|ID token| V[SOAP ValidateUser]
    V -->|role = patient| PD["/patient"]
    V -->|role = doctor| DD["/doctor"]
    V -->|role = admin| AD["/admin"]
    V -->|PROFILE_NOT_FOUND| CP[Complete profile form → RegisterPatient]
```

`ProtectedRoute` checks the role returned by the server. The client-side guard only improves the user experience: the backend checks the role again on every operation.

## 6. Security measures

| Threat | Mitigation |
|--------|-----------|
| Leaked admin credentials | Service-account key only on the backend, git-ignored; frontend `.env` holds only public web config |
| Direct database access | Firestore rules deny all client access; all access goes through the Admin SDK |
| Privilege escalation | Role read from Firestore on every request; `access` checked per operation; ownership checks in `access.js`; the server always sets the patient role on registration |
| Double booking | Firestore transaction with per-doctor/day and per-patient/day lock documents (see [database-design.md](database-design.md#4-double-booking-prevention)) |
| Invalid or malicious input | zod schemas for every operation, XSD patterns in the WSDL, 256 KB request body limit (`MAX_SOAP_BODY_BYTES`), XML escaping on output |
| Information leakage | Unknown errors become a generic `INTERNAL_ERROR` fault and the details are logged only on the server; presenters whitelist output fields; no passwords or tokens in any response |
| Brute force / abuse | Per-IP rate limits (general and write), helmet security headers, CORS allow-list |
| Doctor onboarding without passwords over SOAP | `AddDoctor` returns a one-time Firebase password-setup link instead of a password |

## 7. Time handling

The hospital runs in **Asia/Colombo** (UTC+05:30, no daylight saving).

- `appointmentDate` (`YYYY-MM-DD`) and `startTime`/`endTime` (`HH:mm`) are stored as wall-clock values in that zone.
- `startAtUtc` and `endAtUtc` hold the same instant as a Firestore Timestamp.
- "Past", "today" and lead-time rules always use the **server** clock (`utils/dateTime.js`), so a wrong client clock cannot bypass them.

## 8. Deployment topology

```mermaid
flowchart LR
    U[User browser] --> H[Firebase Hosting<br/>frontend/dist]
    U -->|SOAP| B[Node backend<br/>Render / Railway / Cloud Run]
    B --> FA[(Firebase Auth)]
    B --> FS[(Firestore)]
    U --> FA
```

See the root [README](../README.md#deployment) for the deployment steps.
