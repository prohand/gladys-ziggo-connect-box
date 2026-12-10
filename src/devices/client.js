// -----------------------------------------------------------------------------
// Device type: a client of the home network (phone, laptop, TV...), seen in
// the box's LAN client table — the device tracker of the Home Assistant
// integration. Its platform id is its MAC address.
//
// One feature: "connected", 1 while the client is on the network, 0 once it
// has been missing for `consider_home` seconds.
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';

export const CLIENT_TYPE = 'client';

// Feature key: part of the external id, never rename it.
export const CLIENT_FEATURES = { PRESENCE: 'presence' };

export function clientIds(gladys, mac) {
  return gladys.externalIds(CLIENT_TYPE, mac.replace(/:/g, ''));
}

/**
 * Name shown for a client: its host name, or its MAC address.
 * @param {{ hostname: string|null, mac: string }} client
 */
export function clientName(client) {
  return client.hostname || client.mac.toUpperCase();
}

/**
 * Discovery payload of one client.
 * @param {object} gladys
 * @param {{ mac: string, hostname: string|null }} client
 */
export function buildClientDevice(gladys, client) {
  const ids = clientIds(gladys, client.mac);
  return {
    name: clientName(client),
    external_id: ids.device,
    should_poll: false,
    params: [{ name: 'MAC_ADDRESS', value: client.mac }],
    features: [
      {
        name: 'Connected',
        external_id: ids.feature(CLIENT_FEATURES.PRESENCE),
        category: DEVICE_FEATURE_CATEGORIES.PRESENCE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

export function clientPresenceState(gladys, mac, present) {
  return {
    device_feature_external_id: clientIds(gladys, mac).feature(CLIENT_FEATURES.PRESENCE),
    state: present ? 1 : 0,
  };
}
