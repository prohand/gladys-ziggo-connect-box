// -----------------------------------------------------------------------------
// Local client of the Ziggo Connect Box (Compal CH7465LG firmware).
//
// The box has no public API: like the `connect-box` Python library the Home
// Assistant integration relies on, this client talks to the XML web service
// of its admin interface, on the home network only:
//
//   1. GET  /common_page/login.html     -> a `sessionToken` cookie;
//   2. POST /xml/setter.xml  fun=15     -> login with the admin password;
//   3. POST /xml/getter.xml  fun=<n>    -> one XML document per function;
//   4. POST /xml/setter.xml  fun=16     -> logout.
//
// Every answer rotates the `sessionToken`: the next request must carry the
// new one, so the requests are strictly serialized. The firmware wants
// `token` first and `fun` second in the body.
//
// The box accepts ONE admin session at a time: holding it would lock the user
// out of the web interface. Each operation therefore logs in, reads, and logs
// out (`withSession`).
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';
import { createLogger } from '@gladysassistant/integration-sdk';
import {
  parseClients,
  parseDownstream,
  parseSystemInfo,
  parseTemperature,
  parseUpstream,
} from './parsers.js';

const logger = createLogger({ name: 'connect-box' });

export const GETTER = {
  CM_SYSTEM_INFO: 2,
  DOWNSTREAM: 10,
  UPSTREAM: 11,
  LAN_CLIENTS: 123,
  TEMPERATURE: 136,
};

export const SETTER = {
  LOGIN: 15,
  LOGOUT: 16,
  REBOOT: 133,
};

const REQUEST_TIMEOUT_MS = 10_000;

export const ERROR_CODES = {
  UNREACHABLE: 'unreachable',
  AUTH: 'auth',
  ACCESS_DENIED: 'access_denied',
  SESSION: 'session',
  CONFIG: 'config',
};

export class ConnectBoxError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ConnectBoxError';
    this.code = code;
  }
}

/**
 * Base URL of the box from what the user typed (`192.168.178.1`,
 * `http://192.168.178.1/`...). Only a host name or address, with an optional
 * port, is accepted.
 * @param {string} host
 */
