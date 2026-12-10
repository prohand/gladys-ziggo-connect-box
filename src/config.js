// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys from the `config_schema` of
// `gladys-assistant-integration.json`; this module only applies the defaults
// and normalizes the types, so the rest of the code never sees `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay equal to the `default` values of the manifest
// `config_schema` (checked by test/manifest.test.js).
export const DEFAULT_CONFIG = {
  // Address of a Ziggo Connect Box on the home network.
  host: '192.168.178.1',
  password: '',
  // Recent firmwares expect the SHA-256 of the password instead of the
  // password itself.
  hash_password: false,
  // Seconds between two reads of the box.
  scan_interval: 60,
  // Seconds a client may stay unseen before it is considered gone (Wi-Fi
  // phones sleep and drop off for a moment): the Home Assistant device
  // tracker's `consider_home`.
  consider_home: 180,
};

const LIMITS = {
  scan_interval: [30, 3600],
  consider_home: [0, 3600],
};

function boundedNumber(raw, key) {
  const value = Number(raw ?? DEFAULT_CONFIG[key]);
  if (!Number.isFinite(value)) {
    return DEFAULT_CONFIG[key];
  }
  const [min, max] = LIMITS[key];
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const host = typeof raw.host === 'string' && raw.host.trim() ? raw.host.trim() : null;
  return {
    host: host ?? DEFAULT_CONFIG.host,
    password: typeof raw.password === 'string' ? raw.password : DEFAULT_CONFIG.password,
    hash_password: raw.hash_password === true || raw.hash_password === 'true',
    scan_interval: boundedNumber(raw.scan_interval, 'scan_interval'),
    consider_home: boundedNumber(raw.consider_home, 'consider_home'),
  };
}
