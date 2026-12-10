import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { BOX_STATUS_ACTIONS, BOX_STATUS_WIDGET, formatUptime, WIDGETS } from '../src/widgets.js';
import { LAPTOP, PHONE, setup } from './helpers/setup.js';

const widget = WIDGETS[BOX_STATUS_WIDGET];

test('the widget shows the box state, within the vocabulary and the budget', async () => {
  const { box, monitor } = await setup();
  box.state.clients = [LAPTOP, PHONE];
  await monitor.refresh();
  const content = await widget.get(monitor, { settings: {}, language: 'fr', units: 'metric' });

  assert.deepEqual(validateWidgetContent(content), []);
  const [devices, temperature, uptime] = content.components;
  assert.equal(devices.value, 2);
  assert.deepEqual([temperature.value, temperature.unit], [55, '°C']);
  assert.equal(uptime.value, '2d 3h');
  const list = content.components.find((c) => c.type === 'card-list');
  assert.deepEqual(
    list.items.map((i) => i.title),
    ['laptop', 'phone'],
  );
  const buttons = content.components.filter((c) => c.type === 'button');
  assert.deepEqual(
    buttons.map((b) => [b.action.key, b.action.confirm ?? false]),
    [
      [BOX_STATUS_ACTIONS.REFRESH, false],
      [BOX_STATUS_ACTIONS.REBOOT, true],
    ],
  );
});

test('the widget converts the temperature for the US unit system', async () => {
  const { monitor } = await setup();
  await monitor.refresh();
  const content = await widget.get(monitor, { settings: {}, language: 'en', units: 'us' });
  assert.deepEqual([content.components[1].value, content.components[1].unit], [131, '°F']);
});

test('the widget says why the box cannot be read before the first read', async () => {
  const { box, monitor } = await setup();
  const waiting = await widget.get(monitor, { settings: {}, language: 'en', units: 'metric' });
  assert.deepEqual(validateWidgetContent(waiting), []);
  assert.match(waiting.components[0].text.en, /Waiting/);

  box.state.reachable = false;
  await monitor.refresh().catch(() => {});
  const failed = await widget.get(monitor, { settings: {}, language: 'en', units: 'metric' });
  assert.deepEqual(validateWidgetContent(failed), []);
  assert.match(failed.components[0].text.en, /unreachable/);
});

test('the widget keeps the last read and flags an unreachable box', async () => {
  const { box, monitor } = await setup();
  await monitor.refresh();
  box.state.reachable = false;
  await monitor.refresh().catch(() => {});
  const content = await widget.get(monitor, { settings: {}, language: 'en', units: 'metric' });
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(status.items.some((item) => item.value.en === 'Unreachable'));
});

test('the widget buttons refresh and restart the box', async () => {
  const { box, monitor } = await setup();
  box.state.clients = [LAPTOP];
  const toast = await widget.action(monitor, { actionKey: BOX_STATUS_ACTIONS.REFRESH });
  assert.equal(toast.en, '1 device(s) on the network');
  await widget.action(monitor, { actionKey: BOX_STATUS_ACTIONS.REBOOT });
  assert.equal(box.state.reboots, 1);
  await assert.rejects(widget.action(monitor, { actionKey: 'nope' }));
});

test('formatUptime stays short', () => {
  assert.equal(formatUptime(3 * 86400 + 4 * 3600), '3d 4h');
  assert.equal(formatUptime(5 * 3600 + 12 * 60), '5h 12m');
  assert.equal(formatUptime(480), '8m');
  assert.equal(formatUptime(null), '-');
});
