// -----------------------------------------------------------------------------
// SDK wiring: registers every handler on a Gladys client (the real one in
// index.js, the SDK's fake Gladys in the tests) BEFORE connect().
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './actions.js';
import { normalizeConfig } from './config.js';
import { BoxMonitor } from './monitor.js';
import { SCENE_ACTIONS } from './scenes.js';
import { refreshWidgets, WIDGETS } from './widgets.js';

/**
 * @param {object} gladys SDK client
 * @param {object} [options] injected in the tests: `store`, `createClient`, `now`
 * @returns {BoxMonitor}
 */
export function createApp(gladys, options = {}) {
  const monitor = new BoxMonitor({
    gladys,
    ...options,
    onChange: () => refreshWidgets(gladys),
  });
  monitor.configure(normalizeConfig());

  // --- Discovery: the box and every client seen on the network -------------
  gladys.onScanRequest(async () => {
    await monitor.refresh().catch(() => {});
    await monitor.publishDiscoveredDevices({ force: true });
  });

  // --- A device was added: send its states without waiting for a scan ------
  gladys.onDeviceCreated(async () => {
    await monitor.publishStates();
  });

  // --- Configuration updated by the user -----------------------------------
  gladys.onConfigUpdated(async (config) => {
    logger.info('New configuration received');
    monitor.configure(normalizeConfig(config));
    if (gladys.connected) {
      monitor.start();
    }
  });

  // --- Configuration screen buttons ----------------------------------------
  for (const [key, handler] of Object.entries(ACTIONS)) {
    gladys.onAction(key, (fields) => handler(monitor, { fields }));
  }

  // --- Scene actions --------------------------------------------------------
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(monitor, { fields }));
  }

  // --- Dashboard widgets ----------------------------------------------------
  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, (request) => widget.get(monitor, request));
    gladys.onWidgetAction(key, (actionKey, params, context) =>
      widget.action(monitor, { actionKey, params, ...context }),
    );
  }

  // --- Connection lifecycle -------------------------------------------------
  gladys.on('connected', async () => {
    try {
      await monitor.store.load();
      monitor.configure(normalizeConfig(await gladys.getConfig()));
      // The known clients are offered at once, the box after its first read.
      await monitor.publishDiscoveredDevices({ force: true });
      monitor.start();
      // Nudges sent while the socket was down were dropped.
      refreshWidgets(gladys);
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
    }
  });

  gladys.on('disconnected', () => monitor.stop());

  return monitor;
}
