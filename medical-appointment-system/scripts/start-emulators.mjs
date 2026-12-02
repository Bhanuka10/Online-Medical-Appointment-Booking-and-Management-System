/**
 * Starts the Firebase Emulator Suite (Authentication + Firestore) for local
 * development:   npm run emulators
 *
 * - Data is loaded from and saved to ./.emulator-data, so demo data survives
 *   a restart (stop the emulators with Ctrl+C to save).
 * - The emulators need Java 11 or newer. If `java` is not on the PATH but
 *   JAVA_HOME is set, this script adds JAVA_HOME/bin to the PATH for you.
 * - Uses the Firebase CLI if it is installed, otherwise downloads it with npx.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const env = { ...process.env };

// On Windows the Firebase CLI and npx are .cmd shims, which need a shell.
// The arguments below are fixed strings without spaces, so joining them is safe.
const shellCommand = (command, args) => [command, ...args].join(' ');

function works(command, args) {
  const result = isWindows
    ? spawnSync(shellCommand(command, args), { env, stdio: 'ignore', shell: true })
    : spawnSync(command, args, { env, stdio: 'ignore' });
  return !result.error && result.status === 0;
}

if (!works('java', ['-version'])) {
  const javaBin = env.JAVA_HOME ? join(env.JAVA_HOME, 'bin') : null;
  if (javaBin && existsSync(javaBin)) {
    env.PATH = `${javaBin}${delimiter}${env.PATH ?? env.Path ?? ''}`;
    if (isWindows) env.Path = env.PATH;
  }
  if (!works('java', ['-version'])) {
    console.error(
      [
        '',
        'Java was not found. The Firebase emulators need Java 11 or newer.',
        '  Windows : winget install EclipseAdoptium.Temurin.21.JDK',
        '  macOS   : brew install --cask temurin',
        'Then open a new terminal and run "npm run emulators" again.',
        '(Alternatively, connect the app to a real Firebase project - see README.md.)',
        '',
      ].join('\n'),
    );
    process.exit(1);
  }
}

const dataDir = '.emulator-data';
const emulatorArgs = ['emulators:start', '--only', 'auth,firestore', '--project', 'demo-medibook', '--export-on-exit', dataDir];
if (existsSync(join(root, dataDir))) emulatorArgs.push('--import', dataDir);

const useGlobalCli = works('firebase', ['--version']);
const command = useGlobalCli ? 'firebase' : 'npx';
const args = useGlobalCli ? emulatorArgs : ['--yes', 'firebase-tools', ...emulatorArgs];

console.log(`Starting Firebase emulators (${useGlobalCli ? 'firebase CLI' : 'npx firebase-tools'})...`);
const child = isWindows
  ? spawn(shellCommand(command, args), { cwd: root, env, stdio: 'inherit', shell: true })
  : spawn(command, args, { cwd: root, env, stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
['SIGINT', 'SIGTERM'].forEach((signal) => process.on(signal, () => child.kill(signal)));
