// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the state of the Connect Box at a
// glance — devices on the network, temperature, uptime, Internet access, the
// list of connected devices — with Refresh and Reboot buttons.
//
// index.js registers `get` with `gladys.onWidgetGet` and `action` with
// `gladys.onWidgetAction`. The content is built from the monitor's last read
// (no request to the box while a dashboard opens); the monitor nudges the
// widget when something it shows changes.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { clientName } from './devices/index.js';
import { errorMessage, t } from './i18n.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const BOX_STATUS_WIDGET = 'box_status';

// Keys of the `button` actions of the content.
export const BOX_STATUS_ACTIONS = { REFRESH: 'refresh', REBOOT: 'reboot' };

// The `list` display of a card-list holds 8 items at most.
const MAX_LISTED_CLIENTS = 8;

const CONNECTION_BADGES = {
  wifi: { text: t('Wi-Fi', 'Wi-Fi', 'WLAN', 'Wi-Fi'), color: WIDGET_COLORS.INFO },
  wired: { text: t('Wired', 'Filaire', 'Kabel', 'Cable'), color: WIDGET_COLORS.NEUTRAL },
};

/**
 * Uptime as a short text (`3d 4h`, `5h 12m`, `8m`), ≤ 12 characters.
 * @param {number|null} seconds
 */
export function formatUptime(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return '-';
  }
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function temperatureTile(celsius, units) {
  const label = t('Temperature', 'Température', 'Temperatur', 'Temperatura');
  if (typeof celsius !== 'number') {
    return { type: 'value', label, icon: 'thermometer', value: '-' };
  }
  const imperial = units === 'us';
  return {
    type: 'value',
    label,
    icon: 'thermometer',
    value: imperial ? Math.round(celsius * 1.8 + 32) : Math.round(celsius),
    unit: imperial ? '°F' : '°C',
    color: celsius >= 70 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
  };
}

function buttons() {
  return [
    {
      type: 'button',
      label: t('Refresh', 'Actualiser', 'Aktualisieren', 'Actualizar'),
      icon: 'refresh-cw',
      style: 'secondary',
      action: { key: BOX_STATUS_ACTIONS.REFRESH },
    },
    {
      type: 'button',
      label: t('Restart the box', 'Redémarrer la box', 'Box neu starten', 'Reiniciar el módem'),
      icon: 'power',
      style: 'danger',
      action: { key: BOX_STATUS_ACTIONS.REBOOT, confirm: true },
    },
  ];
}

function statusItems(monitor) {
  const { system, downstream, upstream } = monitor.snapshot;
  const items = [];
  if (monitor.online !== null) {
    items.push({
      label: t('Internet', 'Internet', 'Internet', 'Internet'),
      icon: 'globe',
      value: monitor.online
        ? t('Online', 'En ligne', 'Online', 'En línea')
        : t('Offline', 'Hors ligne', 'Offline', 'Sin conexión'),
      color: monitor.online ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
    });
  }
  if (monitor.reachable === false) {
    items.push({
      label: t('Box', 'Box', 'Box', 'Módem'),
      icon: 'alert-triangle',
      value: t('Unreachable', 'Injoignable', 'Nicht erreichbar', 'Inaccesible'),
      color: WIDGET_COLORS.DANGER,
    });
  }
  if (downstream?.channels > 0 || upstream?.channels > 0) {
    items.push({
      label: t('Channels', 'Canaux', 'Kanäle', 'Canales'),
      icon: 'activity',
      value: `↓ ${downstream.locked}/${downstream.channels} · ↑ ${upstream.channels}`,
      color:
        downstream.locked < downstream.channels ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
    });
  }
  if (system?.docsisMode) {
    items.push({
      label: t('DOCSIS', 'DOCSIS', 'DOCSIS', 'DOCSIS'),
      icon: 'radio',
      value: system.docsisMode,
      color: WIDGET_COLORS.NEUTRAL,
    });
  }
  return items;
}

function clientList(monitor) {
  const clients = monitor.presentClients();
  if (clients.length === 0) {
    return [];
  }
  return [
    {
      type: 'card-list',
      display: 'list',
      items: clients.slice(0, MAX_LISTED_CLIENTS).map((client) => ({
        title: clientName(client),
        subtitle: client.ip ?? client.mac,
        ...(CONNECTION_BADGES[client.connection]
          ? { badge: CONNECTION_BADGES[client.connection] }
          : {}),
      })),
    },
  ];
}

export const WIDGETS = {
  [BOX_STATUS_WIDGET]: {
    async get(monitor, { units }) {
      logger.debug(`onWidgetGet <- ${BOX_STATUS_WIDGET}`);
      const ttl = Math.min(3600, Math.max(10, monitor.config?.scan_interval ?? 60));
      if (!monitor.snapshot) {
        const text = monitor.error
          ? errorMessage(monitor.error, monitor.config.host)
          : t(
              'Waiting for the first read of the Connect Box…',
              'En attente de la première lecture de la Connect Box…',
              'Warten auf das erste Auslesen der Connect Box…',
              'Esperando la primera lectura de la Connect Box…',
            );
        return {
          ttl_seconds: ttl,
          components: [{ type: 'text', variant: 'body', text }, buttons()[0]],
        };
      }
      const { system, temperatures } = monitor.snapshot;
      return {
        ttl_seconds: ttl,
        components: [
          {
            type: 'value',
            label: t('Devices', 'Appareils', 'Geräte', 'Dispositivos'),
            icon: 'smartphone',
            value: monitor.present.size,
            color: WIDGET_COLORS.PRIMARY,
          },
          temperatureTile(temperatures?.temperature, units),
          {
            type: 'value',
            label: t('Uptime', 'Allumée depuis', 'Laufzeit', 'Encendido'),
            icon: 'clock',
            value: formatUptime(system?.uptime),
          },
          ...clientList(monitor),
          { type: 'status', items: statusItems(monitor) },
          ...buttons(),
        ].filter((component) => component.type !== 'status' || component.items.length > 0),
      };
    },

    async action(monitor, { actionKey }) {
      logger.info(`onWidgetAction <- ${BOX_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === BOX_STATUS_ACTIONS.REFRESH) {
        const { connectedClients } = await monitor.refresh();
        return t(
          `${connectedClients} device(s) on the network`,
          `${connectedClients} appareil(s) sur le réseau`,
          `${connectedClients} Gerät(e) im Netzwerk`,
          `${connectedClients} dispositivo(s) en la red`,
        );
      }
      if (actionKey === BOX_STATUS_ACTIONS.REBOOT) {
        await monitor.client.reboot();
        return t(
          'The box is restarting',
          'La box redémarre',
          'Die Box startet neu',
          'El módem se está reiniciando',
        );
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now.
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
