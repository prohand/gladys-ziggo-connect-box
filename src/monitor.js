// -----------------------------------------------------------------------------
// The monitor: reads the box every `scan_interval` seconds and turns each
// read into what Gladys needs.
//
//   - the discovered devices (the box, the clients ever seen), re-published
//     when a new client shows up;
//   - the states of the devices the user created (publishChangedStates: only
//     what changed, with a heartbeat);
//   - the scene events, one per transition: a client connected or left (after
//     `consider_home` seconds unseen, like the Home Assistant device
//     tracker), a never-seen client joined, the Internet access changed, the
//     box became unreachable;
//   - the connection status of the Configuration screen and the transport
//     badge of the box device.
//
// The integration drives the reads with its own timer rather than Gladys'
// polling: the client presence and the scene events must be followed even
// for the devices the user did not create.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { ConnectBoxClient, ERROR_CODES } from './connectBox.js';
import {
  boxIds,
  boxStates,
  buildDiscoveredDevices,
  clientIds,
  clientName,
  clientPresenceState,
  macFromClientExternalId,
} from './devices/index.js';
import { errorMessage } from './i18n.js';
import { KnownClientsStore } from './store.js';

const logger = createLogger({ name: 'monitor' });

// Keys of the manifest `scene_triggers`: never rename them.
export const SCENE_TRIGGERS = {
  CLIENT_CONNECTED: 'client_connected',
  CLIENT_DISCONNECTED: 'client_disconnected',
  NEW_CLIENT: 'new_client_detected',
  INTERNET_STATUS: 'internet_status_changed',
  BOX_UNREACHABLE: 'box_unreachable',
};

// Re-send an unchanged value every 30 minutes, so it stays recently dated.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

export class BoxMonitor {
  /**
   * @param {object} options
   * @param {object} options.gladys SDK client
   * @param {KnownClientsStore} [options.store]
   * @param {(config: object) => ConnectBoxClient} [options.createClient]
   * @param {() => number} [options.now]
   * @param {(widgetKey?: string) => void} [options.onChange] content changed (widget nudge)
   */
  constructor({ gladys, store, createClient, now, onChange }) {
    this.gladys = gladys;
    this.store = store ?? new KnownClientsStore();
    this.createClient =
      createClient ??
      ((config) =>
        new ConnectBoxClient({
          host: config.host,
          password: config.password,
          hashPassword: config.hash_password,
        }));
    this.now = now ?? Date.now;
    this.onChange = onChange ?? (() => {});
    this.config = null;
    this.client = null;
    this.snapshot = null;
    this.lastReadAt = null;
    this.error = null;
    this.reachable = null;
    // Code of the error last shown in the Configuration screen, null once
    // the connection is reported OK, undefined before any report.
    this.statusCode = undefined;
    this.online = null;
    // mac -> { client, lastSeen }: the clients considered connected.
    this.present = new Map();
    this.presenceInitialized = false;
    this.discoverySignature = null;
    this.timer = null;
    this.running = null;
  }

  configure(config) {
    this.config = config;
    this.client = this.createClient(config);
    // A new address or password: report the next outcome, whatever it is.
    this.reachable = null;
    this.statusCode = undefined;
  }

  start() {
    this.stop();
    // A loop started before a stop() must not re-arm itself.
    const generation = (this.generation = (this.generation ?? 0) + 1);
    const loop = async () => {
      await this.refresh().catch(() => {});
      if (this.generation === generation) {
        this.timer = setTimeout(loop, this.config.scan_interval * 1000);
      }
    };
    this.timer = setTimeout(loop, 0);
  }

  stop() {
    this.generation = (this.generation ?? 0) + 1;
    if (this.timer !== null) {
      clearTimeout(this.timer);
    }
    this.timer = null;
  }

  /**
   * Read the box now (a read already running is shared). Resolves the
   * summary of the read; rejects when the box cannot be read.
   */
  refresh() {
    if (!this.running) {
      this.running = this.readOnce().finally(() => {
        this.running = null;
      });
    }
    return this.running;
  }

  async readOnce() {
    let snapshot;
    try {
      snapshot = await this.client.readSnapshot();
    } catch (err) {
      await this.handleFailure(err);
      throw err;
    }
    await this.handleSnapshot(snapshot);
    return this.summary();
  }

  /** Clients considered connected, sorted by name. */
  presentClients() {
    return [...this.present.values()]
      .map((entry) => entry.client)
      .sort((a, b) => clientName(a).localeCompare(clientName(b)));
  }

  summary() {
    return {
      reachable: this.reachable === true,
      online: this.online,
      connectedClients: this.present.size,
    };
  }

  /**
   * What the integration knows about one client, from its MAC address.
   * @param {string} mac
   */
  clientStatus(mac) {
    const entry = this.present.get(mac);
    const known = entry?.client ?? this.store.clients.get(mac) ?? { mac, hostname: null };
    return {
      connected: Boolean(entry),
      name: clientName(known),
      ip: entry?.client.ip ?? null,
      connection: entry?.client.connection ?? null,
    };
  }

  /**
   * Discovery payload: the box and every client ever seen.
   */
  discoveredDevices() {
    return buildDiscoveredDevices(this.gladys, this.snapshot, this.store.values());
  }

