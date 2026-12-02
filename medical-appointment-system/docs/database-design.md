# Database Design

The system uses **Cloud Firestore**, a document database, and **Firebase Authentication**.

- Firebase Authentication stores only credentials (email and password hash). Each account is identified by its `uid`.
- Every other piece of data lives in Firestore and is read and written only by the backend, through the Firebase Admin SDK.
- `firestore.rules` denies all direct client access (`allow read, write: if false`).

## 1. Entity-relationship overview

```mermaid
erDiagram
    USERS ||--o| PATIENTS : "role = patient (patientId)"
    USERS ||--o| DOCTORS : "role = doctor (doctorId)"
    SPECIALIZATIONS ||--o{ DOCTORS : "specializationId"
    DOCTORS ||--|| DOCTOR_AVAILABILITY : "doctorId"
    DOCTORS ||--o{ APPOINTMENTS : "doctorId"
    PATIENTS ||--o{ APPOINTMENTS : "patientId"
    USERS ||--o{ NOTIFICATIONS : "userId = uid"
    USERS ||--o{ ACTIVITY_LOGS : "userId = uid"

    USERS {
        string uid PK
        string fullName
        string email
        string role "patient | doctor | admin"
        string accountStatus "ACTIVE | INACTIVE"
        string patientId FK
        string doctorId FK
    }
    PATIENTS {
        string patientId PK "PAT001"
        string uid FK
        string fullName
        string dateOfBirth
        string gender
    }
    DOCTORS {
        string doctorId PK "DOC001"
        string uid FK
        string specializationId FK
        number consultationFee
        string accountStatus
    }
    SPECIALIZATIONS {
        string specializationId PK "SPEC001"
        string name
    }
    DOCTOR_AVAILABILITY {
        string availabilityId PK "AVL-DOC001"
        string doctorId FK
        array workingDays
        array breaks
        array blockedDates
    }
    APPOINTMENTS {
        string appointmentId PK "APT0001"
        string patientId FK
        string doctorId FK
        string appointmentDate
        string startTime
        string status
    }
    NOTIFICATIONS {
        string notificationId PK
        string userId FK
        boolean isRead
    }
    ACTIVITY_LOGS {
        string logId PK
        string userId FK
        string action
        timestamp timestamp
    }
```

Firestore has no joins. The SOAP responses supply display fields such as `doctorName`, `patientName` and `specializationName`. The business layer resolves these from the referenced documents when it builds a response, so the names are always current and never stale copies.

## 2. Collections

Document IDs are human-readable sequential codes, except for notifications, logs and contact messages, which use Firestore auto-IDs. The codes are issued by the `counters` collection inside a transaction, so two requests can never receive the same ID.

All timestamps are Firestore `Timestamp` values. The repositories convert them to ISO-8601 UTC strings before they leave the data layer.

### 2.1 `users/{uid}`

There is one document per Firebase Authentication account. It is the **source of truth for the role**.

| Field | Type | Notes |
|-------|------|-------|
| uid | string | Same as the Firebase Auth uid and the document ID |
| fullName | string | |
| email | string | |
| phone | string | |
| role | string | `patient`, `doctor` or `admin`. Set only by the server and also mirrored into a custom claim. |
| profileImage | string | URL, may be empty |
| accountStatus | string | `ACTIVE` or `INACTIVE`. An inactive user gets `ACCOUNT_DISABLED`. |
| patientId | string | Present when role = patient |
| doctorId | string | Present when role = doctor |
| createdAt, updatedAt | timestamp | |

### 2.2 `patients/{patientId}`

| Field | Type | Notes |
|-------|------|-------|
| patientId | string | `PAT001`, `PAT002`, … |
| uid | string | Link to `users` (never returned to other users) |
| fullName, email, phone | string | |
| dateOfBirth | string | `YYYY-MM-DD` |
| gender | string | `MALE`, `FEMALE` or `OTHER` |
| address | string | |
| accountStatus | string | `ACTIVE` or `INACTIVE` |
| createdAt, updatedAt | timestamp | |

`totalAppointments` and `lastAppointmentDate` in the SOAP `Patient` type are computed when the response is built. They are not stored.

### 2.3 `doctors/{doctorId}`

| Field | Type | Notes |
|-------|------|-------|
| doctorId | string | `DOC001`, … |
| uid | string | Link to `users` |
| fullName, email, phone | string | Email and phone are shown only to admins, the doctor themself, and patients through appointments |
| specializationId | string | FK → `specializations` |
| qualifications | string | e.g. "MBBS, MD (Cardiology)" |
| experience | number | Years |
| biography | string | |
| consultationFee | number | LKR |
| profileImage | string | |
| workingDays | array&lt;string&gt; | Summary copied from the availability document, used for listings |
| workingHours | map {startTime, endTime} | Summary copy |
| appointmentDuration | number | Minutes, summary copy |
| accountStatus | string | Inactive doctors are hidden from the public directory |
| createdAt, updatedAt | timestamp | |

