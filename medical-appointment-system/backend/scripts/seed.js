/**
 * Development seed script.
 *
 *   npm run seed                 seed an empty database
 *   npm run seed -- --reset      delete the demo data first, then seed again
 *
 * Creates: 1 administrator, 8 specializations, 10 doctors (with schedules),
 * 20 patients, 30 appointments, sample notifications and activity logs.
 *
 * Safety:
 *   - Runs against the local emulators by default. To seed a real Firebase
 *     project you must pass --allow-remote explicitly.
 *   - Refuses to run when NODE_ENV=production.
 *   - Demo accounts get the password from SEED_DEFAULT_PASSWORD. Against a
 *     real project that variable is mandatory - there is no built-in default.
 *   - Roles are written by this trusted server-side script through the Admin
 *     SDK; nothing here is reachable from the frontend.
 */
import { auth, db, Timestamp } from '../src/config/firebase.js';
import { env } from '../src/config/env.js';
import { formatId } from '../src/repositories/counterRepository.js';
import { generateSlots } from '../src/business/slots.js';
import { addDays, dayCodeOf, formatDateLong, formatTime12, today, zonedToUtc } from '../src/utils/dateTime.js';
import { ADMIN, APPOINTMENT_PLAN, DOCTORS, PATIENTS, SPECIALIZATIONS, VISIT_REASONS } from './seed-data.js';

const args = new Set(process.argv.slice(2));
const COLLECTIONS = [
  'users', 'doctors', 'patients', 'specializations', 'appointments', 'doctorAvailability',
  'notifications', 'activityLogs', 'counters', 'bookingLocks', 'settings', 'contactMessages',
];
const EMULATOR_DEFAULT_PASSWORD = 'Demo@12345';

function fail(message) {
  console.error(`\nSeed aborted: ${message}\n`);
  process.exit(1);
}

function resolvePassword() {
  const fromEnv = process.env.SEED_DEFAULT_PASSWORD;
  if (fromEnv) {
    if (fromEnv.length < 8) fail('SEED_DEFAULT_PASSWORD must be at least 8 characters long.');
    return fromEnv;
  }
  if (env.useEmulator) return EMULATOR_DEFAULT_PASSWORD;
  return fail('Set SEED_DEFAULT_PASSWORD in backend/.env before seeding a real Firebase project.');
}

