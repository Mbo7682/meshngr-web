# Architecture

This describes Meshngr as of build 23 (commit `4d29704`).

## Overview

Meshngr is one Expo / React Native app (SDK 58, React Native 0.88, TypeScript). It runs on iOS and Android, and through React Native Web in the browser and inside the Electron desktop shell. The app never talks to the mesh directly. It talks to **your own** MeshCore Companion radio, which does the radio work and the encryption.

```
Screens & components (src/screens, src/components)
  │  read state, call actions
  ▼
Zustand store (src/store/useMeshStore.ts)
  ├── Storage (src/storage): MeshRepository + migrations on expo-sqlite
  │     native: SQLite · web/desktop: in-memory SQLite persisted to IndexedDB
  ├── Outbound queue (src/storage/outboundQueue.ts)
  ├── Protocol logic (src/protocol): MeshService, CommandQueue, helpers,
  │     coverage, routes/paths, presence, contact approval, groups, rooms, map ping
  ├── Offline map (src/map): PMTiles downloader, tile store, MVT search index, pins, route overlay
  └── Transports (src/transport)
        ├── BleRadioTransport → RnBleConnection (react-native-ble-plx), iOS/Android
        ├── WebBluetoothRadioTransport → WebBleConnection, browser/desktop
        ├── WebSerialRadioTransport (USB cable, desktop)
        └── FakeRadio (test radio: real Companion binary frames in-process)
```

Navigation is done by the app itself (screen state in the store and `App.tsx`). The project does **not** use Expo Router.

## Folders

| Path | Contents |
|---|---|
| `src/screens/` | Home, Conversation, Onboarding wizard, Connect radio, Find contact, Share contact, Discovered contacts, Add group, Family map, Staying in touch |
| `src/components/` | Sheets (route details, message path, coverage, check-in, reach out, rooms), map canvas and pin card, QR scanner, pairing panel, status bar |
| `src/protocol/` | Companion protocol service and command queue, presets (`familyPreset.ts`), helpers (`helperBook.ts`, `coverage.ts`), routes (`messagePath.ts`, `routeCollapse.ts`), contact approval, MeshCore URIs (`meshUri.ts`), rooms, map ping |
| `src/transport/` | BLE, Web Bluetooth, Web Serial and test-radio transports, reconnect logic, friendly BLE errors |
| `src/storage/` | SQLite repository, migrations, outbound queue, per-radio scoping (`radioScope.ts`), IndexedDB persistence for web/desktop |
| `src/map/` | Offline map download, PMTiles writing and validation, tile store, search index built from vector tiles, pins, route overlay, map centre |
| `src/i18n/` | English and Danish strings, language detection |
| `src/platform/` | Desktop bridge, notifications, dialogs, sharing, device wording |
| `src/ui/`, `src/theme/` | Shared UI pieces (chevrons, icons) and colours |
| `desktop/` | Electron main process, preload, Bluetooth bridge/chooser, crash log, electron-builder config |
| `docs/` | The meshngr.com website (HTML) **and** Markdown design/research notes |
| `scripts/` | Icon/emoji build scripts and the website Map Story coverage check |

## Startup

After the database and settings load, `resolveInitialScreen()` in `src/protocol/onboardingFlow.ts` opens the setup wizard on fresh installs and Home afterwards. If the wizard was left unfinished after a radio was paired, it resumes at the name step. Fresh installs start with the **real radio**; test radio is a choice in the wizard and in Settings.

## Radios and identity

Data that belongs to a radio (contacts, messages, helpers, groups, approved/hidden/blocked lists) is scoped by radio identity (`src/storage/radioScope.ts`). A few settings are global, such as onboarding, transport mode, language and offline-map preferences. The test radio has its own fixed scope (`test-radio`).

## Storage

Tables include `contacts`, `messages`, `outbound_queue`, `contact_presence`, `helpers`, `channel_groups`, `map_search_places` and `app_settings` (see `src/storage/migrations.ts`). On web and desktop the SQLite tables are kept in memory and saved to IndexedDB, so they survive restarts. The downloaded map is a single PMTiles file plus metadata in the `family-mesh-map` IndexedDB database (web/desktop) or in the app's file storage (native).

## Offline map

- The app reads the map manifest at `https://github.com/Mbo7682/meshngr-maps/releases/download/maps-latest/manifest.json`, served from the public [meshngr-maps](https://github.com/Mbo7682/meshngr-maps) repository. Its GitHub Actions workflow *Publish Denmark map* refreshes it (`denmark.pmtiles`, covering Denmark, southern Sweden and northern Germany, zoom 0–15).
- The downloader saves an area around you (40 km radius by default, zoom 0–15) plus a regional overview, and can resume an interrupted download. It checks the archive before swapping it in.
- While downloading, the app builds a search index from the named features in the vector tiles (roads, addresses, places, POIs). Search is Danish-tolerant (æ→ae, ø→o, å→aa).
- Map centre: radio position, then phone position, then last known position, then a neutral region overview (`resolveMapCenter` in `src/map/geo.ts`).
- Rendering uses MapLibre (`@maplibre/maplibre-react-native` on native, `maplibre-gl` on web/desktop) with bundled IBM Plex Sans glyphs.

## Helpers

Helpers (repeaters, advert types 2 and 3) are tracked in `HelperBook`. `getHelperFreshnessTier()` in `src/protocol/coverage.ts` sorts them by age since last heard: **live** under 2 h, **stale** from 2 h up to 12 h, **old** over 12 h. The coverage score uses live helpers only. Clearing the list removes helper/repeater contacts only. It never removes people, approved contacts or joined rooms.

## Routes

`src/protocol/messagePath.ts` matches a received message with the recent RX log to get the helper path. Each short hop hash is resolved to a helper name only when exactly one known helper matches. Otherwise the stop is shown as a generic helper label. `src/protocol/routeCollapse.ts` collapses the middle of routes with more than 4 helpers. The route sheets keep the header and footer pinned, and show **Show on map** only when the route can be drawn.

## Desktop (Electron)

`desktop/src/main.ts` serves the exported web build through a custom app protocol. It bridges Web Bluetooth device selection and permissions, handles map downloads in the main process, and adds the tray, notifications, badge and crash logging. See [BUILD_AND_RELEASE.md](BUILD_AND_RELEASE.md).
