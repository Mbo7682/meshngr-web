# Privacy and security

The public privacy policy is at [meshngr.com/privacy](https://meshngr.com/privacy/). This page explains what the code does.

## Principles

- No accounts, no Meshngr servers, no analytics, ads or tracking SDKs.
- The iOS privacy manifest declares no tracking and no collected data types (`app.config.ts`).
- Messages, contacts and groups stay on your device and on your paired radio.

## What is stored on the device

| Data | Where |
|---|---|
| Contacts, messages, outbound queue, contact presence, helpers, cached groups, map search places, settings | Local SQLite (`expo-sqlite`). On web/desktop, saved to IndexedDB. |
| Approved, hidden and blocked senders, joined rooms, muted conversations | App settings, kept separately for each radio |
| Remembered shared-room passwords (for automatic re-login) | App settings (`joined_rooms_json`), kept separately for each radio |
| Language choice | Global app setting and local storage |
| Downloaded offline map and its search index | App file storage (native) or the `family-mesh-map` IndexedDB database (web/desktop) |
| Remembered radio (device id, name, key) | Global app settings |

Uninstalling the app removes this data. TODO (Michael): decide whether the docs should describe any in-app "reset" option.

## What leaves the device

- **Over the air (LoRa):** whatever the stock Companion firmware sends: messages, adverts, route discovery and trace requests, and room logins. Meshngr adds no extra data of its own.
- **Over the internet:** only map downloads. The app fetches the manifest and PMTiles extract from the public Meshngr maps release on GitHub (`github.com/Mbo7682/meshngr-maps`, release `maps-latest`). It sends no sign-in and no user identifier beyond what any HTTPS request reveals, such as the IP address. Messages never go over the internet.
- **Links to meshngr.com:** Settings links open the website pages in the browser.

## Permissions

| Permission | Why |
|---|---|
| Bluetooth | Talk to your own radio, including in the background on iOS (`bluetooth-central`) |
| Location (while in use, optional) | Update your radio's position from the phone while the app is open, so contacts can see you on the map |
| Camera (optional) | Scan contact and group QR codes |
| Notifications | Show local notifications for new messages |

## Encryption

Message encryption is done by the **MeshCore radio firmware**, not by the app. The app sends and receives plain message text over the local Bluetooth or USB link to its own radio. Direct messages use MeshCore's per-contact encryption. Group (channel) messages are readable by anyone who has the group's secret. That includes everyone who knows the name of an open "#hashtag" group, because its secret is derived from the name. TODO (Michael): confirm this wording against the MeshCore documentation before publishing it anywhere user-facing.

## Radio data

The paired radio keeps its own contacts, channels and identity. Meshngr reads and updates them through the Companion protocol. Clearing the helpers list removes only helper/repeater contacts from the radio. It never removes people, approved contacts or joined rooms.

## Licensing

- Meshngr's own code: MIT (`LICENSE`, © 2026 Michael Bruun Østergaard).
- MeshCore protocol: Meshngr is an interoperable client of the public Companion protocol. Protocol handling uses `@liamcottle/meshcore.js` (MIT).
- **No GPL-3.0 code.** MeshCore One is GPL-3.0. Its code must never be copied, translated or paraphrased into Meshngr. The research note [IOS_BACKGROUND.md](IOS_BACKGROUND.md) describes public platform behaviour only.
- Other main dependencies: Expo, React Native and Electron (MIT); react-native-ble-plx and jsqr (Apache-2.0, as the LICENSE files in the packages say; react-native-ble-plx's package.json says MIT); MapLibre GL JS and pmtiles (BSD-3-Clause); MapLibre Native (BSD-2-Clause); MapLibre React Native (MIT).
- Copyright notices and full licence texts for everything that ships in the app are shown in Settings > About > Licences & credits (and in the desktop app's About panel). They are generated from the installed packages by 'node scripts/build-licenses.cjs' into 'src/licenses/noticesData.ts'. Run it again whenever dependencies change.
- Map data © OpenStreetMap contributors, ODbL, delivered as Protomaps builds. Map labels use IBM Plex Sans glyphs (SIL OFL 1.1, see `assets/map/glyphs/README.md`).
