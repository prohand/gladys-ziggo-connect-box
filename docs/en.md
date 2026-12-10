# Ziggo Connect Box

Follow your Ziggo Connect Box (Compal CH7465LG, also sold by UPC) in Gladys: the devices connected to your network, their presence, the state of the box, and a restart button. Everything stays on your home network: the integration talks to the box directly, never through the Internet.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Ziggo Connect Box** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab of the integration:

- **Box address**: the IP address of the box, `192.168.178.1` for Ziggo (`192.168.0.1` for most UPC boxes). It is the address you type in your browser to reach the box.
- **Admin password**: the password of the box web interface, printed on the label under the box unless you changed it.
- **Send the password as SHA-256**: leave it off; turn it on only if the box refuses a password you know is right (some recent firmwares expect it hashed).
- **Refresh interval**: how often the box is read (60 seconds by default).
- **Away delay**: how long a device must be missing before it counts as gone (180 seconds by default, like Home Assistant). Phones in standby leave the Wi-Fi for a moment: a too short delay makes them come and go.

Save, then click **Test the connection**: the message gives the number of devices on the network.

The box accepts **one admin session at a time**. The integration logs in and out at each read, so you can still open the web interface; if a read happens while you are logged in there, it fails once with "Someone is logged in" and works again after you log out.

## Devices

In the **Discover** tab:

- **Ziggo Connect Box**: number of connected devices (total, Wi-Fi, wired), box and tuner temperatures, uptime, locked downstream and upstream channels.
- **One device per network client** (phone, laptop, TV…), named after its host name or its MAC address, with a **Connected** presence sensor: 1 on the network, 0 once missing for the away delay. Add the phones of the household to know who is at home.

The devices are identified by their MAC address: renaming them in Gladys is safe.

## Scenes and dashboards

Triggers:

- **Device connected to the network** / **Device left the network**: filter on one device and on the connection (Wi-Fi, wired). Variables: name, MAC address, IP address, connection.
- **New device on the network**: a device never seen before joined, handy to spot an intruder.
- **Internet access changed**: the box lost or got back its Internet access (filter on online/offline).
- **Box unreachable**: the integration can no longer read the box (off, restarting, wrong password).

Actions:

- **Refresh the Connect Box**: reads the box now; outputs the number of connected devices and the Internet access.
- **Is a device connected?**: outputs whether the chosen device is on the network, its name and IP address.
- **Restart the Connect Box**: restarts the box (the network is down for a few minutes).

Dashboard widget **Connect Box**: number of devices, temperature, uptime, the list of connected devices, Internet access and channels, with **Refresh** and **Restart the box** buttons (the restart asks for a confirmation).

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-ziggo-connect-box/issues).
