// -----------------------------------------------------------------------------
// Persistent memory of the clients ever seen on the network, so the
// `new_client_detected` trigger survives a restart of the integration.
//
// The container rootfs is read-only: the file lives in /data, the one writable
// volume (DATA_DIR overrides it, for the tests and local runs).
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'store' });

export const DEFAULT_DATA_DIR = process.env.DATA_DIR || '/data';

const FILE_NAME = 'known-clients.json';

export class KnownClientsStore {
  /**
   * @param {string} [dataDir]
   */
  constructor(dataDir = DEFAULT_DATA_DIR) {
    this.file = path.join(dataDir, FILE_NAME);
    this.clients = new Map();
    // false until a list was loaded or saved: on the very first run, the
    // clients already on the network are learnt silently.
    this.initialized = false;
  }

  async load() {
    try {
      const content = JSON.parse(await readFile(this.file, 'utf8'));
      for (const client of content.clients ?? []) {
        if (typeof client?.mac === 'string') {
          this.clients.set(client.mac, client);
        }
      }
      this.initialized = true;
    } catch (err) {
      if (err.code !== 'ENOENT') {
        logger.warn(`Cannot read ${this.file}, starting with an empty list: ${err.message}`);
      }
    }
    return this;
  }

  has(mac) {
    return this.clients.has(mac);
  }

  values() {
    return this.clients.values();
  }

  /**
   * Remember (or refresh) clients. Resolves the MAC addresses that were
   * unknown before.
   * @param {Array<{ mac: string, hostname: string|null }>} clients
   */
  async remember(clients) {
    const added = [];
    let changed = false;
    for (const client of clients) {
      const previous = this.clients.get(client.mac);
      if (!previous) {
        added.push(client.mac);
      }
      const hostname = client.hostname ?? previous?.hostname ?? null;
      if (!previous || previous.hostname !== hostname) {
        this.clients.set(client.mac, { mac: client.mac, hostname });
        changed = true;
      }
    }
    if (changed || !this.initialized) {
      await this.save();
    }
    this.initialized = true;
    return added;
  }

  async save() {
    try {
      await mkdir(path.dirname(this.file), { recursive: true });
      const temporary = `${this.file}.tmp`;
      await writeFile(temporary, JSON.stringify({ clients: [...this.clients.values()] }, null, 2));
      await rename(temporary, this.file);
    } catch (err) {
      logger.warn(`Cannot write ${this.file}: ${err.message}`);
    }
  }
}
