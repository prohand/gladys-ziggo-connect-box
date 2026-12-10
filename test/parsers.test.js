import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeMac,
  parseClients,
  parseDownstream,
  parseSystemInfo,
  parseTemperature,
  parseUpstream,
  parseUptime,
} from '../src/parsers.js';
import { xmlText } from '../src/xml.js';

test('normalizeMac accepts the usual notations and refuses the rest', () => {
  assert.equal(normalizeMac('AA:BB:CC:DD:EE:FF'), 'aa:bb:cc:dd:ee:ff');
  assert.equal(normalizeMac('aa-bb-cc-dd-ee-ff'), 'aa:bb:cc:dd:ee:ff');
  assert.equal(normalizeMac('aabbccddeeff'), 'aa:bb:cc:dd:ee:ff');
  assert.equal(normalizeMac('aa:bb-cc:dd:ee:ff'), null);
  assert.equal(normalizeMac('not a mac'), null);
  assert.equal(normalizeMac(null), null);
});

test('xmlText matches tags exactly and decodes entities', () => {
  const xml =
    '<a><TunnerTemperature>1</TunnerTemperature><Temperature>2</Temperature><n>Tom &amp; Jerry&#39;s</n><e/></a>';
  assert.equal(xmlText(xml, 'Temperature'), '2');
  assert.equal(xmlText(xml, 'n'), "Tom & Jerry's");
  assert.equal(xmlText(xml, 'e'), '');
  assert.equal(xmlText(xml, 'missing'), null);
});

test('parseClients reads the wired and Wi-Fi clients of the LanUserTable', () => {
  const xml = `<?xml version="1.0" encoding="utf-8"?><LanUserTable>
    <Ethernet><clientinfo><index>0</index><interface>Ethernet 1</interface><IPv4Addr>192.168.178.20/24</IPv4Addr><hostname>NAS</hostname><MACAddr>00:11:32:AA:BB:01</MACAddr><leaseTime>00:23:59:30</leaseTime><speed>1000</speed></clientinfo></Ethernet>
    <WIFI><clientinfo><index>1</index><interface>Ziggo-5G</interface><IPv4Addr>192.168.178.21/24</IPv4Addr><hostname>unknown</hostname><MACAddr>F0:99:BF:00:00:02</MACAddr><speed>866</speed></clientinfo>
    <clientinfo><MACAddr>garbage</MACAddr></clientinfo></WIFI>
    <totalClient>2</totalClient></LanUserTable>`;
  assert.deepEqual(parseClients(xml), [
    {
      mac: '00:11:32:aa:bb:01',
      hostname: 'NAS',
      ip: '192.168.178.20',
      connection: 'wired',
      interface: 'Ethernet 1',
      speed: 1000,
    },
    {
      mac: 'f0:99:bf:00:00:02',
      hostname: null,
      ip: '192.168.178.21',
      connection: 'wifi',
      interface: 'Ziggo-5G',
      speed: 866,
    },
  ]);
});

test('parseClients falls back to bare clientinfo elements', () => {
  const xml =
    '<LanUserTable><clientinfo><MACAddr>00:11:22:33:44:55</MACAddr><IPv4Addr>10.0.0.2</IPv4Addr></clientinfo></LanUserTable>';
  const [client] = parseClients(xml);
  assert.equal(client.connection, 'unknown');
  assert.equal(client.ip, '10.0.0.2');
});

test('parseTemperature converts the Fahrenheit readings to Celsius', () => {
  const xml =
    '<cm_state><TunnerTemperature>122</TunnerTemperature><Temperature>131</Temperature></cm_state>';
  assert.deepEqual(parseTemperature(xml), { temperature: 55, tunerTemperature: 50 });
  assert.deepEqual(parseTemperature('<cm_state/>'), { temperature: null, tunerTemperature: null });
});

test('parseUptime reads the formats of the firmware', () => {
  assert.equal(parseUptime('2day(s)3h:04m:05s'), 2 * 86400 + 3 * 3600 + 4 * 60 + 5);
  assert.equal(parseUptime('0day 1h:00m:00s'), 3600);
  assert.equal(parseUptime('nonsense'), null);
  assert.equal(parseUptime(null), null);
});

test('parseSystemInfo reads the identity and the network access', () => {
  const info = parseSystemInfo(
    '<cm_system_info><cm_docsis_mode>DOCSIS 3.0</cm_docsis_mode><cm_hardware_version>5.01</cm_hardware_version><cm_mac_addr>38:43:7D:AA:BB:CC</cm_mac_addr><cm_serial_number>AAAP1</cm_serial_number><cm_system_uptime>1day(s)0h:00m:00s</cm_system_uptime><cm_network_access>Allowed</cm_network_access></cm_system_info>',
  );
  assert.deepEqual(info, {
    mac: '38:43:7d:aa:bb:cc',
    serial: 'AAAP1',
    hardwareVersion: '5.01',
    docsisMode: 'DOCSIS 3.0',
    networkAccess: 'Allowed',
    online: true,
    uptime: 86400,
  });
  assert.equal(
    parseSystemInfo('<x><cm_network_access>Denied</cm_network_access></x>').online,
    false,
  );
  assert.equal(parseSystemInfo('<x/>').online, null);
});

test('parseDownstream counts the locked channels, parseUpstream the channels', () => {
  const ds =
    '<downstream_table><ds_num>2</ds_num><downstream><chid>1</chid><IsQamLocked>1</IsQamLocked></downstream><downstream><chid>2</chid><IsQamLocked>0</IsQamLocked></downstream></downstream_table>';
  assert.deepEqual(parseDownstream(ds), { channels: 2, locked: 1 });
  assert.deepEqual(
    parseUpstream(
      '<upstream_table><upstream/><upstream><usid>1</usid></upstream><upstream><usid>2</usid></upstream></upstream_table>',
    ),
    {
      channels: 2,
    },
  );
});