### 2.4 `specializations/{specializationId}`

| Field | Type | Notes |
|-------|------|-------|
| specializationId | string | `SPEC001`, … |
| name | string | Unique, compared without regard to case (`DUPLICATE_NAME` fault) |
| description | string | |
| icon | string | lucide icon name such as `heart-pulse` |
| createdAt, updatedAt | timestamp | |

`doctorCount` is computed when the response is built. A specialization still used by a doctor cannot be deleted (`SPECIALIZATION_IN_USE`).

### 2.5 `doctorAvailability/{doctorId}`

| Field | Type | Notes |
|-------|------|-------|
| availabilityId | string | `AVL-DOC001` |
| doctorId | string | |
| workingDays | array&lt;string&gt; | `MON` … `SUN` |
| startTime, endTime | string | `HH:mm`, Asia/Colombo |
| appointmentDuration | number | Slot length in minutes (5–240, a multiple of 5; the UI offers 10–90) |
| breaks | array&lt;{startTime, endTime, label}&gt; | e.g. lunch break 12:30–13:30 |
| blockedDates | array&lt;{date, reason}&gt; | Days off or leave |
| updatedAt | timestamp | |

New doctors get a default schedule: Monday–Friday, 09:00–17:00, 30-minute slots, lunch break 12:30–13:30.

**Slots are not stored.** `GetAvailableSlots` generates them on demand in `business/slots.js`:

1. Split `startTime`–`endTime` into `appointmentDuration` steps.
2. Drop any slot that overlaps a break.
3. Mark a slot `PAST` if it starts before the server's current time plus the minimum lead time.
4. Mark a slot `BOOKED` if an appointment in a slot-holding status (`PENDING`, `CONFIRMED`, `COMPLETED`, `NO_SHOW`) overlaps it.

Cancelled and rejected appointments release their slot. This design means a schedule change applies immediately and no orphaned slot documents are left behind.

### 2.6 `appointments/{appointmentId}`

| Field | Type | Notes |
|-------|------|-------|
| appointmentId | string | `APT0001`, … |
| patientId, patientUid | string | |
| doctorId, doctorUid | string | uids are used only for ownership checks and never returned |
| appointmentDate | string | `YYYY-MM-DD`, Asia/Colombo |
| startTime, endTime | string | `HH:mm`, Asia/Colombo |
| startAtUtc, endAtUtc | timestamp | Same instant in UTC, used for "past" and "started" checks |
| reason | string | 3–500 characters |
| status | string | See the state machine below |
| statusReason | string | Rejection or cancellation reason |
| cancelledBy | string | `patient`, `doctor` or `admin` |
| doctorNotes | string | Recorded by the doctor |
| createdAt, updatedAt | timestamp | |

#### Appointment state machine

```mermaid
stateDiagram-v2
    [*] --> PENDING: BookAppointment (patient)
    PENDING --> CONFIRMED: ConfirmAppointment<br/>(doctor/admin, before slot end)
    PENDING --> REJECTED: RejectAppointment<br/>(doctor/admin, reason required)
    PENDING --> CANCELLED: CancelAppointment
    CONFIRMED --> CANCELLED: CancelAppointment<br/>(patient only before start)
    CONFIRMED --> COMPLETED: CompleteAppointment<br/>(after start time)
    CONFIRMED --> NO_SHOW: MarkAppointmentNoShow<br/>(after start time)
    CONFIRMED --> PENDING: UpdateAppointment reschedule<br/>(patient/admin)
    PENDING --> PENDING: UpdateAppointment reschedule
    REJECTED --> [*]
    CANCELLED --> [*]
    COMPLETED --> [*]
    NO_SHOW --> [*]
```

An invalid transition returns the `INVALID_STATE` fault. `business/appointmentRules.js` encodes these rules, and the frontend shows only the actions the rules allow.

### 2.7 `notifications/{autoId}`

| Field | Type | Notes |
|-------|------|-------|
| notificationId | string | Same as the document ID |
| userId | string | Recipient uid |
| title, message | string | |
| type | string | `APPOINTMENT_BOOKED`, `APPOINTMENT_REQUEST`, `APPOINTMENT_CONFIRMED`, `APPOINTMENT_REJECTED`, `APPOINTMENT_CANCELLED`, `APPOINTMENT_COMPLETED`, `APPOINTMENT_NO_SHOW`, `APPOINTMENT_RESCHEDULED`, `SYSTEM` |
| isRead | boolean | |
| createdAt | timestamp | |

### 2.8 `activityLogs/{autoId}`

