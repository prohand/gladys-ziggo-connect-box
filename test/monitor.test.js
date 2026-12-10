import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { SCENE_TRIGGERS } from '../src/monitor.js';
import { KnownClientsStore } from '../src/store.js';
import { LAPTOP, PHONE, setup, STRANGER } from './helpers/setup.js';

const eventKeys = (gladys) => gladys.fake.sceneEvents.map((event) => event.key);

// Create every discovered device in the fake Gladys, like a user clicking "Add".
async function createAllDevices(gladys) {
  for (const device of gladys.fake.discoveredDevices) {
    await gladys.fake.deviceCreated(device);
  }
}

test('the first read publishes the box and the clients, without any event', async () => {
  const { gladys, box, monitor } = await setup();
  box.state.clients = [LAPTOP, PHONE];
  const summary = await monitor.refresh();

  assert.deepEqual(summary, { reachable: true, online: true, connectedClients: 2 });
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => d.name),
    ['Ziggo Connect Box', 'laptop', 'phone'],
  );
  assert.deepEqual(gladys.fake.sceneEvents, []);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a client that joins fires client_connected, and new_client_detected the first time', async () => {
  const { gladys, box, monitor, clock } = await setup();
  box.state.clients = [LAPTOP];
  await monitor.refresh();

  box.state.clients = [LAPTOP, STRANGER];
  clock.now += 60_000;
  await monitor.refresh();
  assert.deepEqual(eventKeys(gladys), [SCENE_TRIGGERS.CLIENT_CONNECTED, SCENE_TRIGGERS.NEW_CLIENT]);
  const [connected] = gladys.fake.sceneEvents;
  assert.deepEqual(connected.data, {
    device: 'ext:test-integration:client:deadbeef0003',
    name: 'DE:AD:BE:EF:00:03',
    mac: 'de:ad:be:ef:00:03',
    ip: '192.168.178.66',
    connection: 'wired',
  });
  // The newcomer is offered in the Discovery screen.
  assert.equal(gladys.fake.discoveredDevices.length, 3);
});

test('a client leaves only after the away delay (consider_home)', async () => {
  const { gladys, box, monitor, clock } = await setup(); // consider_home: 120 s
  box.state.clients = [LAPTOP, PHONE];
  await monitor.refresh();

  box.state.clients = [LAPTOP];
  clock.now += 60_000;
  await monitor.refresh();
  assert.deepEqual(eventKeys(gladys), [], 'a phone in standby is not gone yet');
  assert.equal(monitor.clientStatus('aa:bb:cc:00:00:02').connected, true);

  clock.now += 60_000;
  await monitor.refresh();
  assert.deepEqual(eventKeys(gladys), [SCENE_TRIGGERS.CLIENT_DISCONNECTED]);
  assert.equal(gladys.fake.sceneEvents[0].data.name, 'phone');
  assert.equal(gladys.fake.sceneEvents[0].data.connection, 'wifi');
  assert.equal(monitor.clientStatus('aa:bb:cc:00:00:02').connected, false);

  // Coming back is a connection, but not a new client.
  box.state.clients = [LAPTOP, PHONE];
  clock.now += 60_000;
  await monitor.refresh();
  assert.deepEqual(eventKeys(gladys), [
    SCENE_TRIGGERS.CLIENT_DISCONNECTED,
    SCENE_TRIGGERS.CLIENT_CONNECTED,
  ]);
});

test('the known clients survive a restart: no new_client_detected for them', async () => {
  const first = await setup();
  first.box.state.clients = [LAPTOP];
  await first.monitor.refresh();

  // A new run with the same /data.
  const second = await setup();
  second.monitor.store = await new KnownClientsStore(
    first.store.file.replace(/\/known-clients\.json$/, ''),
  ).load();
  second.box.state.clients = [LAPTOP];
  await second.monitor.refresh();
  second.box.state.clients = [LAPTOP, PHONE];
  await second.monitor.refresh();
  assert.deepEqual(eventKeys(second.gladys), [
    SCENE_TRIGGERS.CLIENT_CONNECTED,
    SCENE_TRIGGERS.NEW_CLIENT,
  ]);
  assert.equal(second.gladys.fake.sceneEvents[1].data.name, 'phone');
});