  async publishDiscoveredDevices({ force = false } = {}) {
    const devices = this.discoveredDevices();
    const signature = JSON.stringify(devices.map((d) => [d.external_id, d.name]));
    if (!force && signature === this.discoverySignature) {
      return;
    }
    await this.gladys.publishDiscoveredDevices(devices);
    this.discoverySignature = signature;
  }

  /**
   * Publish the states of the devices the user created (Gladys drops the
   * others anyway).
   */
  async publishStates() {
    if (!this.snapshot) {
      return;
    }
    const created = new Set((this.gladys.devices ?? []).map((device) => device.external_id));
    const states = [];
    const box = boxIds(this.gladys, this.snapshot.system);
    if (box && created.has(box.device)) {
      states.push(...boxStates(this.gladys, this.snapshot, this.presentClients()));
    }
    for (const externalId of created) {
      const mac = macFromClientExternalId(this.gladys, externalId);
      if (mac && clientIds(this.gladys, mac).device === externalId) {
        states.push(clientPresenceState(this.gladys, mac, this.present.has(mac)));
      }
    }
    if (states.length > 0) {
      await this.gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    }
  }

  async publishBoxTransport(transport) {
    const box = this.snapshot && boxIds(this.gladys, this.snapshot.system);
    const created = (this.gladys.devices ?? []).some((d) => d.external_id === box?.device);
    if (box && created) {
      await this.gladys.publishTransports([{ external_id: box.device, transport }]);
    }
  }

  async handleSnapshot(snapshot) {
    const now = this.now();
    const wasReachable = this.reachable;
    const events = [];
    this.snapshot = snapshot;
    this.lastReadAt = now;
    this.error = null;
    this.reachable = true;

    // Presence, debounced by consider_home.
    const seen = new Set();
    for (const client of snapshot.clients) {
      seen.add(client.mac);
      const previous = this.present.get(client.mac);
      const merged = { ...client, hostname: client.hostname ?? previous?.client.hostname ?? null };
      this.present.set(client.mac, { client: merged, lastSeen: now });
      if (!previous && this.presenceInitialized) {
        events.push([SCENE_TRIGGERS.CLIENT_CONNECTED, this.clientEventData(merged)]);
      }
    }
    for (const [mac, entry] of this.present) {
      if (!seen.has(mac) && now - entry.lastSeen >= this.config.consider_home * 1000) {
        this.present.delete(mac);
        events.push([SCENE_TRIGGERS.CLIENT_DISCONNECTED, this.clientEventData(entry.client)]);
      }
    }
    this.presenceInitialized = true;

    // Clients never seen before (the very first list is learnt silently).
    const storeWasInitialized = this.store.initialized;
    const added = await this.store.remember(snapshot.clients);
    if (storeWasInitialized) {
      for (const mac of added) {
        events.push([
          SCENE_TRIGGERS.NEW_CLIENT,
          this.clientEventData(this.present.get(mac).client),
        ]);
      }
    }

    // Internet access of the modem.
    const online = snapshot.system?.online ?? null;
    if (online !== null) {
      if (this.online !== null && online !== this.online) {
        events.push([SCENE_TRIGGERS.INTERNET_STATUS, { status: online ? 'online' : 'offline' }]);
      }
      this.online = online;
    }

    await this.publishDiscoveredDevices();
    await this.publishStates();
    const statusChanged = this.statusCode !== null;
    if (statusChanged) {
      await this.gladys.setConnectionStatus(true);
      this.statusCode = null;
    }
    if (wasReachable !== true) {
      await this.publishBoxTransport(DEVICE_TRANSPORTS.LOCAL);
    }
    await this.publishEvents(events);
    // Something the widget shows changed: no need to wait for its TTL.
    if (events.length > 0 || wasReachable !== true || statusChanged) {
      this.onChange();
    }
  }

  async handleFailure(err) {
    this.error = err;
    logger.warn(`Cannot read the Connect Box: ${err.message}`);
    const statusChanged = this.statusCode !== err.code;
    if (statusChanged) {
      this.statusCode = err.code;
      await this.gladys
        .setConnectionStatus(false, errorMessage(err, this.config.host))
        .catch((e) => logger.error('Cannot report the connection status', e));
    }
    // The user being logged in to the web interface holds the only admin
    // session: the box is up, it just cannot be read for a moment.
    if (err.code === ERROR_CODES.ACCESS_DENIED) {
      if (statusChanged) {
        this.onChange();
      }
      return;
    }
    const wasReachable = this.reachable;
    this.reachable = false;
    if (wasReachable === true) {
      await this.publishBoxTransport(DEVICE_TRANSPORTS.UNREACHABLE).catch((e) =>
        logger.error('Cannot publish the transport', e),
      );
      await this.publishEvents([
        [SCENE_TRIGGERS.BOX_UNREACHABLE, { reason: err.code ?? ERROR_CODES.UNREACHABLE }],
      ]);
    }
    if (wasReachable !== false || statusChanged) {
      this.onChange();
    }
  }

  clientEventData(client) {
    return {
      device: clientIds(this.gladys, client.mac).device,
      name: clientName(client),
      mac: client.mac,
      ip: client.ip ?? null,
      connection: client.connection ?? null,
    };
  }

  async publishEvents(events) {
    for (const [key, data] of events) {
      try {
        await this.gladys.publishSceneEvent(key, data);
      } catch (err) {
        logger.error(`Cannot publish the scene event ${key}`, err);
      }
    }
  }
}
