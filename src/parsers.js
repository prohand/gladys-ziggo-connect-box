// -----------------------------------------------------------------------------
// Parsers of the Connect Box XML answers (Compal CH7465LG firmware), one per
// `getter.xml` function. Same fields as the `connect-box` Python library the
// Home Assistant "UPC Connect Box" integration relies on.
// -----------------------------------------------------------------------------

import { xmlBlocks, xmlNumber, xmlText } from './xml.js';

const MAC_PATTERN = /^[0-9a-f]{2}([:-]?)[0-9a-f]{2}(?:\1[0-9a-f]{2}){4}$/i;

/**
 * Canonical form of a MAC address (`aa:bb:cc:dd:ee:ff`), or `null` when the
 * text is not one.
 * @param {string | null | undefined} text
 */
export function normalizeMac(text) {
  if (typeof text !== 'string') {
    return null;
  }
  const trimmed = text.trim();
  if (!MAC_PATTERN.test(trimmed)) {
    return null;
  }
  const hex = trimmed.replace(/[:-]/g, '').toLowerCase();
  return hex.match(/.{2}/g).join(':');
}

// The box reports its temperatures in Fahrenheit.
function fahrenheitToCelsius(value) {
  return value === null ? null : Math.round(((value - 32) * 5 * 10) / 9) / 10;
}

function parseClient(block, connection) {
  const mac = normalizeMac(xmlText(block, 'MACAddr'));
  if (!mac) {
    return null;
  }
  const hostname = xmlText(block, 'hostname');
  const ip = (xmlText(block, 'IPv4Addr') ?? '').split('/')[0];
  return {
    mac,
    hostname: hostname && hostname.toLowerCase() !== 'unknown' ? hostname : null,
    ip: ip || null,
    connection,
    interface: xmlText(block, 'interface') || null,
    speed: xmlNumber(block, 'speed'),
  };
}

/**
 * fun=123 (LanUserTable): the clients connected to the box, wired
 * (`<Ethernet>`) and wireless (`<WIFI>`). One entry per MAC address.
 * @param {string} xml
 * @returns {Array<{ mac: string, hostname: string|null, ip: string|null, connection: 'wired'|'wifi'|'unknown', interface: string|null, speed: number|null }>}
 */
export function parseClients(xml) {
  const sections = [
    ...xmlBlocks(xml, 'Ethernet').map((section) => ['wired', section]),
    ...xmlBlocks(xml, 'WIFI').map((section) => ['wifi', section]),
  ];
  if (sections.length === 0) {
    // Some firmwares list the clients without the grouping elements.
    sections.push(['unknown', xml]);
  }
  const clients = new Map();
  for (const [connection, section] of sections) {
    for (const block of xmlBlocks(section, 'clientinfo')) {
      const client = parseClient(block, connection);
      if (client && !clients.has(client.mac)) {
        clients.set(client.mac, client);
      }
    }
  }
  return [...clients.values()];
}

/**
 * fun=136 (cm_state): temperatures of the box and of its tuner, in °C.
 * @param {string} xml
 */
export function parseTemperature(xml) {
  return {
    temperature: fahrenheitToCelsius(xmlNumber(xml, 'Temperature')),
    tunerTemperature: fahrenheitToCelsius(xmlNumber(xml, 'TunnerTemperature')),
  };
}

/**
 * Uptime text of the box (`12day(s)3h:45m:10s`) in seconds, `null` when the
 * format is unknown.
 * @param {string | null} text
 */
export function parseUptime(text) {
  const match = /^(\d+)\s*day(?:\(s\))?\s*(\d+)h?:(\d+)m?:(\d+)s?$/i.exec((text ?? '').trim());
  if (!match) {
    return null;
  }
  const [days, hours, minutes, seconds] = match.slice(1).map(Number);
  return ((days * 24 + hours) * 60 + minutes) * 60 + seconds;
}

/**
 * fun=2 (cm_system_info): identity and state of the cable modem.
 * @param {string} xml
 */
export function parseSystemInfo(xml) {
  const networkAccess = xmlText(xml, 'cm_network_access');
  return {
    mac: normalizeMac(xmlText(xml, 'cm_mac_addr')),
    serial: xmlText(xml, 'cm_serial_number') || null,
    hardwareVersion: xmlText(xml, 'cm_hardware_version') || null,
    docsisMode: xmlText(xml, 'cm_docsis_mode') || null,
    networkAccess: networkAccess || null,
    // "Allowed" when the operator lets the modem reach the Internet.
    online: networkAccess === null ? null : networkAccess.toLowerCase() === 'allowed',
    uptime: parseUptime(xmlText(xml, 'cm_system_uptime')),
  };
}

/**
 * fun=10 (downstream_table): the downstream channels, and how many of them
 * are locked (a channel the modem actually receives).
 * @param {string} xml
 */
export function parseDownstream(xml) {
  const channels = xmlBlocks(xml, 'downstream');
  const locked = channels.filter((channel) => {
    const flag = xmlText(channel, 'IsQamLocked');
    return flag === null || flag === '1';
  });
  return { channels: channels.length, locked: locked.length };
}

/**
 * fun=11 (upstream_table): the number of upstream channels.
 * @param {string} xml
 */
export function parseUpstream(xml) {
  return { channels: xmlBlocks(xml, 'upstream').length };
}
