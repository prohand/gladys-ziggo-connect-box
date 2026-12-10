import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ConnectBoxClient } from '../src/connectBox.js';
import { createApp } from '../src/app.js';
import { createFakeBox } from './helpers/fakeBox.js';
import { LAPTOP, temporaryStore } from './helpers/setup.js';

async function start(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const box = createFakeBox();
  box.state.clients = [LAPTOP];
  const gladys = createFakeGladys({ config: { host: '192.168.178.1', password: 'secret' } });
  const monitor = createApp(gladys, {
    store: await temporaryStore(),
    createClient: (cfg) =>
      new ConnectBoxClient({ host: cfg.host, password: cfg.password, fetch: box.fetch }),
  });
  await gladys.connect();
  t.mock.timers.tick(0);
  await monitor.running;
  return { box, gladys, monitor };
}

test('on connection the box is read and its devices published', async (t) => {
  const { gladys, monitor } = await start(t);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => d.name),
    ['Ziggo Connect Box', 'laptop'],
  );
  monitor.stop();
});

test('the handlers of the manifest are wired', async (t) => {
  const { box, gladys, monitor } = await start(t);
  const laptop = gladys.externalIds('client', 'aabbcc000001').device;

  const check = await gladys.fake.sceneAction('check_client', { device: laptop });
  assert.deepEqual(check, {
    success: true,
    data: { outputs: { connected: true, name: 'laptop', ip: '192.168.178.10' } },
  });

  const widget = await gladys.fake.widgetGet('box_status', { settings: {}, language: 'en' });
  assert.equal(widget.success, true);

  const action = await gladys.fake.action('test_connection', {});
  assert.equal(action.success, true);

  const scan = await gladys.fake.scanRequest();
  assert.equal(scan, undefined);
  assert.equal(gladys.fake.discoveredDevices.length, 2);

  const reboot = await gladys.fake.widgetAction('box_status', 'reboot', {}, { settings: {} });
  assert.equal(reboot.success, true);
  assert.equal(box.state.reboots, 1);
  monitor.stop();
});

test('a created device gets its state at once', async (t) => {
  const { gladys, monitor } = await start(t);
  const laptop = gladys.fake.discoveredDevices.find((d) => d.name === 'laptop');
  await gladys.fake.deviceCreated(laptop);
  assert.equal(gladys.fake.lastState(`${laptop.external_id}:presence`), 1);
  monitor.stop();
});

test('a new configuration is applied at once', async (t) => {
  const { box, gladys, monitor } = await start(t);
  await gladys.fake.configUpdated({ host: '192.168.178.1', password: 'wrong' });
  t.mock.timers.tick(0);
  await monitor.running?.catch(() => {});
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.equal(box.state.loggedIn, false);
  monitor.stop();
});