test('a change of the Internet access fires internet_status_changed', async () => {
  const { gladys, box, monitor } = await setup();
  await monitor.refresh();
  box.state.online = false;
  await monitor.refresh();
  box.state.online = true;
  await monitor.refresh();
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => [e.key, e.data.status]),
    [
      [SCENE_TRIGGERS.INTERNET_STATUS, 'offline'],
      [SCENE_TRIGGERS.INTERNET_STATUS, 'online'],
    ],
  );
});

test('the states of the created devices only are published, then only what changed', async () => {
  const { gladys, box, monitor, clock } = await setup();
  box.state.clients = [LAPTOP, PHONE];
  await monitor.refresh();
  assert.deepEqual(gladys.fake.states, [], 'no device created yet');

  await createAllDevices(gladys);
  await monitor.publishStates();
  const boxId = gladys.fake.discoveredDevices[0].external_id;
  assert.equal(gladys.fake.lastState(`${boxId}:connected-clients`), 2);
  assert.equal(gladys.fake.lastState(`${boxId}:temperature`), 55);
  assert.equal(gladys.fake.lastState('ext:test-integration:client:aabbcc000002:presence'), 1);

  const published = gladys.fake.states.length;
  await monitor.refresh();
  assert.equal(gladys.fake.states.length, published, 'nothing changed, nothing sent');

  box.state.clients = [LAPTOP];
  clock.now += 300_000;
  await monitor.refresh();
  assert.equal(gladys.fake.lastState('ext:test-integration:client:aabbcc000002:presence'), 0);
  assert.equal(gladys.fake.lastState(`${boxId}:connected-clients`), 1);
});

test('an unreachable box is reported once: status, transport badge, box_unreachable', async () => {
  const { gladys, box, monitor } = await setup();
  await monitor.refresh();
  await createAllDevices(gladys);
  const boxId = gladys.fake.discoveredDevices[0].external_id;

  box.state.reachable = false;
  await assert.rejects(monitor.refresh());
  await assert.rejects(monitor.refresh());
  assert.deepEqual(eventKeys(gladys), [SCENE_TRIGGERS.BOX_UNREACHABLE]);
  assert.deepEqual(gladys.fake.sceneEvents[0].data, { reason: 'unreachable' });
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /unreachable at 192\.168\.178\.1/);
  assert.deepEqual(gladys.fake.transports.at(-1), {
    device_external_id: boxId,
    transport: DEVICE_TRANSPORTS.UNREACHABLE,
  });

  box.state.reachable = true;
  await monitor.refresh();
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.deepEqual(gladys.fake.transports.at(-1), {
    device_external_id: boxId,
    transport: DEVICE_TRANSPORTS.LOCAL,
  });
});

test('a wrong password is explained in the Configuration screen', async () => {
  const { gladys, monitor } = await setup();
  monitor.configure({ ...monitor.config, password: 'wrong' });
  await assert.rejects(monitor.refresh());
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /mot de passe/);
  assert.deepEqual(gladys.fake.sceneEvents, [], 'never reachable: no box_unreachable');
});

test('concurrent refreshes share one read of the box', async () => {
  const { box, monitor } = await setup();
  await Promise.all([monitor.refresh(), monitor.refresh()]);
  assert.equal(box.state.requests.filter((r) => r.fun === '15').length, 1);
});

test('the discovered devices are not re-published when nothing changed', async () => {
  const { gladys, box, monitor } = await setup();
  box.state.clients = [LAPTOP];
  await monitor.refresh();
  await monitor.refresh();
  const publications = gladys.fake.requests.filter(
    (r) => r.method === 'POST' && r.path.includes('discover'),
  );
  assert.equal(publications.length, 1);
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => d.external_id),
    buildDiscoveredDevices(gladys, monitor.snapshot, monitor.store.values()).map(
      (d) => d.external_id,
    ),
  );
});

test('start() reads at once, stop() ends the loop', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { box, monitor } = await setup();
  monitor.start();
  t.mock.timers.tick(0);
  await monitor.running;
  assert.equal(box.state.requests.filter((r) => r.fun === '15').length, 1);
  monitor.stop();
  t.mock.timers.tick(60_000);
  assert.equal(monitor.running, null);
});

test('a user logged in to the web interface is not an unreachable box', async () => {
  const { gladys, box, monitor } = await setup();
  await monitor.refresh();
  box.state.otherSession = true;
  await assert.rejects(monitor.refresh());
  assert.deepEqual(gladys.fake.sceneEvents, []);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /logged in/);

  box.state.otherSession = false;
  await monitor.refresh();
  assert.equal(gladys.fake.connectionStatus.connected, true);
});
