// -----------------------------------------------------------------------------
// User-facing texts shown by the code (connection status, action messages,
// widget content), in the four languages of the manifest.
// -----------------------------------------------------------------------------

import { ERROR_CODES } from './connectBox.js';

/**
 * Multi-language object from the four texts.
 */
export function t(en, fr, de, es) {
  return { en, fr, de, es };
}

/**
 * Pick the text of a multi-language object for a language, English as the
 * fallback.
 * @param {Record<string, string>} text
 * @param {string|null|undefined} language
 */
export function pick(text, language) {
  return text[language] ?? text.en;
}

/**
 * Why the box cannot be read, for the Configuration screen and the widget.
 * @param {{ code?: string }} error
 * @param {string} host
 */
export function errorMessage(error, host) {
  switch (error?.code) {
    case ERROR_CODES.CONFIG:
      return t(
        'Fill in the address and the admin password of the Connect Box.',
        "Renseignez l'adresse et le mot de passe administrateur de la Connect Box.",
        'Geben Sie die Adresse und das Admin-Passwort der Connect Box ein.',
        'Indique la dirección y la contraseña de administrador de la Connect Box.',
      );
    case ERROR_CODES.AUTH:
      return t(
        'The Connect Box refused the admin password (try the SHA-256 option).',
        'La Connect Box refuse le mot de passe administrateur (essayez l’option SHA-256).',
        'Die Connect Box lehnt das Admin-Passwort ab (versuchen Sie die SHA-256-Option).',
        'La Connect Box rechaza la contraseña de administrador (pruebe la opción SHA-256).',
      );
    case ERROR_CODES.ACCESS_DENIED:
      return t(
        'Someone is logged in to the box web interface: log out from it.',
        "Quelqu'un est connecté à l'interface web de la box : déconnectez-vous.",
        'Jemand ist an der Weboberfläche der Box angemeldet: bitte abmelden.',
        'Alguien ha iniciado sesión en la interfaz web del módem: cierre la sesión.',
      );
    default:
      return t(
        `Connect Box unreachable at ${host}.`,
        `Connect Box injoignable à l'adresse ${host}.`,
        `Connect Box unter ${host} nicht erreichbar.`,
        `Connect Box inaccesible en ${host}.`,
      );
  }
}
