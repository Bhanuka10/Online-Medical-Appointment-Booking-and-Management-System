/**
 * Assembles the SOAP service and mounts it on the Express application.
 *
 * Request pipeline for POST /soap/medicalAppointmentService:
 *
 *   CORS -> general rate limit -> body reader (size limit) -> transport checks
 *        -> write rate limit -> authentication (Firebase ID token)
 *        -> node-soap (XML parsing, dispatch by WSDL, response serialisation)
 *        -> defineOperation wrapper (authorization, validation, business logic)
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import soap from 'soap';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { ServiceError } from '../utils/errors.js';
import { operationNames, PORT_NAME, SERVICE_NAME, SOAP_PATH } from './definitions/contract.js';
import { ENDPOINT_PLACEHOLDER } from './definitions/wsdlBuilder.js';
import { ENVELOPE_PREFIX, sendFault } from './faults.js';
import { soapTransport } from './middleware/transport.js';
import { authenticate } from './middleware/authenticate.js';
import { generalLimiter, writeLimiter } from './middleware/rateLimit.js';
import { authenticationService } from './services/authenticationService.js';
import { doctorService } from './services/doctorService.js';
import { patientService } from './services/patientService.js';
import { appointmentService } from './services/appointmentService.js';
import { availabilityService } from './services/availabilityService.js';
import { adminService } from './services/adminService.js';
import { supportService } from './services/supportService.js';

export const WSDL_FILE = resolve(env.backendRoot, 'wsdl/medicalAppointmentService.wsdl');

/** The WSDL as served to clients: the committed file with this deployment's endpoint address. */
export function loadWsdl() {
  const wsdl = readFileSync(WSDL_FILE, 'utf8');
  return wsdl.replace(ENDPOINT_PLACEHOLDER, `${env.publicBaseUrl}${SOAP_PATH}`);
}

/** All operations live on one port; the six "services" of the design are code modules. */
export function buildServices() {
  const port = {
    ...authenticationService,
    ...doctorService,
    ...patientService,
    ...appointmentService,
    ...availabilityService,
    ...adminService,
    ...supportService,
  };
  const missing = operationNames.filter((name) => typeof port[name] !== 'function');
  if (missing.length > 0) {
    throw new Error(`Operations declared in the contract but not implemented: ${missing.join(', ')}`);
  }
  return { [SERVICE_NAME]: { [PORT_NAME]: port } };
}

export function mountSoapService(app) {
  const readBody = express.text({ type: () => true, limit: env.maxBodyBytes });

  app.use(SOAP_PATH, generalLimiter, readBody, soapTransport, writeLimiter, authenticate);

  // Errors raised by the middleware above (for example a body over the size limit).
  app.use(SOAP_PATH, (error, req, res, next) => {
    if (error?.type === 'entity.too.large') {
      return sendFault(
        res,
        new ServiceError('PAYLOAD_TOO_LARGE', 'The SOAP request is too large.', { httpStatus: 413 }),
      );
    }
    return next(error);
  });

  return new Promise((resolveMount, rejectMount) => {
    soap.listen(app, {
      path: SOAP_PATH,
      services: buildServices(),
      xml: loadWsdl(),
      envelopeKey: ENVELOPE_PREFIX,
      suppressStack: true,
      callback: (error, server) => {
        if (error) return rejectMount(error);
        server.log = (type, data) => {
          if (type === 'error') logger.warn(`node-soap: ${data?.message || data}`);
        };
        logger.info(`SOAP service mounted at ${SOAP_PATH} (${operationNames.length} operations)`);
        return resolveMount(server);
      },
    });
  });
}
