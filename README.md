# Ziggo Connect Box

Ziggo Connect Box integration for Gladys Assistant: the devices connected to your network and their presence, the state of the box (temperature, uptime, Internet access, channels) and a restart button. Local only, like the Home Assistant "UPC Connect Box" integration it reproduces.

_Intégration Ziggo Connect Box pour Gladys Assistant : appareils connectés au réseau et présence, état de la box et redémarrage, en local._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-ziggo-connect-box/issues).

## How it works

The box (Compal CH7465LG firmware) has no public API: the integration logs in to the XML web service of its admin interface (`/xml/getter.xml`, `/xml/setter.xml`), reads the client table, the modem state and the temperatures, then logs out — the box accepts one admin session at a time. Nothing goes through the Internet.

## Install

From Gladys: **Integrations** → external integrations store → **Ziggo Connect Box** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-ziggo-connect-box · Open in a codespace: https://codespaces.new/prohand/gladys-ziggo-connect-box

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-ziggo-connect-box:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
