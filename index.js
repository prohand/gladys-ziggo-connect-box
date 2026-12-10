// -----------------------------------------------------------------------------
// Entry point of the Ziggo Connect Box integration for Gladys Assistant.
//
// The SDK reads the environment the Gladys supervisor gives the container
// (GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR).
// Every handler is registered by createApp() before connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';

const gladys = new GladysIntegration();
const monitor = createApp(gladys);

// SIGTERM/SIGINT: stop reading the box, disconnect cleanly, exit 0.
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal}, shutting down`);
  monitor.stop();
});

logger.info('Starting the Ziggo Connect Box integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
