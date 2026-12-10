// -----------------------------------------------------------------------------
// Device registry: the box itself (src/devices/box.js) and the clients of the
// home network it sees (src/devices/client.js).
// -----------------------------------------------------------------------------

import { buildBoxDevice } from './box.js';
import { buildClientDevice, CLIENT_TYPE } from './client.js';

export { boxIds, boxStates, buildBoxDevice, BOX_FEATURES } from './box.js';
export {
  buildClientDevice,
  clientIds,
  clientName,
  clientPresenceState,
  CLIENT_FEATURES,
} from './client.js';

/**
 * Discovery payload: the box (once its identity is known) and every client
 * seen since the integration started, sorted by name.
 * @param {object} gladys
 * @param {object|null} snapshot last read of the box
 * @param {Iterable<{ mac: string, hostname: string|null }>} clients
 */
export function buildDiscoveredDevices(gladys, snapshot, clients) {
  const box = buildBoxDevice(gladys, snapshot);
  const clientDevices = [...clients]
    .map((client) => buildClientDevice(gladys, client))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [...(box ? [box] : []), ...clientDevices];
}

/**
 * MAC address of a client device from its external id, `null` for another
 * device. Reverse of clientIds().
 * @param {object} gladys
 * @param {string} externalId
 */
export function macFromClientExternalId(gladys, externalId) {
  const prefix = gladys.externalId(`${CLIENT_TYPE}:`);
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) {
    return null;
  }
  const hex = externalId.slice(prefix.length).split(':')[0];
  return /^[0-9a-f]{12}$/.test(hex) ? hex.match(/.{2}/g).join(':') : null;
}
