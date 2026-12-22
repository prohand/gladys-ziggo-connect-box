# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-10

### Added

- First version of the Ziggo Connect Box integration, created from the Gladys JavaScript template.
- Local connection to the Connect Box (Compal CH7465LG) with the admin password, like the Home Assistant "UPC Connect Box" integration: one admin session per read, logged out right after; optional SHA-256 password for recent firmwares.
- Connect Box device: connected devices (total, Wi-Fi, wired), box and tuner temperatures, uptime, downstream and upstream channels.
- One presence device per network client (phone, laptop…), identified by its MAC address, with an away delay (`consider_home`).
- Scene triggers: device connected, device left, new device on the network, Internet access changed, box unreachable.
- Scene actions: refresh the box, check whether a device is connected, restart the box.
- Dashboard widget "Connect Box" with Refresh and Restart buttons, and the "Test the connection" and "Restart the box" configuration actions.
- Manifest texts and documentation in English, French, German and Spanish; the integration is offered in the countries where the box was distributed.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).

### Removed

- The demo devices, the Open-Meteo weather example and their scene, widget and manifest entries from the template.

[Unreleased]: https://github.com/prohand/gladys-ziggo-connect-box/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-ziggo-connect-box/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-ziggo-connect-box/releases/tag/v1.1.0
