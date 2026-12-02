/**
 * Loads and validates environment variables once, at start-up.
 * Copy backend/.env.example to backend/.env and adjust the values.
 */
import { config as loadDotenv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
loadDotenv({ path: resolve(backendRoot, '.env'), quiet: true });

const bool = (value, fallback = false) =>
  value === undefined || value === '' ? fallback : ['true', '1', 'yes'].includes(String(value).toLowerCase());

const int = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const list = (value, fallback) =>
  (value || fallback)
    .split(',')
    .map((item) => item.trim().replace(/\/$/, ''))
    .filter(Boolean);

const port = int(process.env.PORT, 5050);
const useEmulator = bool(process.env.USE_FIREBASE_EMULATOR, false);

export const env = {
  backendRoot,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port,
  /** Public URL of this server; written into the WSDL <soap:address>. */
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(/\/$/, ''),
  /** Origins allowed to call the SOAP endpoint from a browser. */
  corsOrigins: list(process.env.CORS_ORIGINS, 'http://localhost:5173,http://127.0.0.1:5173'),
  /** Used to build the one-time password set-up link for new doctors. */
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, ''),
  timezone: process.env.APP_TIMEZONE || 'Asia/Colombo',

  useEmulator,
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || (useEmulator ? 'demo-medibook' : ''),
  firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080',
  authEmulatorHost: process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099',
  serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '',
  serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',

  rateLimitWindowMs: int(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMax: int(process.env.RATE_LIMIT_MAX, 600),
  rateLimitWriteMax: int(process.env.RATE_LIMIT_WRITE_MAX, 60),
  maxBodyBytes: int(process.env.MAX_SOAP_BODY_BYTES, 256 * 1024),
  trustProxy: int(process.env.TRUST_PROXY, 0),
};
