# MediBook: Medical Appointment Booking and Hospital Management System

MediBook is a full-stack web application for booking doctor appointments and running the hospital's day-to-day appointment work. It was built for module **IS 7108**.

- **Frontend**: React 19 + Vite + Tailwind CSS
- **Backend**: Node.js + Express + **SOAP 1.1 web services** (`node-soap`, WSDL, XML, SOAP Faults)
- **Data**: Firebase Authentication + Cloud Firestore, accessed only by the backend through the Firebase Admin SDK

All business operations (doctors, patients, appointments, availability, administration) go through SOAP. The browser never reads or writes the database directly.

```
React (browser) ──SOAP/XML──▶ Node.js SOAP service ──Admin SDK──▶ Firestore
       │                               │
       └──── Firebase Auth (sign-in) ◀─┘ verifyIdToken
```

## Features

| Role | Features |
|------|----------|
| **Public** | Home page with live statistics, doctor directory with search and specialization filter, doctor profiles with live slot availability, about page, contact form |
| **Patient** | Registration, book appointments (specialization → doctor → date → slot → reason), upcoming appointments with reschedule and cancel, history with filters, notifications, profile and password management |
| **Doctor** | Overview with today's timeline and charts, request inbox (confirm or reject), calendar schedule, upcoming appointments, complete or no-show with notes, weekly availability editor with breaks and live slot preview, blocked dates, patient list, profile |
| **Admin** | Dashboard statistics, doctor management (add with a one-time password-setup link, edit, deactivate, reactivate, edit schedules), patient management, all appointments with filters and every action, specializations CRUD, reports with charts and CSV export, activity logs, platform settings |

The core guarantees are enforced by the server:

- **No double booking.** Each booking runs in a Firestore transaction with per-doctor/day and per-patient/day lock documents.
- **Valid slots only.** A slot must come from the doctor's schedule. Breaks, blocked dates, past times, the minimum lead time and the advance-booking window are all checked.
- **Appointment state machine**: PENDING → CONFIRMED / REJECTED / CANCELLED; CONFIRMED → COMPLETED / NO_SHOW / CANCELLED.
- **Role-based access** is checked on every SOAP operation using the role stored in Firestore.
- **Asia/Colombo timezone** for every date and time rule, based on the server clock.

## Documentation

| Document | Contents |
|----------|----------|
| [docs/architecture.md](docs/architecture.md) | Architecture and SOAP communication diagrams, layers, security |
| [docs/database-design.md](docs/database-design.md) | Firestore collections, ER diagram, state machine, double-booking prevention |
| [docs/soap-api-documentation.md](docs/soap-api-documentation.md) | All 47 SOAP operations, data types, XML request and response examples, faults |
| [docs/testing-guide.md](docs/testing-guide.md) | Automated tests, SoapUI and Postman, test cases, evidence checklist |

## Project structure

```
medical-appointment-system/
├── backend/                 Node.js SOAP service
│   ├── src/
│   │   ├── soap/            contract (single source of truth), WSDL builder, codec,
│   │   │                    transport/auth/rate-limit middleware, service adapters
│   │   ├── business/        validation, access rules, booking, slots, state machine
│   │   ├── repositories/    Firestore access (Admin SDK)
│   │   ├── config/          environment + Firebase Admin initialisation
│   │   └── utils/           Asia/Colombo date/time helpers, errors, logger
│   ├── scripts/             seed.js, create-admin.js, generate-wsdl.js
│   ├── wsdl/                medicalAppointmentService.wsdl (generated)
│   └── test/                unit/ and soap/ (live endpoint) tests
├── frontend/                React + Vite app
│   └── src/
│       ├── services/        soapClient.js (XML), api.js (operations), firebase.js, authService.js
│       ├── context/ hooks/ routes/ components/ pages/ utils/
├── docs/                    project documentation
├── scripts/                 start-emulators.mjs
├── firebase.json            emulators + hosting config
├── firestore.rules          deny-all client access
└── package.json             convenience scripts for the whole project
```

## Prerequisites

- **Node.js 20 or newer** (with npm)
- **Java 11 or newer** for the Firebase emulators. If `java` is not on the PATH, set `JAVA_HOME`; the emulator script adds it to the PATH for you.
- Optional: the Firebase CLI (`npm i -g firebase-tools`). If it is missing, the emulator script uses `npx firebase-tools`.
- Optional: SoapUI or Postman for testing the SOAP service

## Quick start (local, no Firebase account needed)

