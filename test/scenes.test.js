import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { ACTIONS } from '../src/actions.js';
import { LAPTOP, PHONE, setup } from './helpers/setup.js';

test('refresh_box reads the box and outputs the client count and the Internet access', async () => {
  const { box, monitor } = await setup();
  box.state.clients = [LAPTOP, PHONE];
  assert.deepEqual(await SCENE_ACTIONS.refresh_box(monitor, { fields: {} }), {
    connected_clients: 2,
    online: true,
  });
});

test('refresh_box fails when the box cannot be read', async () => {
  const { box, monitor } = await setup();
  box.state.reachable = false;
  await assert.rejects(SCENE_ACTIONS.refresh_box(monitor, { fields: {} }));
});

test('check_client tells whether a network device is connected', async () => {
  const { gladys, box, monitor } = await setup();
  box.state.clients = [PHONE];
  await monitor.refresh();
  const phone = gladys.externalIds('client', 'aabbcc000002').device;
  const laptop = gladys.externalIds('client', 'aabbcc000001').device;

  assert.deepEqual(await SCENE_ACTIONS.check_client(monitor, { fields: { device: phone } }), {
    connected: true,
    name: 'phone',
    ip: '192.168.178.11',
  });
  assert.deepEqual(await SCENE_ACTIONS.check_client(monitor, { fields: { device: laptop } }), {
    connected: false,
    name: 'AA:BB:CC:00:00:01',
    ip: '',
  });
  const boxId = gladys.externalIds('box', '38437daabbcc').device;
  await assert.rejects(SCENE_ACTIONS.check_client(monitor, { fields: { device: boxId } }));
});

test('reboot_box restarts the box', async () => {
  const { box, monitor } = await setup();
  assert.deepEqual(await SCENE_ACTIONS.reboot_box(monitor, { fields: {} }), { requested: true });
  assert.equal(box.state.reboots, 1);
});

test('the test_connection action reports the box, or why it cannot be read', async () => {
  const { box, monitor } = await setup();
  box.state.clients = [LAPTOP];
  const message = await ACTIONS.test_connection(monitor, { fields: {} });
  assert.match(message.en, /Connected to the Connect Box \(5\.01\): 1 device/);
  assert.deepEqual(Object.keys(message), ['en', 'fr', 'de', 'es']);

  box.state.otherSession = true;
  await assert.rejects(ACTIONS.test_connection(monitor, { fields: {} }), /logged in/);
});

test('the reboot action restarts the box', async () => {
  const { box, monitor } = await setup();
  const message = await ACTIONS.reboot(monitor, { fields: {} });
  assert.match(message.fr, /redémarre/);
  assert.equal(box.state.reboots, 1);
});
