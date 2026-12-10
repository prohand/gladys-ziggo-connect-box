import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, normalizeConfig } from '../src/config.js';

test('normalizeConfig applies the defaults', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
  assert.deepEqual(normalizeConfig({ host: '   ' }), DEFAULT_CONFIG);
});

test('normalizeConfig fixes the types and the bounds', () => {
  const config = normalizeConfig({
    host: ' 192.168.0.1 ',
    password: 'secret',
    hash_password: 'true',
    scan_interval: '5',
    consider_home: '99999',
  });
  assert.deepEqual(config, {
    host: '192.168.0.1',
    password: 'secret',
    hash_password: true,
    scan_interval: 30,
    consider_home: 3600,
  });
  assert.equal(normalizeConfig({ scan_interval: 'abc' }).scan_interval, 60);
});
