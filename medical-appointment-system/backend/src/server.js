/**
 * Entry point: starts the HTTP server that hosts the SOAP service.
 *
 *   npm run dev    start with automatic restart on file changes
 *   npm start      start for production
 */
import { env } from './config/env.js';
import { createApp } from './app.js';
import { SOAP_PATH } from './soap/definitions/contract.js';
import { logger } from './utils/logger.js';

async function main() {
  const app = await createApp();
  const server = app.listen(env.port, () => {
    logger.info(`Server listening on port ${env.port} (${env.nodeEnv})`);
    logger.info(`SOAP endpoint: ${env.publicBaseUrl}${SOAP_PATH}`);
    logger.info(`WSDL:          ${env.publicBaseUrl}${SOAP_PATH}?wsdl`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      logger.error(`Port ${env.port} is already in use. Stop the other process or change PORT in backend/.env.`);
    } else {
      logger.error(`Server error: ${error.message}`);
    }
    process.exit(1);
  });

  const shutdown = (signal) => {
    logger.info(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error) => {
  logger.error(`Could not start the server: ${error.message}`);
  process.exit(1);
});