This is an audit trail: `PATIENT_REGISTERED`, `USER_LOGIN`, `DOCTOR_CREATED`, `APPOINTMENT_BOOKED`, `APPOINTMENT_CONFIRMED`, `SETTINGS_UPDATED`, `DATE_UNBLOCKED` and so on.

| Field | Type |
|-------|------|
| logId | string |
| userId, userName, userRole | string (the actor; `system` for automatic actions) |
| action | string |
| description | string |
| timestamp | timestamp |

### 2.9 `settings/platform`

This is a single document. Defaults apply until an admin saves it.

| Field | Default |
|-------|---------|
| hospitalName | MediBook Health |
| tagline | Your Health, Your Time, Your Care. |
| contactEmail / contactPhone / address / openingHours | dummy contact data |
| timezone | Asia/Colombo (read-only, from `APP_TIMEZONE`) |
| maxAdvanceBookingDays | 60 |
| minLeadTimeMinutes | 30 |
| allowPatientRegistration | true |

### 2.10 Supporting collections

| Collection | Purpose |
|------------|---------|
| `contactMessages/{autoId}` | Public contact-form submissions (`messageId`, `fullName`, `email`, `subject`, `message`, `createdAt`). The ID is returned as the reference. |
| `counters/{doctors\|patients\|appointments\|specializations}` | `{ value, updatedAt }`, the last issued number of each sequence |
| `bookingLocks/{key}` | `{ updatedAt }`. Keys are `doctor_<doctorId>_<date>` and `patient_<patientId>_<date>`. See below. |

## 3. Queries and indexes

Each query uses one or two equality filters, such as `doctorId`, `patientId`, `(doctorId, appointmentDate)` or `userId`. The repositories sort in memory, so Firestore's automatic single-field indexes cover everything and `firestore.indexes.json` stays empty. The one ordered query, `activityLogs` by `timestamp desc` with a limit, also uses an automatic index.

## 4. Double-booking prevention

Firestore has no unique constraints, so `business/booking.js` makes booking and rescheduling atomic with a **transaction plus lock documents**:

```mermaid
sequenceDiagram
    participant A as Request A (Patient 1)
    participant B as Request B (Patient 2)
    participant F as Firestore
    A->>F: tx read bookingLocks/doctor_DOC001_2026-12-07
    B->>F: tx read bookingLocks/doctor_DOC001_2026-12-07
    A->>F: read availability + appointments of that day
    B->>F: read availability + appointments of that day
    A->>F: write APT0031 + touch lock → COMMIT ✔
    B->>F: write APT0032 + touch lock → conflict, lock changed
    F-->>B: transaction retried automatically
    B->>F: re-read: slot 09:00 now BOOKED
    B-->>B: SLOT_UNAVAILABLE fault
```

1. The transaction reads the lock document for `(doctor, date)` and the one for `(patient, date)`.
2. It reads the doctor's availability and all appointments of the doctor and of the patient on that date.
3. It re-checks every rule against that consistent snapshot:
   - the date is not in the past and respects the lead time and the advance window
   - it is a working day and the date is not blocked
   - the slot is generated by the schedule (`INVALID_SLOT` otherwise)
   - the slot is not taken (`SLOT_UNAVAILABLE`)
   - the patient has no overlapping appointment (`PATIENT_DOUBLE_BOOKING`)
4. It writes the appointment and touches both lock documents.

Every competing booking for the same doctor and day writes the same lock document. Firestore's optimistic concurrency therefore aborts and retries the losing transaction, which then sees the winner's appointment. The patient lock stops one patient from booking two overlapping slots with different doctors at the same time.

The live SOAP test suite checks this by booking the same slot twice (`SLOT_UNAVAILABLE` on the second attempt).

## 5. Demo data (`npm run seed`)

`backend/scripts/seed.js` creates the following data, using only dummy data. It refuses to run on a non-empty database unless it is given `--reset` (`npm run seed -- --reset`). It also refuses to touch a real Firebase project unless it is given `--allow-remote`.

| Data | Count |
|------|-------|
| Admin account | 1 (`admin@medibook.example.com`) |
| Specializations | 8 (Cardiology, Dermatology, Neurology, Pediatrics, Orthopedics, General Medicine, ENT, Ophthalmology) |
| Doctors (with availability) | 10 (`DOC001` Dr. Anjali Fernando, Cardiology, …) |
| Patients | 20 (e.g. `nimal.perera@example.com`, `kumari.silva@example.com`) |
| Appointments | 30 across all statuses, both past and upcoming, relative to the day the seed runs |
| Notifications & activity logs | Matching the appointments |

On the emulator every demo account uses the password `Demo@12345`. Seeding a real Firebase project requires `SEED_DEFAULT_PASSWORD` to be set.