async function deleteCollection(name) {
  const collection = db.collection(name);
  for (;;) {
    const snapshot = await collection.limit(400).get();
    if (snapshot.empty) return;
    const batch = db.batch();
    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
}

async function reset() {
  console.log('Removing existing demo data...');
  const emails = [ADMIN.email, ...DOCTORS.map((d) => d.email), ...PATIENTS.map((p) => p.email)];
  for (const email of emails) {
    try {
      const user = await auth.getUserByEmail(email);
      await auth.deleteUser(user.uid);
    } catch (error) {
      if (error.code !== 'auth/user-not-found') throw error;
    }
  }
  for (const name of COLLECTIONS) await deleteCollection(name);
}

/** Creates the sign-in account, or resets it when it already exists. */
async function ensureAuthUser({ email, fullName }, password, role) {
  let user;
  try {
    user = await auth.createUser({ email, password, displayName: fullName, emailVerified: true });
  } catch (error) {
    if (error.code !== 'auth/email-already-exists') throw error;
    const existing = await auth.getUserByEmail(email);
    user = await auth.updateUser(existing.uid, { password, displayName: fullName, disabled: false });
  }
  await auth.setCustomUserClaims(user.uid, { role });
  return user.uid;
}

/** Small deterministic pseudo-random generator so every seed run produces the same data. */
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const daysAgo = (days, hour = 9) => Timestamp.fromDate(new Date(Date.now() - days * 86400000 + hour * 60000));

async function commitInBatches(writes) {
  for (let index = 0; index < writes.length; index += 400) {
    const batch = db.batch();
    writes.slice(index, index + 400).forEach(([ref, data]) => batch.set(ref, data));
    await batch.commit();
  }
}

async function main() {
  if (env.isProduction) fail('The seed script does not run with NODE_ENV=production.');
  if (!env.useEmulator && !args.has('--allow-remote')) {
    fail(
      'This would write to a real Firebase project. Use the emulators (USE_FIREBASE_EMULATOR=true), ' +
        'or pass --allow-remote if you really want to seed the configured project.',
    );
  }
  const password = resolvePassword();

  if (args.has('--reset')) await reset();
  const existing = await db.collection('doctors').limit(1).get();
  if (!existing.empty) fail('The database already contains data. Run "npm run seed -- --reset" to replace it.');

  const writes = [];
  const nowTs = Timestamp.now();
  const todayDate = today();
  const random = createRandom(7108);

  // ---------------- Administrator ----------------
  console.log('Creating accounts...');
  const adminUid = await ensureAuthUser(ADMIN, password, 'admin');
  writes.push([
    db.collection('users').doc(adminUid),
    { uid: adminUid, ...ADMIN, role: 'admin', profileImage: '', accountStatus: 'ACTIVE', createdAt: daysAgo(200), updatedAt: nowTs },
  ]);

  // ---------------- Specializations ----------------
  const specializationIds = new Map();
  SPECIALIZATIONS.forEach((item, index) => {
    const specializationId = formatId('specializations', index + 1);
    specializationIds.set(item.name, specializationId);
    writes.push([db.collection('specializations').doc(specializationId), { specializationId, ...item, createdAt: daysAgo(200) }]);
  });

  // ---------------- Doctors + availability ----------------
  const doctors = [];
  for (const [index, source] of DOCTORS.entries()) {
    const { schedule, specialization, ...profile } = source;
    const doctorId = formatId('doctors', index + 1);
    const uid = await ensureAuthUser(profile, password, 'doctor');
    const createdAt = daysAgo(190 - index * 3);
    const doctor = {
      doctorId, uid, ...profile,
      specializationId: specializationIds.get(specialization),
      profileImage: '',
      workingDays: schedule.workingDays,
      workingHours: { startTime: schedule.startTime, endTime: schedule.endTime },
      appointmentDuration: schedule.appointmentDuration,
      accountStatus: 'ACTIVE', createdAt, updatedAt: nowTs,
    };
    doctors.push({ ...doctor, schedule });
    writes.push([db.collection('doctors').doc(doctorId), doctor]);
    writes.push([
      db.collection('users').doc(uid),
      { uid, fullName: profile.fullName, email: profile.email, phone: profile.phone, role: 'doctor', profileImage: '', accountStatus: 'ACTIVE', doctorId, createdAt, updatedAt: nowTs },
    ]);
    writes.push([
      db.collection('doctorAvailability').doc(doctorId),
      { availabilityId: `AVL-${doctorId}`, doctorId, ...schedule, blockedDates: [], updatedAt: nowTs },
    ]);
  }

  // ---------------- Patients ----------------
  const patients = [];
  for (const [index, profile] of PATIENTS.entries()) {
    const patientId = formatId('patients', index + 1);
    const uid = await ensureAuthUser(profile, password, 'patient');
    // Registrations spread over the last months; a few in the last days for "recent registrations".
    const createdAt = daysAgo(index < 15 ? 170 - index * 10 : 20 - index);
    const patient = { patientId, uid, ...profile, accountStatus: 'ACTIVE', createdAt, updatedAt: nowTs };
    patients.push(patient);
    writes.push([db.collection('patients').doc(patientId), patient]);
    writes.push([
      db.collection('users').doc(uid),
      { uid, fullName: profile.fullName, email: profile.email, phone: profile.phone, role: 'patient', profileImage: '', accountStatus: 'ACTIVE', patientId, createdAt, updatedAt: nowTs },
    ]);
  }

  // ---------------- Appointments ----------------
  const takenByDoctor = new Set();
  const takenByPatient = new Set();
  const appointments = [];

  APPOINTMENT_PLAN.forEach((plan, index) => {
    const doctor = doctors[plan.doctor ?? (index * 3 + 1) % doctors.length];
    const patient = patients[plan.patient ?? (index * 7 + 3) % patients.length];
    const step = plan.offset < 0 ? -1 : 1;

    // Move to the doctor's nearest working day, then pick a free slot of that day.
    let date = addDays(todayDate, plan.offset);
    let slot;
    for (let attempt = 0; attempt < 30 && !slot; attempt += 1) {
      if (doctor.schedule.workingDays.includes(dayCodeOf(date))) {
        const slots = generateSlots(doctor.schedule);
        const start = Math.floor(random() * slots.length);
        for (let i = 0; i < slots.length && !slot; i += 1) {
          const candidate = slots[(start + i) % slots.length];
          const doctorKey = `${doctor.doctorId}|${date}|${candidate.startTime}`;
          const patientKey = `${patient.patientId}|${date}`;
          if (!takenByDoctor.has(doctorKey) && !takenByPatient.has(patientKey)) {
            slot = candidate;
            takenByDoctor.add(doctorKey);
            takenByPatient.add(patientKey);
          }
        }
      }
      if (!slot) date = addDays(date, step);
    }
    if (!slot) fail(`Could not place demo appointment #${index + 1}.`);

    const appointmentId = formatId('appointments', index + 1);
    const startAt = zonedToUtc(date, slot.startTime);
    // Booked a few days before the visit (past) or within the last days (upcoming).
    const bookedAt = plan.offset < 0
      ? new Date(startAt.getTime() - (2 + Math.floor(random() * 6)) * 86400000)
      : new Date(Date.now() - Math.floor(random() * 4 * 86400000) - 3600000);
    const closedAt = plan.offset < 0 && plan.status !== 'CONFIRMED' ? new Date(startAt.getTime() + 3600000) : new Date();

    const appointment = {
      appointmentId,
      patientId: patient.patientId, patientUid: patient.uid,
      doctorId: doctor.doctorId, doctorUid: doctor.uid,
      appointmentDate: date, startTime: slot.startTime, endTime: slot.endTime,
      startAtUtc: Timestamp.fromDate(startAt),
      endAtUtc: Timestamp.fromDate(zonedToUtc(date, slot.endTime)),
      reason: VISIT_REASONS[index % VISIT_REASONS.length],
      status: plan.status,
      createdAt: Timestamp.fromDate(bookedAt),
      updatedAt: Timestamp.fromDate(plan.status === 'PENDING' ? bookedAt : closedAt),
    };
    if (plan.statusReason) appointment.statusReason = plan.statusReason;
    if (plan.status === 'CANCELLED') appointment.cancelledBy = 'patient';
    if (plan.status === 'COMPLETED') appointment.doctorNotes = 'Consultation completed. Advised follow-up if symptoms persist.';

    appointments.push({ ...appointment, doctor, patient });
    writes.push([db.collection('appointments').doc(appointmentId), appointment]);
  });

  // ---------------- Notifications ----------------
  const addNotification = (userId, title, message, type, createdAt, isRead = false) => {
    const ref = db.collection('notifications').doc();
    writes.push([ref, { notificationId: ref.id, userId, title, message, type, isRead, createdAt }]);
  };
  [...doctors, ...patients].forEach((person) =>
    addNotification(person.uid, 'Welcome to MediBook', 'Your account is ready to use.', 'ACCOUNT', person.createdAt, true),
  );
  appointments
    .filter((appointment) => appointment.appointmentDate >= addDays(todayDate, -1))
    .forEach((appointment) => {
      const when = `${formatDateLong(appointment.appointmentDate)} at ${formatTime12(appointment.startTime)}`;
      const { doctor, patient } = appointment;
      if (appointment.status === 'PENDING') {
        addNotification(patient.uid, 'Appointment request sent', `Your request to see ${doctor.fullName} on ${when} is waiting for the doctor's confirmation.`, 'APPOINTMENT_BOOKED', appointment.createdAt);
        addNotification(doctor.uid, 'New appointment request', `${patient.fullName} requested an appointment on ${when}.`, 'APPOINTMENT_REQUEST', appointment.createdAt);
      } else if (appointment.status === 'CONFIRMED') {
        addNotification(patient.uid, 'Appointment confirmed', `${doctor.fullName} confirmed your appointment on ${when}.`, 'APPOINTMENT_CONFIRMED', appointment.createdAt);
      } else if (appointment.status === 'CANCELLED') {
        addNotification(doctor.uid, 'Appointment cancelled by patient', `${patient.fullName} cancelled the appointment on ${when}.`, 'APPOINTMENT_CANCELLED', appointment.updatedAt);
      }
    });

  // ---------------- Activity log ----------------
  const addLog = (actor, role, action, description, timestamp) => {
    const ref = db.collection('activityLogs').doc();
    writes.push([ref, { logId: ref.id, userId: actor?.uid ?? null, userName: actor?.fullName ?? 'System', userRole: role, action, description, timestamp }]);
  };
  const admin = { uid: adminUid, fullName: ADMIN.fullName };
  addLog(null, 'system', 'SYSTEM_SEEDED', 'Demo data was loaded by the seed script', nowTs);
  doctors.forEach((doctor) => addLog(admin, 'admin', 'DOCTOR_CREATED', `Doctor ${doctor.fullName} (${doctor.doctorId}) was added`, doctor.createdAt));
  patients.forEach((patient) => addLog(patient, 'patient', 'PATIENT_REGISTERED', `New patient ${patient.fullName} (${patient.patientId}) registered`, patient.createdAt));
  appointments.forEach((appointment) => {
    const { doctor, patient } = appointment;
    addLog(patient, 'patient', 'APPOINTMENT_BOOKED', `${patient.fullName} booked ${appointment.appointmentId} with ${doctor.fullName} on ${appointment.appointmentDate} ${appointment.startTime}`, appointment.createdAt);
    const closing = { COMPLETED: 'APPOINTMENT_COMPLETED', CONFIRMED: 'APPOINTMENT_CONFIRMED', REJECTED: 'APPOINTMENT_REJECTED', NO_SHOW: 'APPOINTMENT_NO_SHOW' }[appointment.status];
    if (closing) {
      addLog(doctor, 'doctor', closing, `Appointment ${appointment.appointmentId} (${appointment.appointmentDate} ${appointment.startTime}) ${appointment.status.toLowerCase().replace('_', '-')}`, appointment.updatedAt);
    } else if (appointment.status === 'CANCELLED') {
      addLog(patient, 'patient', 'APPOINTMENT_CANCELLED', `Appointment ${appointment.appointmentId} (${appointment.appointmentDate} ${appointment.startTime}) cancelled`, appointment.updatedAt);
    }
  });

  // ---------------- Counters ----------------
  const counters = { doctors: doctors.length, patients: patients.length, appointments: appointments.length, specializations: SPECIALIZATIONS.length };
  Object.entries(counters).forEach(([name, value]) => writes.push([db.collection('counters').doc(name), { value, updatedAt: nowTs }]));

  console.log('Writing Firestore documents...');
  await commitInBatches(writes);

  const target = env.useEmulator ? 'local emulators' : `Firebase project ${env.firebaseProjectId || '(from service account)'}`;
  console.log(`
Seed complete (${target})
  ${SPECIALIZATIONS.length} specializations, ${doctors.length} doctors, ${patients.length} patients, ${appointments.length} appointments

Demo accounts (all use the same password${process.env.SEED_DEFAULT_PASSWORD ? ' from SEED_DEFAULT_PASSWORD' : `: ${EMULATOR_DEFAULT_PASSWORD}`})
  Administrator : ${ADMIN.email}
  Doctor        : ${DOCTORS[0].email}
  Patient       : ${PATIENTS[0].email}
`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\nSeed failed:', error.message);
    if (/ECONNREFUSED|UNAVAILABLE/i.test(String(error.message))) {
      console.error('Is the Firebase Emulator Suite running? Start it with "npm run emulators" in the project root.');
    }
    process.exit(1);
  });
