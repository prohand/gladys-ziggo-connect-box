import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ConnectBoxClient } from '../../src/connectBox.js';
import { normalizeConfig } from '../../src/config.js';
import { BoxMonitor } from '../../src/monitor.js';
import { KnownClientsStore } from '../../src/store.js';
import { createFakeBox } from './fakeBox.js';

export const CONFIG = normalizeConfig({ password: 'secret', consider_home: 120 });

export async function temporaryStore() {
  return new KnownClientsStore(await mkdtemp(path.join(tmpdir(), 'ziggo-test-')));
}

/**
 * A monitor wired to the SDK's fake Gladys and an in-memory box, with a
 * controllable clock.
 */
export async function setup({ config = CONFIG, box = createFakeBox(), gladysOptions } = {}) {
  const gladys = createFakeGladys(gladysOptions);
  const clock = { now: 1_000_000 };
  const changes = [];
  const store = await temporaryStore();
  const monitor = new BoxMonitor({
    gladys,
    store,
    now: () => clock.now,
    onChange: () => changes.push(clock.now),
    createClient: (cfg) =>
      new ConnectBoxClient({
        host: cfg.host,
        password: cfg.password,
        hashPassword: cfg.hash_password,
        fetch: box.fetch,
      }),
  });
  monitor.configure(config);
  return { gladys, box, clock, monitor, store, changes };
}

export const LAPTOP = { mac: 'AA:BB:CC:00:00:01', hostname: 'laptop', ip: '192.168.178.10' };
export const PHONE = {
  mac: 'AA:BB:CC:00:00:02',
  hostname: 'phone',
  ip: '192.168.178.11',
  connection: 'wifi',
};
export const STRANGER = { mac: 'DE:AD:BE:EF:00:03', hostname: null, ip: '192.168.178.66' };
