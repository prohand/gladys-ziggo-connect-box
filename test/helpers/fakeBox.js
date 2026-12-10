// -----------------------------------------------------------------------------
// An in-memory Connect Box: a `fetch` replacement answering like the Compal
// CH7465LG web service (rotating sessionToken cookie, one admin session at a
// time, XML documents per `fun`). The tests never touch the network.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';

export const BOX_MAC = '38:43:7d:aa:bb:cc';

export function clientXml({ mac, hostname, ip, iface = 'Ethernet 1', speed = 1000 }) {
  return `<clientinfo><index>0</index><interface>${iface}</interface><IPv4Addr>${ip}/24</IPv4Addr><IPv6Addr></IPv6Addr><hostname>${hostname ?? 'unknown'}</hostname><MACAddr>${mac}</MACAddr><leaseTime>00:23:59:30</leaseTime><speed>${speed}</speed></clientinfo>`;
}

function lanUserTable(clients) {
  const wired = clients
    .filter((c) => c.connection !== 'wifi')
    .map(clientXml)
    .join('');
  const wifi = clients
    .filter((c) => c.connection === 'wifi')
    .map((c) => clientXml({ iface: 'Ziggo-5G', speed: 866, ...c }))
    .join('');
  return `<?xml version="1.0" encoding="utf-8"?><LanUserTable><Ethernet>${wired}</Ethernet><WIFI>${wifi}</WIFI><totalClient>${clients.length}</totalClient><Customer>ziggo</Customer></LanUserTable>`;
}

/**
 * @param {object} [options]
 * @param {string} [options.password]
 * @param {boolean} [options.hashed] the firmware expects the SHA-256 of the password
 */
export function createFakeBox({ password = 'secret', hashed = false } = {}) {
  const state = {
    clients: [],
    online: true,
    temperature: 131, // °F → 55 °C
    tunerTemperature: 122, // °F → 50 °C
    uptime: '2day(s)3h:04m:05s',
    downstream: { channels: 24, locked: 24 },
    upstream: 4,
    // Somebody else holds the admin session: the login is refused.
    otherSession: false,
    reachable: true,
    loggedIn: false,
    reboots: 0,
    requests: [],
  };
  let counter = 1000;
  let token = null;

  function nextToken() {
    counter += 1;
    token = String(counter);
    return token;
  }

  function respond(status, body, extraHeaders = []) {
    return new Response(body, {
      status,
      headers: [['set-cookie', `sessionToken=${nextToken()}; path=/`], ...extraHeaders],
    });
  }

  function systemInfo() {
    return `<?xml version="1.0" encoding="utf-8"?><cm_system_info><cm_docsis_mode>DOCSIS 3.0</cm_docsis_mode><cm_hardware_version>5.01</cm_hardware_version><cm_mac_addr>${BOX_MAC.toUpperCase()}</cm_mac_addr><cm_serial_number>AAAP12345678</cm_serial_number><cm_system_uptime>${state.uptime}</cm_system_uptime><cm_network_access>${state.online ? 'Allowed' : 'Denied'}</cm_network_access></cm_system_info>`;
  }

  function getter(fun) {
    switch (fun) {
      case 2:
        return systemInfo();
      case 10: {
        const rows = Array.from(
          { length: state.downstream.channels },
          (_, i) =>
            `<downstream><freq>${474000000 + i * 8000000}</freq><pow>6</pow><snr>40</snr><mod>256qam</mod><chid>${i + 1}</chid><RxMER>40.3</RxMER><PreRs>0</PreRs><PostRs>0</PostRs><IsQamLocked>${i < state.downstream.locked ? 1 : 0}</IsQamLocked><IsFECLocked>1</IsFECLocked><IsMpegLocked>1</IsMpegLocked></downstream>`,
        ).join('');
        return `<?xml version="1.0" encoding="utf-8"?><downstream_table><ds_num>${state.downstream.channels}</ds_num>${rows}</downstream_table>`;
      }
      case 11: {
        const rows = Array.from(
          { length: state.upstream },
          (_, i) =>
            `<upstream><usid>${i + 1}</usid><freq>30000000</freq><power>45</power><srate>5.120</srate><mod>64qam</mod><ustype>3</ustype><t1Timeouts>0</t1Timeouts><t2Timeouts>0</t2Timeouts><t3Timeouts>0</t3Timeouts><t4Timeouts>0</t4Timeouts><channeltype>ATDMA</channeltype><messageType>29</messageType></upstream>`,
        ).join('');
        return `<?xml version="1.0" encoding="utf-8"?><upstream_table><us_num>${state.upstream}</us_num>${rows}</upstream_table>`;
      }
      case 123:
        return lanUserTable(state.clients);
      case 136:
        return `<?xml version="1.0" encoding="utf-8"?><cm_state><TunnerTemperature>${state.tunerTemperature}</TunnerTemperature><Temperature>${state.temperature}</Temperature><OperState>OPERATIONAL</OperState><wan_ipv4_addr>203.0.113.7</wan_ipv4_addr></cm_state>`;
      default:
        return '<?xml version="1.0" encoding="utf-8"?><unknown/>';
    }
  }

  async function fetch(url, init = {}) {
    const { pathname } = new URL(url);
    const params = new URLSearchParams(init.body ?? '');
    const cookie = /sessionToken=([^;]+)/.exec(init.headers?.Cookie ?? '')?.[1] ?? null;
    state.requests.push({ path: pathname, fun: params.get('fun'), cookie, body: init.body });
    if (!state.reachable) {
      throw new TypeError('fetch failed');
    }
    // The firmware wants `token` first and `fun` second.
    const order = [...params.keys()];
    if (init.body !== undefined && (order[0] !== 'token' || order[1] !== 'fun')) {
      return respond(500, 'bad request');
    }
    if (pathname === '/common_page/login.html') {
      return respond(200, '<html>login</html>');
    }
    // Every POST carries the last token, in the body and as a cookie.
    if (params.get('token') !== token || cookie !== token) {
      return respond(302, '', [['location', '/common_page/login.html']]);
    }
    const fun = Number(params.get('fun'));
    if (pathname === '/xml/setter.xml') {
      if (fun === 15) {
        if (state.otherSession) {
          return respond(302, '', [['location', '/common_page/Access-denied.html']]);
        }
        const expected = hashed ? createHash('sha256').update(password).digest('hex') : password;
        if (params.get('Password') !== expected || params.get('Username') !== 'NULL') {
          return respond(200, 'idloginincorrect');
        }
        state.loggedIn = true;
        return respond(200, 'successful;SID=1234567');
      }
      if (!state.loggedIn) {
        return respond(302, '', [['location', '/common_page/login.html']]);
      }
      if (fun === 16) {
        state.loggedIn = false;
        return respond(200, '');
      }
      if (fun === 133) {
        state.reboots += 1;
        state.loggedIn = false;
        return respond(200, '');
      }
      return respond(200, '');
    }
    if (pathname === '/xml/getter.xml') {
      if (!state.loggedIn || !/SID=1234567/.test(init.headers?.Cookie ?? '')) {
        return respond(302, '', [['location', '/common_page/login.html']]);
      }
      return respond(200, getter(fun));
    }
    return respond(404, 'not found');
  }

  return { fetch, state };
}