The default configuration uses the **Firebase Emulator Suite**, so you can run the whole system offline with demo data.

```bash
cd medical-appointment-system

# 1. install backend and frontend dependencies
npm run setup

# 2. create the environment files from the examples (the defaults use the emulators)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 3. start the Auth + Firestore emulators (keep this terminal open)
npm run emulators

# 4. in a second terminal: load demo data
npm run seed

# 5. start the SOAP backend   → http://localhost:5050
npm run backend

# 6. in another terminal: start the frontend → http://localhost:5173
npm run frontend
```

On Windows PowerShell, use `Copy-Item` instead of `cp`.

| URL | What |
|-----|------|
| http://localhost:5173 | Web application |
| http://localhost:5050/soap/medicalAppointmentService?wsdl | WSDL |
| http://localhost:5050/soap/medicalAppointmentService | SOAP endpoint (POST) |
| http://localhost:5050/health | Health check |
| http://127.0.0.1:4000 | Firebase Emulator UI (browse Firestore and Auth users) |

Emulator data is saved to `.emulator-data/` when you stop the emulators with Ctrl+C, and it is loaded again on the next start. The seed script refuses to run on a non-empty database. To start over, run:

```bash
npm run seed -- --reset
```

### Demo accounts

These are only available on the emulator. The password for every account is `Demo@12345`.

| Role | Email |
|------|-------|
| Admin | `admin@medibook.example.com` |
| Doctor | `anjali.fernando@medibook.example.com` (Cardiology, DOC001); the other nine doctors follow the same `firstname.lastname@medibook.example.com` pattern |
| Patient | `nimal.perera@example.com`, `kumari.silva@example.com`, and 18 more |

When the frontend runs against the emulator, the login page shows buttons that fill in these accounts. All names, emails, phone numbers and addresses are fictitious.

## Environment variables

### `backend/.env`

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `5050` | HTTP port |
| `PUBLIC_BASE_URL` | `http://localhost:5050` | Written into the WSDL `<soap:address>` |
| `CORS_ORIGINS` | `http://localhost:5173,…` | Allowed browser origins (comma-separated) |
| `FRONTEND_URL` | `http://localhost:5173` | Used in doctor password-setup links |
| `APP_TIMEZONE` | `Asia/Colombo` | Timezone for all appointment rules |
| `USE_FIREBASE_EMULATOR` | `true` | `true` = local emulators, `false` = real Firebase project |
| `FIREBASE_PROJECT_ID` | `demo-medibook` | Firebase project ID |
| `FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST` | `127.0.0.1:8080` / `127.0.0.1:9099` | Emulator addresses |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | | Path to the service-account JSON (real project) |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | | Service-account JSON as plain or base64 text (for hosting platforms) |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` / `RATE_LIMIT_WRITE_MAX` | `900000` / `600` / `60` | Per-IP rate limits |
| `TRUST_PROXY` | `0` | Set to `1` behind a reverse proxy (Render, Railway, Cloud Run) |
| `SEED_DEFAULT_PASSWORD` | `Demo@12345` on the emulator | Demo account password; required when seeding a real project |

### `frontend/.env`

Only variables starting with `VITE_` reach the browser. None of these values are secret.

| Variable | Purpose |
|----------|---------|
| `VITE_SOAP_ENDPOINT` | SOAP endpoint URL |
| `VITE_APP_TIMEZONE` | Display timezone (`Asia/Colombo`) |
| `VITE_ENABLE_SOAP_INSPECTOR` | `true` shows the floating **SOAP** button with the raw XML of every call |
| `VITE_USE_FIREBASE_EMULATOR` / `VITE_FIREBASE_AUTH_EMULATOR_URL` | Use the Auth emulator |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Firebase web-app config (real project) |

## Using a real Firebase project

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. **Authentication → Sign-in method**: enable **Email/Password**.
3. **Firestore Database → Create database** (production mode). Then deploy the deny-all rules:
   ```bash
   npx firebase-tools deploy --only firestore:rules --project <project-id>
   ```
4. **Project settings → Service accounts → Generate new private key**. Save the file as `backend/serviceAccountKey.json`. It is git-ignored; **never commit it**.
5. **Project settings → General → Your apps → Web app**: copy the config values.
6. `backend/.env`:
   ```
   USE_FIREBASE_EMULATOR=false
   FIREBASE_PROJECT_ID=<project-id>
   FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json
   ```
   Remove or comment out `FIRESTORE_EMULATOR_HOST` and `FIREBASE_AUTH_EMULATOR_HOST`.
7. `frontend/.env`: set `VITE_USE_FIREBASE_EMULATOR=false` and fill in the four `VITE_FIREBASE_*` values.
8. Create the first administrator. The admin role cannot be obtained any other way.
   ```bash
   cd backend
   npm run create-admin -- --email admin@yourhospital.lk --name "Hospital Admin"
   ```
   The script asks for the password, or reads it from `ADMIN_PASSWORD`.
9. Optional demo data:
   ```bash
   SEED_DEFAULT_PASSWORD='<strong password>' npm run seed -- --allow-remote
   ```

## Scripts

Run these from `medical-appointment-system/`.

| Command | Description |
|---------|-------------|
| `npm run setup` | Install backend and frontend dependencies |
| `npm run emulators` | Start the Firebase Auth and Firestore emulators |
| `npm run seed` | Load demo data (`-- --reset` to replace existing data) |
| `npm run backend` | Start the SOAP backend in watch mode |
| `npm run frontend` | Start the Vite dev server |
| `npm run wsdl` | Regenerate `backend/wsdl/medicalAppointmentService.wsdl` from the contract |
| `npm test` | Backend unit tests (23) |
| `npm run test:soap` | Live SOAP integration tests (28). Needs emulators, seed data and the running backend. |
| `npm run build` | Production build of the frontend into `frontend/dist` |

## Testing the SOAP service

Import `http://localhost:5050/soap/medicalAppointmentService?wsdl` into **SoapUI** (New SOAP Project) or **Postman** (Import → Link). Protected operations need the header `Authorization: Bearer <Firebase ID token>`. A quick way to get a token from the emulator:

