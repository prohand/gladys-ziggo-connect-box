import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseUrl, ConnectBoxClient, ERROR_CODES } from '../src/connectBox.js';
import { BOX_MAC, createFakeBox } from './helpers/fakeBox.js';

function clientFor(box, options = {}) {
  return new ConnectBoxClient({
    host: '192.168.178.1',
    password: 'secret',
    fetch: box.fetch,
    ...options,
  });
}

test('baseUrl accepts an address with or without scheme, and refuses the rest', () => {
  assert.equal(baseUrl('192.168.178.1'), 'http://192.168.178.1');
  assert.equal(baseUrl(' http://192.168.0.1/ '), 'http://192.168.0.1');
  assert.equal(baseUrl('box.lan:8080'), 'http://box.lan:8080');
  assert.throws(() => baseUrl('192.168.0.1/evil?x='), { code: ERROR_CODES.CONFIG });
  assert.throws(() => baseUrl(''), { code: ERROR_CODES.CONFIG });
});

test('readSnapshot logs in, reads every function, then logs out', async () => {
  const box = createFakeBox();
  box.state.clients = [
    { mac: 'AA:BB:CC:00:00:01', hostname: 'laptop', ip: '192.168.178.10' },
    { mac: 'AA:BB:CC:00:00:02', hostname: 'phone', ip: '192.168.178.11', connection: 'wifi' },
  ];
  const snapshot = await clientFor(box).readSnapshot();

  assert.equal(snapshot.system.mac, BOX_MAC);
  assert.equal(snapshot.system.online, true);
  assert.equal(snapshot.system.uptime, 2 * 86400 + 3 * 3600 + 4 * 60 + 5);
  assert.deepEqual(snapshot.temperatures, { temperature: 55, tunerTemperature: 50 });
  assert.deepEqual(snapshot.downstream, { channels: 24, locked: 24 });
  assert.deepEqual(snapshot.upstream, { channels: 4 });
  assert.deepEqual(
    snapshot.clients.map((c) => [c.mac, c.connection]),
    [
      ['aa:bb:cc:00:00:01', 'wired'],
      ['aa:bb:cc:00:00:02', 'wifi'],
    ],
  );
  // One session: login page, login, 5 getters, logout — the box is free again.
  assert.deepEqual(
    box.state.requests.map((r) => r.fun),
    [null, '15', '2', '123', '136', '10', '11', '16'],
  );
  assert.equal(box.state.loggedIn, false);
});

test('every request carries the token of the previous answer', async () => {
  const box = createFakeBox();
  await clientFor(box).readSnapshot();
  const posts = box.state.requests.filter((r) => r.body !== undefined);
  for (const request of posts) {
    assert.equal(new URLSearchParams(request.body).get('token'), request.cookie);
  }
  assert.equal(new Set(posts.map((r) => r.cookie)).size, posts.length, 'the token rotates');
});

test('the password is never sent hashed unless asked, and hashed when asked', async () => {
  const plain = createFakeBox({ hashed: true });
  await assert.rejects(clientFor(plain).readSnapshot(), { code: ERROR_CODES.AUTH });

  const hashed = createFakeBox({ hashed: true });
  const snapshot = await clientFor(hashed, { hashPassword: true }).readSnapshot();
  assert.equal(snapshot.system.mac, BOX_MAC);
});

test('a password with special characters is form-encoded', async () => {
  const box = createFakeBox({ password: 'p&ss=w0rd+%' });
  const snapshot = await clientFor(box, { password: 'p&ss=w0rd+%' }).readSnapshot();
  assert.equal(snapshot.system.mac, BOX_MAC);
});

test('a wrong password, a busy box and an unreachable box are told apart', async () => {
  const wrong = createFakeBox();
  await assert.rejects(clientFor(wrong, { password: 'nope' }).readSnapshot(), {
    code: ERROR_CODES.AUTH,
  });

  const busy = createFakeBox();
  busy.state.otherSession = true;
  await assert.rejects(clientFor(busy).readSnapshot(), { code: ERROR_CODES.ACCESS_DENIED });

  const off = createFakeBox();
  off.state.reachable = false;
  await assert.rejects(clientFor(off).readSnapshot(), { code: ERROR_CODES.UNREACHABLE });

  await assert.rejects(clientFor(createFakeBox(), { password: '' }).readSnapshot(), {
    code: ERROR_CODES.CONFIG,
  });
});

test('the password never appears in an error message', async () => {
  const box = createFakeBox();
  const err = await clientFor(box, { password: 'hunter2' })
    .readSnapshot()
    .catch((e) => e);
  assert.ok(!err.message.includes('hunter2'));
});

test('concurrent operations never interleave their sessions', async () => {
  const box = createFakeBox();
  const client = clientFor(box);
  const [a, b] = await Promise.all([client.readSnapshot(), client.readSnapshot()]);
  assert.equal(a.system.mac, BOX_MAC);
  assert.equal(b.system.mac, BOX_MAC);
  const funs = box.state.requests.map((r) => r.fun);
  assert.deepEqual(funs.slice(0, 8), funs.slice(8));
});

test('reboot sends the restart command inside a session', async () => {
  const box = createFakeBox();
  await clientFor(box).reboot();
  assert.equal(box.state.reboots, 1);
  assert.deepEqual(
    box.state.requests.map((r) => r.fun),
    [null, '15', '133'],
  );
});

test('a failed operation does not block the next one', async () => {
  const box = createFakeBox();
  const client = clientFor(box);
  box.state.reachable = false;
  await assert.rejects(client.readSnapshot());
  box.state.reachable = true;
  const snapshot = await client.readSnapshot();
  assert.equal(snapshot.system.mac, BOX_MAC);
});
