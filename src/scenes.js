// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), registered by index.js with
// `gladys.onSceneAction(key, ...)`. Each handler receives the RESOLVED fields
// and resolves the declared `outputs` (scalars only); throwing fails this
// action only, the scene continues.
//
// The scene TRIGGERS are fired by the monitor (src/monitor.js). No action
// here fires one directly: a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { macFromClientExternalId } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read the box now instead of waiting for the next scan.
  async refresh_box(monitor) {
    logger.info('Scene action refresh_box');
    const summary = await monitor.refresh();
    return {
      connected_clients: summary.connectedClients,
      online: summary.online === true,
    };
  },

  // Is this client on the network right now? (last read of the box)
  async check_client(monitor, { fields }) {
    const mac = macFromClientExternalId(monitor.gladys, fields.device);
    if (!mac) {
      throw new Error('Choose a network device of the Connect Box, not the box itself');
    }
    const status = monitor.clientStatus(mac);
    logger.info(`Scene action check_client <- ${mac}: ${status.connected}`);
    return { connected: status.connected, name: status.name, ip: status.ip ?? '' };
  },

  // Restart the box (the network is down for a few minutes).
  async reboot_box(monitor) {
    logger.info('Scene action reboot_box');
    await monitor.client.reboot();
    return { requested: true };
  },
};
