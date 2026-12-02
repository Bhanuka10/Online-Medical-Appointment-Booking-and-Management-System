/**
 * Generates backend/wsdl/medicalAppointmentService.wsdl from the contract.
 *
 *   npm run wsdl            write the file
 *   npm run wsdl -- --check fail (exit 1) if the committed file is out of date
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWsdl } from '../src/soap/definitions/wsdlBuilder.js';
import { operationNames } from '../src/soap/definitions/contract.js';

const target = resolve(dirname(fileURLToPath(import.meta.url)), '../wsdl/medicalAppointmentService.wsdl');
const wsdl = buildWsdl();

if (process.argv.includes('--check')) {
  const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : '';
  if (current !== wsdl) {
    console.error('WSDL is out of date. Run "npm run wsdl" and commit the result.');
    process.exit(1);
  }
  console.log('WSDL is up to date.');
} else {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, wsdl, 'utf8');
  console.log(`WSDL written to ${target}`);
  console.log(`${operationNames.length} operations.`);
}
