/**
 * Firebase Admin SDK initialisation.
 *
 * Two modes:
 *   1. Emulator (USE_FIREBASE_EMULATOR=true) - talks to the local Firebase
 *      Emulator Suite. No credentials and no real Firebase project needed.
 *   2. Real project - needs a service account, supplied either as a file
 *      (FIREBASE_SERVICE_ACCOUNT_PATH) or as JSON / base64 JSON in
 *      FIREBASE_SERVICE_ACCOUNT_JSON (handy on hosting platforms).
 *
 * The service account key is a secret: it is never sent to the frontend and
 * must never be committed (see .gitignore).
 */
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { initializeApp, cert, applicationDefault, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

function loadServiceAccount() {
  if (env.serviceAccountJson) {
    const raw = env.serviceAccountJson.trim();
    const json = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    return JSON.parse(json);
  }
  if (env.serviceAccountPath) {
    const path = isAbsolute(env.serviceAccountPath)
      ? env.serviceAccountPath
      : resolve(env.backendRoot, env.serviceAccountPath);
    if (!existsSync(path)) {
      throw new Error(
        `Service account file not found at ${path}. Download it from Firebase Console > Project settings > Service accounts, ` +
          'or set USE_FIREBASE_EMULATOR=true to use the local emulators.',
      );
    }
    return JSON.parse(readFileSync(path, 'utf8'));
  }
  return null;
}

function init() {
  if (getApps().length > 0) return getApps()[0];

  if (env.useEmulator) {
    // The Admin SDK switches to the emulators when these variables are set.
    process.env.FIRESTORE_EMULATOR_HOST = env.firestoreEmulatorHost;
    process.env.FIREBASE_AUTH_EMULATOR_HOST = env.authEmulatorHost;
    logger.info(
      `Firebase: using local emulators (auth ${env.authEmulatorHost}, firestore ${env.firestoreEmulatorHost}, project ${env.firebaseProjectId})`,
    );
    return initializeApp({ projectId: env.firebaseProjectId });
  }

  // Make sure a stray variable can never redirect production traffic to an emulator.
  delete process.env.FIRESTORE_EMULATOR_HOST;
  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;

  const serviceAccount = loadServiceAccount();
  if (serviceAccount) {
    logger.info(`Firebase: using project ${serviceAccount.project_id}`);
    return initializeApp({ credential: cert(serviceAccount), projectId: serviceAccount.project_id });
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.K_SERVICE) {
    logger.info('Firebase: using application default credentials');
    return initializeApp({ credential: applicationDefault(), projectId: env.firebaseProjectId || undefined });
  }
  throw new Error(
    'Firebase is not configured. Either set USE_FIREBASE_EMULATOR=true, or provide FIREBASE_SERVICE_ACCOUNT_PATH / ' +
      'FIREBASE_SERVICE_ACCOUNT_JSON in backend/.env (see backend/.env.example).',
  );
}

export const firebaseApp = init();
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
db.settings({ ignoreUndefinedProperties: true });

export { FieldValue, Timestamp };
