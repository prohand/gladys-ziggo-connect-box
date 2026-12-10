import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  BOX_FEATURES,
  boxStates,
  buildBoxDevice,
  buildClientDevice,
  buildDiscoveredDevices,
  clientIds,
  macFromClientExternalId,
} from '../src/devices/index.js';
import { boxPlatformId } from '../src/devices/box.js';

const gladys = createFakeGladys();

const SNAPSHOT = {
  system: { mac: '38:43:7d:aa:bb:cc', serial: 'AAAP1', uptime: 3600, online: true },
  temperatures: { temperature: 55, tunerTemperature: 50 },
  downstream: { channels: 24, locked: 23 },
  upstream: { channels: 4 },
  clients: [],
};
const CLIENTS = [
  { mac: 'aa:bb:cc:00:00:01', hostname: 'laptop' },
  { mac: 'aa:bb:cc:00:00:02', hostname: null },
];

test('the external ids are built from the MAC addresses', () => {
  const [box, ...clients] = buildDiscoveredDevices(gladys, SNAPSHOT, CLIENTS);
  assert.equal(box.external_id, 'ext:test-integration:box:38437daabbcc');
  assert.deepEqual(clients.map((d) => d.external_id).sort(), [
    'ext:test-integration:client:aabbcc000001',
    'ext:test-integration:client:aabbcc000002',
  ]);
  // A client without host name is named after its MAC address.
  assert.ok(clients.some((d) => d.name === 'AA:BB:CC:00:00:02'));
});

test('the box falls back to its serial number, and waits for its identity', () => {
  assert.equal(boxPlatformId({ mac: null, serial: 'AAAP-12' }), 'aaap12');
  assert.equal(buildBoxDevice(gladys, null), null);
  assert.equal(buildDiscoveredDevices(gladys, null, CLIENTS).length, 2);
});

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, SNAPSHOT, CLIENTS));
  assert.equal(fresh.fake.discoveredDevices.length, 3);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, SNAPSHOT, CLIENTS)) {
    assert.equal(device.should_poll, false, `${device.name}: read by the integration's timer`);
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
      assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('a client is a binary presence sensor', () => {
  const [feature] = buildClientDevice(gladys, CLIENTS[0]).features;
  assert.equal(feature.category, DEVICE_FEATURE_CATEGORIES.PRESENCE_SENSOR);
  assert.equal(feature.type, DEVICE_FEATURE_TYPES.SENSOR.BINARY);
  assert.deepEqual([feature.min, feature.max, feature.read_only], [0, 1, true]);
});

test('boxStates maps the snapshot on the box features', () => {
  const ids = gladys.externalIds('box', '38437daabbcc');
  const present = [{ connection: 'wifi' }, { connection: 'wired' }, { connection: 'wifi' }];
  const states = Object.fromEntries(
    boxStates(gladys, SNAPSHOT, present).map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.deepEqual(states, {
    [ids.feature(BOX_FEATURES.CLIENTS)]: 3,
    [ids.feature(BOX_FEATURES.WIFI_CLIENTS)]: 2,
    [ids.feature(BOX_FEATURES.WIRED_CLIENTS)]: 1,
    [ids.feature(BOX_FEATURES.TEMPERATURE)]: 55,
    [ids.feature(BOX_FEATURES.TUNER_TEMPERATURE)]: 50,
    [ids.feature(BOX_FEATURES.UPTIME)]: 3600,
    [ids.feature(BOX_FEATURES.DOWNSTREAM_CHANNELS)]: 23,
    [ids.feature(BOX_FEATURES.UPSTREAM_CHANNELS)]: 4,
  });
  // Every state is published under a feature of the discovered box.
  const featureIds = buildBoxDevice(gladys, SNAPSHOT).features.map((f) => f.external_id);
  for (const id of Object.keys(states)) {
    assert.ok(featureIds.includes(id), id);
  }
});

test('macFromClientExternalId reverses clientIds', () => {
  const ids = clientIds(gladys, 'aa:bb:cc:00:00:01');
  assert.equal(macFromClientExternalId(gladys, ids.device), 'aa:bb:cc:00:00:01');
  assert.equal(macFromClientExternalId(gladys, gladys.externalIds('box', 'x').device), null);
  assert.equal(macFromClientExternalId(gladys, undefined), null);
});
