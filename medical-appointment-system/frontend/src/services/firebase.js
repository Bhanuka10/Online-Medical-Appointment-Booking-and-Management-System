/**
 * Firebase client initialisation.
 *
 * The browser uses Firebase for ONE thing only: Authentication (sign-in,
 * registration, password change). It never reads or writes Firestore - all
 * data goes through the SOAP service. The web config below is public by
 * design; the Admin credentials live only on the backend.
 */
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';

export const usingEmulator = import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true';

const firebaseConfig = usingEmulator
  ? {
      // Any values work with the emulator; "demo-" projects never reach real Firebase services.
      apiKey: 'demo-api-key',
      authDomain: 'demo-medibook.firebaseapp.com',
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-medibook',
    }
  : {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };

export const firebaseConfigured = usingEmulator || Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

if (!firebaseConfigured) {
  console.error(
    'Firebase is not configured. Copy frontend/.env.example to frontend/.env and either set ' +
      'VITE_USE_FIREBASE_EMULATOR=true or fill in the VITE_FIREBASE_* values of your project.',
  );
}

const app = initializeApp(firebaseConfigured ? firebaseConfig : { apiKey: 'missing', projectId: 'missing' });
export const auth = getAuth(app);

if (usingEmulator) {
  const emulatorUrl = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099';
  connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
}
