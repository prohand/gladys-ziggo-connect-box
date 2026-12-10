// -----------------------------------------------------------------------------
// Device type: the Connect Box itself.
//
// Its platform id is the MAC address of the cable modem (`cm_mac_addr`), as
// printed on the box label: stable for the life of the box, unlike its IP.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';

export const BOX_TYPE = 'box';

// Feature keys: part of the external ids, never rename them.
export const BOX_FEATURES = {
  CLIENTS: 'connected-clients',
  WIFI_CLIENTS: 'wifi-clients',
  WIRED_CLIENTS: 'wired-clients',
  TEMPERATURE: 'temperature',
  TUNER_TEMPERATURE: 'tuner-temperature',
  UPTIME: 'uptime',
  DOWNSTREAM_CHANNELS: 'downstream-channels',
  UPSTREAM_CHANNELS: 'upstream-channels',
};

/**
 * Platform id of the box: its modem MAC address without separators, or its
 * serial number on a firmware that hides the MAC.
 * @param {{ mac: string|null, serial: string|null }} system
 */
export function boxPlatformId(system) {
  if (system?.mac) {
    return system.mac.replace(/:/g, '');
  }
  if (system?.serial) {
    return system.serial.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  }
  return null;
}

export function boxIds(gladys, system) {
  const platformId = boxPlatformId(system);
  return platformId ? gladys.externalIds(BOX_TYPE, platformId) : null;
}

function counter(ids, key, name, max) {
  return {
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
    min: 0,
    max,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  };
}

function temperature(ids, key, name) {
  return {
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.DEVICE_TEMPERATURE_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.CELSIUS,
    min: -20,
    max: 120,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  };
}

/**
 * Discovery payload of the box, `null` while its identity is unknown.
 * @param {object} gladys
 * @param {{ system: object }} snapshot
 */
export function buildBoxDevice(gladys, snapshot) {
  const ids = boxIds(gladys, snapshot?.system);
  if (!ids) {
    return null;
  }
  const { system } = snapshot;
  return {
    name: 'Ziggo Connect Box',
    external_id: ids.device,
    // Read by the integration's own timer (scan_interval), never polled.
    should_poll: false,
    params: [
      ...(system.mac ? [{ name: 'MAC_ADDRESS', value: system.mac }] : []),
      ...(system.serial ? [{ name: 'SERIAL_NUMBER', value: system.serial }] : []),
    ],
    features: [
      counter(ids, BOX_FEATURES.CLIENTS, 'Connected devices', 250),
      counter(ids, BOX_FEATURES.WIFI_CLIENTS, 'Wi-Fi devices', 250),
      counter(ids, BOX_FEATURES.WIRED_CLIENTS, 'Wired devices', 250),
      temperature(ids, BOX_FEATURES.TEMPERATURE, 'Box temperature'),
      temperature(ids, BOX_FEATURES.TUNER_TEMPERATURE, 'Tuner temperature'),
      {
        name: 'Uptime',
        external_id: ids.feature(BOX_FEATURES.UPTIME),
        category: DEVICE_FEATURE_CATEGORIES.DURATION,
        type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
        unit: DEVICE_FEATURE_UNITS.SECONDS,
        min: 0,
        max: 315360000,
        read_only: true,
        has_feedback: false,
        keep_history: false,
      },
      counter(ids, BOX_FEATURES.DOWNSTREAM_CHANNELS, 'Locked downstream channels', 64),
      counter(ids, BOX_FEATURES.UPSTREAM_CHANNELS, 'Upstream channels', 16),
    ],
  };
}

/**
 * States of the box features read in a snapshot (unknown values skipped).
 * @param {object} gladys
 * @param {object} snapshot
 * @param {Array<{ connection: string }>} presentClients clients considered connected
 */
export function boxStates(gladys, snapshot, presentClients) {
  const ids = boxIds(gladys, snapshot?.system);
  if (!ids) {
    return [];
  }
  const values = {
    [BOX_FEATURES.CLIENTS]: presentClients.length,
    [BOX_FEATURES.WIFI_CLIENTS]: presentClients.filter((c) => c.connection === 'wifi').length,
    [BOX_FEATURES.WIRED_CLIENTS]: presentClients.filter((c) => c.connection === 'wired').length,
    [BOX_FEATURES.TEMPERATURE]: snapshot.temperatures?.temperature,
    [BOX_FEATURES.TUNER_TEMPERATURE]: snapshot.temperatures?.tunerTemperature,
    [BOX_FEATURES.UPTIME]: snapshot.system?.uptime,
    [BOX_FEATURES.DOWNSTREAM_CHANNELS]: snapshot.downstream?.locked,
    [BOX_FEATURES.UPSTREAM_CHANNELS]: snapshot.upstream?.channels,
  };
  return Object.entries(values)
    .filter(([, value]) => typeof value === 'number' && Number.isFinite(value))
    .map(([key, state]) => ({ device_feature_external_id: ids.feature(key), state }));
}
