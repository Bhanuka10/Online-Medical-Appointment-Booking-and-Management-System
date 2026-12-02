/**
 * Creates (or promotes) an administrator account.
 *
 *   npm run create-admin -- --email admin@hospital.lk --name "Hospital Admin"
 *
 * The password is read from the ADMIN_PASSWORD environment variable or asked
 * for interactively (input hidden). It is passed straight to Firebase
 * Authentication and never stored or printed by this script.
 *
 * This is the ONLY way to obtain the admin role: there is no SOAP operation
 * and no registration form that can assign it.
 */
import { createInterface } from 'node:readline';
import { auth, db, Timestamp } from '../src/config/firebase.js';
import { env } from '../src/config/env.js';

function readArgs() {
  const result = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) {
      result[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[(i += 1)] : true;
    }
  }
  return result;
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let asked = false;
    rl._writeToOutput = (text) => {
      // Print the question once, then swallow the typed characters.
      if (!asked) {
        process.stdout.write(text);
        asked = true;
      }
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main() {
  const args = readArgs();
  const email = String(args.email || '').trim().toLowerCase();
  const fullName = String(args.name || 'Administrator').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new Error('Usage: npm run create-admin -- --email <email> --name "<full name>"');
  }

  let user;
  try {
    user = await auth.getUserByEmail(email);
    console.log(`A sign-in account for ${email} already exists - it will be promoted to administrator.`);
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    const password = process.env.ADMIN_PASSWORD || (await askHidden('Choose a password (min. 8 characters): '));
    if (!password || password.length < 8) throw new Error('The password must be at least 8 characters long.');
    user = await auth.createUser({ email, password, displayName: fullName, emailVerified: true });
  }

  const ref = db.collection('users').doc(user.uid);
  const existing = await ref.get();
  if (existing.exists && existing.data().role !== 'admin') {
    throw new Error(
      `${email} is already registered as a ${existing.data().role}. Use a separate email address for the administrator.`,
    );
  }

  const timestamp = Timestamp.now();
  await ref.set(
    {
      uid: user.uid,
      fullName,
      email,
      phone: existing.exists ? existing.data().phone || '' : '',
      role: 'admin',
      profileImage: '',
      accountStatus: 'ACTIVE',
      createdAt: existing.exists ? existing.data().createdAt : timestamp,
      updatedAt: timestamp,
    },
    { merge: true },
  );
  await auth.setCustomUserClaims(user.uid, { role: 'admin' });
  await db.collection('activityLogs').add({
    userId: user.uid,
    userName: fullName,
    userRole: 'admin',
    action: 'ADMIN_CREATED',
    description: `Administrator account ${email} was created with the create-admin script`,
    timestamp,
  });

  console.log(`\nAdministrator ready: ${email} (${env.useEmulator ? 'local emulators' : 'Firebase project'})`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(`\nCould not create the administrator: ${error.message}`);
    process.exit(1);
  });
