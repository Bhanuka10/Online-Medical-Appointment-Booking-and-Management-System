/**
 * Express application: security headers, CORS, request logging, a health
 * probe and the SOAP service. There are deliberately no REST endpoints for
 * business data - every business operation goes through SOAP.
 */
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { mountSoapService } from './soap/index.js';
import { SOAP_PATH, operationNames } from './soap/definitions/contract.js';
import { logger } from './utils/logger.js';

export async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.trustProxy > 0) app.set('trust proxy', env.trustProxy);

  app.use(helmet());

  // Browsers may only call the service from the configured frontend origins.
  // Tools such as SoapUI, Postman and curl send no Origin header and are not affected by CORS.
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin.replace(/\/$/, ''))) return callback(null, true);
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'SOAPAction', 'Authorization'],
      maxAge: 600,
    }),
  );

  if (env.nodeEnv !== 'test') {
    // Logs method, path, status and timing - never headers or bodies, so tokens are not logged.
    morgan.token('soap-operation', (req) => req.soapOperation || '-');
    app.use(morgan(':method :url :soap-operation :status :response-time ms'));
  }

  // Infrastructure probe for hosting platforms and uptime checks (not a business endpoint).
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'medical-appointment-soap', time: new Date().toISOString() });
  });

  app.get('/', (req, res) => {
    res.type('text/plain').send(
      [
        'Medical Appointment Booking and Hospital Management System - SOAP backend',
        '',
        `SOAP endpoint : ${env.publicBaseUrl}${SOAP_PATH}`,
        `WSDL          : ${env.publicBaseUrl}${SOAP_PATH}?wsdl`,
        `Operations    : ${operationNames.length}`,
      ].join('\n'),
    );
  });

  await mountSoapService(app);

  app.use((req, res) => {
    res.status(404).type('text/plain').send(`Not found. The SOAP endpoint is ${SOAP_PATH}`);
  });

  // Last-resort error handler: never leak stack traces.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    logger.error(`Unhandled request error: ${error?.stack || error}`);
    res.status(500).type('text/plain').send('Internal server error');
  });

  return app;
}
