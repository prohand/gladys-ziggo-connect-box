// -----------------------------------------------------------------------------
// Manifest actions: the buttons of the Configuration screen, registered by
// index.js with `gladys.onAction(key, ...)`. The resolved multi-language
// message is shown under the button; throwing shows the error instead.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { errorMessage, t } from './i18n.js';

const logger = createLogger({ name: 'actions' });

export const ACTIONS = {
  async test_connection(monitor) {
    logger.info('Action test_connection');
    try {
      await monitor.refresh();
    } catch (err) {
      const message = errorMessage(err, monitor.config.host);
      throw new Error(message.en, { cause: err });
    }
    const { system } = monitor.snapshot;
    const clients = monitor.present.size;
    const model = system.hardwareVersion ? ` (${system.hardwareVersion})` : '';
    return t(
      `Connected to the Connect Box${model}: ${clients} device(s) on the network.`,
      `Connecté à la Connect Box${model} : ${clients} appareil(s) sur le réseau.`,
      `Mit der Connect Box${model} verbunden: ${clients} Gerät(e) im Netzwerk.`,
      `Conectado a la Connect Box${model}: ${clients} dispositivo(s) en la red.`,
    );
  },

  async reboot(monitor) {
    logger.info('Action reboot');
    await monitor.client.reboot();
    return t(
      'The Connect Box is restarting: the network is back in a few minutes.',
      'La Connect Box redémarre : le réseau revient dans quelques minutes.',
      'Die Connect Box startet neu: Das Netzwerk ist in wenigen Minuten zurück.',
      'La Connect Box se está reiniciando: la red vuelve en unos minutos.',
    );
  },
};