```bash
curl -s -X POST "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key" \
  -H "Content-Type: application/json" \
  -d '{"email":"nimal.perera@example.com","password":"Demo@12345","returnSecureToken":true}'
```

[docs/testing-guide.md](docs/testing-guide.md) has step-by-step instructions and 31 manual test cases.

## Deployment

The frontend is a static site, and the backend is a standard Node.js server.

**Backend** (Render, Railway, Google Cloud Run or any Node host):

1. Root directory `backend`, build command `npm ci`, start command `npm start`.
2. Environment:
   - `NODE_ENV=production`
   - `USE_FIREBASE_EMULATOR=false`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_SERVICE_ACCOUNT_JSON` (paste the key JSON or its base64 encoding as a secret)
   - `PUBLIC_BASE_URL=https://<backend-host>`
   - `CORS_ORIGINS=https://<frontend-host>`
   - `FRONTEND_URL=https://<frontend-host>`
   - `TRUST_PROXY=1`
3. Check `https://<backend-host>/soap/medicalAppointmentService?wsdl`.

**Frontend** (Firebase Hosting; `firebase.json` is already configured):

```bash
# frontend/.env.production
#   VITE_SOAP_ENDPOINT=https://<backend-host>/soap/medicalAppointmentService
#   VITE_USE_FIREBASE_EMULATOR=false
#   VITE_FIREBASE_*=<web app config>
#   VITE_ENABLE_SOAP_INSPECTOR=false
npm run build
npx firebase-tools deploy --only hosting --project <project-id>
```

Add the hosting domain under **Authentication → Settings → Authorized domains**. Netlify or Vercel work as well: publish `frontend/dist` and add a rewrite from every path to `/index.html`.

## Security notes

- The Firebase Admin service account lives **only** on the backend, and `.gitignore` excludes `serviceAccountKey.json`, `*serviceAccount*.json`, `*-firebase-adminsdk-*.json` and every `.env` file.
- `firestore.rules` denies all client reads and writes. Data is reachable only through the SOAP service.
- SOAP responses never contain passwords, ID tokens or credentials. New doctors receive a one-time password-setup link.
- Roles are assigned only by the server. Patients self-register as `patient`, doctors are created by an admin, and admins only through `create-admin`.
- Helmet security headers, a CORS allow-list, per-IP rate limiting, a request size limit, zod validation of every operation, and generic `INTERNAL_ERROR` faults so internal details never leak.

## Tech stack

React 19 · Vite · Tailwind CSS 4 · React Router 7 · react-hook-form · zod · Recharts · Framer Motion · lucide-react · sonner · Node.js 20 · Express 5 · node-soap · Firebase Admin SDK · Firebase Authentication · Cloud Firestore · Node test runner