export function baseUrl(host) {
  const trimmed = String(host ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  if (!/^(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(:\d{1,5})?$/i.test(trimmed)) {
    throw new ConnectBoxError(ERROR_CODES.CONFIG, `Invalid box address: "${host}"`);
  }
  return `http://${trimmed}`;
}

function readCookies(response) {
  const lines =
    typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [response.headers.get('set-cookie')].filter(Boolean);
  const cookies = {};
  for (const line of lines) {
    // A merged header holds several cookies separated by commas.
    for (const part of line.split(/,(?=\s*[A-Za-z0-9_-]+=)/)) {
      const match = /^\s*([^=;\s]+)=([^;]*)/.exec(part);
      if (match) {
        cookies[match[1]] = match[2];
      }
    }
  }
  return cookies;
}

export class ConnectBoxClient {
  /**
   * @param {object} options
   * @param {string} options.host        address of the box
   * @param {string} options.password    admin password of the web interface
   * @param {boolean} [options.hashPassword] send the SHA-256 of the password (recent firmwares)
   * @param {typeof fetch} [options.fetch] injected in the tests
   * @param {number} [options.timeoutMs]
   */
  constructor({ host, password, hashPassword = false, fetch: fetchImpl, timeoutMs }) {
    this.host = host;
    this.password = password ?? '';
    this.hashPassword = hashPassword;
    this.fetch = fetchImpl ?? globalThis.fetch;
    this.timeoutMs = timeoutMs ?? REQUEST_TIMEOUT_MS;
    this.token = null;
    this.sid = null;
    this.queue = Promise.resolve();
  }

  get url() {
    return baseUrl(this.host);
  }

  headers(extra = {}) {
    const cookies = [];
    if (this.token) {
      cookies.push(`sessionToken=${this.token}`);
    }
    if (this.sid) {
      cookies.push(`SID=${this.sid}`);
    }
    return {
      'X-Requested-With': 'XMLHttpRequest',
      Referer: `${this.url}/index.html`,
      ...(cookies.length > 0 ? { Cookie: cookies.join('; ') } : {}),
      ...extra,
    };
  }

  async request(path, { method = 'GET', body } = {}) {
    let response;
    try {
      response = await this.fetch(`${this.url}${path}`, {
        method,
        body,
        redirect: 'manual',
        signal: AbortSignal.timeout(this.timeoutMs),
        headers: this.headers(
          body === undefined
            ? {}
            : { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        ),
      });
    } catch (err) {
      if (err instanceof ConnectBoxError) {
        throw err;
      }
      throw new ConnectBoxError(
        ERROR_CODES.UNREACHABLE,
        `Connect Box unreachable at ${this.host}: ${err.message}`,
      );
    }
    const token = readCookies(response).sessionToken;
    if (token) {
      this.token = token;
    }
    const text = await response.text();
    return { status: response.status, location: response.headers.get('location') ?? '', text };
  }

  passwordValue() {
    return this.hashPassword
      ? createHash('sha256').update(this.password, 'utf8').digest('hex')
      : this.password;
  }

  async login() {
    if (!this.password) {
      throw new ConnectBoxError(ERROR_CODES.CONFIG, 'The admin password of the box is not set');
    }
    this.token = null;
    this.sid = null;
    await this.request('/common_page/login.html');
    if (!this.token) {
      throw new ConnectBoxError(
        ERROR_CODES.UNREACHABLE,
        'The box answered without a session token: is it a Connect Box?',
      );
    }
    const body = `token=${encodeURIComponent(this.token)}&fun=${SETTER.LOGIN}&Username=NULL&Password=${encodeURIComponent(this.passwordValue())}`;
    const { status, location, text } = await this.request('/xml/setter.xml', {
      method: 'POST',
      body,
    });
    if (status !== 200) {
      if (/access-denied/i.test(location)) {
        throw new ConnectBoxError(
          ERROR_CODES.ACCESS_DENIED,
          'Access denied: someone is already logged in to the box web interface',
        );
      }
      throw new ConnectBoxError(ERROR_CODES.AUTH, `Login refused by the box (HTTP ${status})`);
    }
    if (/idloginincorrect|incorrect/i.test(text)) {
      throw new ConnectBoxError(ERROR_CODES.AUTH, 'Wrong admin password');
    }
    const sid = /SID=([^;\s]+)/.exec(text);
    this.sid = sid ? sid[1] : null;
    logger.debug('Logged in to the Connect Box');
  }

  async logout() {
    if (!this.token) {
      return;
    }
    try {
      await this.request('/xml/setter.xml', {
        method: 'POST',
        body: `token=${encodeURIComponent(this.token)}&fun=${SETTER.LOGOUT}`,
      });
    } finally {
      this.token = null;
      this.sid = null;
    }
  }

  async getter(fun) {
    const { status, text } = await this.request('/xml/getter.xml', {
      method: 'POST',
      body: `token=${encodeURIComponent(this.token ?? '')}&fun=${fun}`,
    });
    if (status !== 200 || !text.trim().startsWith('<')) {
      throw new ConnectBoxError(
        ERROR_CODES.SESSION,
        `The box refused the request fun=${fun} (HTTP ${status})`,
      );
    }
    return text;
  }

  async setter(fun) {
    const { status } = await this.request('/xml/setter.xml', {
      method: 'POST',
      body: `token=${encodeURIComponent(this.token ?? '')}&fun=${fun}`,
    });
    if (status !== 200) {
      throw new ConnectBoxError(
        ERROR_CODES.SESSION,
        `The box refused the command fun=${fun} (HTTP ${status})`,
      );
    }
  }

  /**
   * Run `operation` inside one admin session (login → operation → logout),
   * after the operations already queued: the token rotates on every answer,
   * two sessions can never interleave.
   * @template T
   * @param {(client: ConnectBoxClient) => Promise<T>} operation
   * @param {{ logout?: boolean }} [options]
   * @returns {Promise<T>}
   */
  withSession(operation, { logout = true } = {}) {
    const run = async () => {
      await this.login();
      try {
        return await operation(this);
      } finally {
        if (logout) {
          await this.logout().catch((err) => logger.debug(`Logout failed: ${err.message}`));
        } else {
          this.token = null;
          this.sid = null;
        }
      }
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }

  /**
   * Read everything the integration shows, in one session.
   */
  readSnapshot() {
    return this.withSession(async () => {
      const system = parseSystemInfo(await this.getter(GETTER.CM_SYSTEM_INFO));
      const clients = parseClients(await this.getter(GETTER.LAN_CLIENTS));
      const temperatures = parseTemperature(await this.getter(GETTER.TEMPERATURE));
      const downstream = parseDownstream(await this.getter(GETTER.DOWNSTREAM));
      const upstream = parseUpstream(await this.getter(GETTER.UPSTREAM));
      return { system, clients, temperatures, downstream, upstream };
    });
  }

  /**
   * Ask the box to restart. It drops the session at once: no logout.
   */
  reboot() {
    return this.withSession(() => this.setter(SETTER.REBOOT), { logout: false });
  }
}
