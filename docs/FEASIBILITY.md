# Family MeshCore Companion App: Milestone 1 feasibility (RN + Expo + meshcore.js over BLE)

> Research note from 2026-12-11 (Milestone 1), kept for background. The app is now called **Meshngr**. For current behaviour see [ARCHITECTURE.md](ARCHITECTURE.md).

Researched 2026-12-11. Repos cloned here: `meshcore.js/` (HEAD af77cb0, v1.15.1) and `MeshCore/` (HEAD 0ec9083, firmware v1.19.0, FIRMWARE_VER_CODE 14).
No GPL code was read or copied. MeshCore One's app source was only checked for its license and folder layout.

## Verdict: GO
meshcore.js is MIT and pure JS. It has an abstract `Connection` base class that needs just two methods (`sendToRadioFrame`, `close`) plus a call to `onFrameReceived(frame)`. Over BLE, one GATT write or notification is exactly one protocol frame, with no extra framing, so the BLE adapter is about 80 lines on top of react-native-ble-plx. No firmware changes are needed. Expect a few days of glue work: import hygiene for Metro, a command queue with timeouts, and MTU and bonding handling. There is no porting work.

## 1. meshcore.js
- Repo: https://github.com/meshcore-dev/meshcore.js. npm: `@liamcottle/meshcore.js` 1.15.1, published 2026-11-15 (08:12 CET). License: MIT (© 2025-2026 Liam Cottle). It is active, with community PRs merged in Oct and Nov 2026. It is ESM (`"type":"module"`, `main: src/index.js`) and has no `exports` map, so deep imports work.
- Dependencies: `@noble/curves` (pure JS, MIT) and `serialport` (Node-only).
- Transport classes in `src/connection/`:
  - `connection.js`: `class Connection extends EventEmitter`. This is the base class, holding all the protocol logic (2,410 lines).
    - Abstract: `async sendToRadioFrame(data)` and `async close()`. Both throw "must be implemented by the subclass".
    - Hooks: `async onConnected()` calls `deviceQuery(3)`, then emits `"connected"`. `onDisconnected()` emits `"disconnected"`. `onFrameReceived(frame)` emits `"rx"` and dispatches on the first byte to `on*Response` / `on*Push` handlers, which emit events keyed by the numeric Response or Push code.
  - `web_ble_connection.js`: `WebBleConnection` (navigator.bluetooth). This is the model for our adapter. It calls `onFrameReceived(new Uint8Array(event.target.value.buffer))` once per notification, and `sendToRadioFrame(frame)` calls `write(frame)` raw, with no header. It has a `fixme` noting there is no write mutex.
  - `serial_connection.js`: abstract `SerialConnection`. It adds `writeFrame(type, data)` with a 3-byte header (`0x3c` '<' plus uint16 LE length) for outbound frames, and `onDataReceived(bytes)`, which re-assembles `'>'` (0x3e) frames.
  - `nodejs_serial_connection.js`: does `await import('serialport')`. `web_serial_connection.js`: navigator.serial. `tcp_connection.js`: does `await import("net")` and uses the same 3-byte framing as serial.
- Events: `"connected"`, `"disconnected"`, `"rx"`, `"tx"`, and `Constants.ResponseCodes.*` / `Constants.PushCodes.*`. `src/events.js` is a tiny custom EventEmitter built on `setTimeout(…,0)`, not Node's `events`.

## 2. React Native / Hermes compatibility
| Item | Where | RN status | Fix |
|---|---|---|---|
| `TextEncoder` | buffer_writer.js | Hermes has it (RN ≥0.74) | none |
| `TextDecoder` | buffer_reader.js | Expo provides it globally; Hermes has it natively from RN 0.88 / SDK 58 | none on Expo. On bare RN <0.88, add `fast-text-encoding` |
| `atob` | buffer_utils.base64ToBytes | Hermes has it (RN ≥0.74) | none, or use `base-64` |
| `crypto.subtle.digest` | transport_key_util.js (region flood scope only) | missing | not needed in v1. Don't call it, or use `@noble/hashes/sha256` |
| `@noble/curves/ed25519` (dynamic import) | advert.js `isVerified()` | works (pure JS) | none. `react-native-get-random-values` only if we generate keys |
| `import('serialport')`, `import('net')` | nodejs_serial / tcp connection | Metro resolves dynamic imports at build time, so this **breaks the bundle** if `src/index.js` is imported | deep import `@liamcottle/meshcore.js/src/connection/connection.js` and `src/constants.js`, or add Metro `resolver.resolveRequest` returning `{type:'empty'}` for `net` / `serialport` |
| `navigator.bluetooth` / `navigator.serial` | web_* classes | not present | not imported. We use our own adapter |
| `Buffer`, Node `events`, `crypto` module | n/a | not used by the library (only in examples) | none |
| `DataView`, `Uint8Array`, Promises | everywhere | fine | none |
| react-native-ble-plx | 3.5.1 (Feb 2026) | values are **base64 strings** | convert with `base64-js` or `Buffer` from the `buffer` package |

## 3. BLE details (firmware source)
- UUIDs (`MeshCore/src/helpers/esp32/SerialBLEInterface.cpp`, `meshcore.js/src/constants.js` `Constants.Ble`, `MeshCore/docs/companion_protocol.md`):
  - Service: `6E400001-B5A3-F393-E0A9-E50E24DCCA9E` (Nordic UART)
  - RX, which the app writes to: `6E400002-…`, WRITE, `ESP_GATT_PERM_WRITE_ENC_MITM`
  - TX, which the app subscribes to: `6E400003-…`, READ|NOTIFY, `ESP_GATT_PERM_READ_ENC_MITM`
- **Framing: one write is one command frame, and one notification is one response frame.** There is no length prefix and no '<' / '>' header over BLE; that header is only used on serial, TCP and Wi-Fi. ESP32 `onWrite()` queues the whole characteristic value as one Frame, and `checkRecvFrame()` sends one notify per queued frame, spaced at least 60 ms apart (`BLE_WRITE_MIN_INTERVAL`).
- Frame size: `MAX_FRAME_SIZE 176` (`src/helpers/BaseSerialInterface.h`). A write larger than 176 bytes is dropped. The ESP32 calls `BLEDevice::setMTU(176)`, and nRF52 uses `configPrphBandwidth(BANDWIDTH_MAX)` (MTU up to 247). **We must negotiate MTU ≥ 179.** On Android, call `requestMTUForDevice(id, 185)` or pass `connect({requestMTU: 185})`. iOS negotiates automatically (typically 185+). Otherwise frames over 20 bytes, such as SET_CHANNEL (50 bytes), contacts and messages, fail or arrive truncated.
- Pairing: LE Secure Connections with MITM and bonding (`ESP_LE_AUTH_REQ_SC_MITM_BOND`, nRF52 `Security.setMITM(true)` plus `setPIN`). The PIN is a 6-digit static passkey (`examples/companion_radio/main.cpp` ~l.192):
  - Default `BLE_PIN_CODE=123456`, set in most variants' platformio.ini.
  - If the device **has a display** and the PIN is still the default, a **random PIN is generated every boot** and shown on screen.
  - If prefs `ble_pin` is not 0, that stored PIN is used. It can be set with `CMD_SET_DEVICE_PIN` (37), which accepts 0 or 100000–999999, or with the CLI `set pin NNNNNN`.
  - The OS shows the passkey dialog, and the bond is stored by the OS. Encrypted characteristics trigger pairing on first access.
- Inactivity disconnects happen, so the docs recommend auto-reconnect with backoff. Advertising restarts 1 s after a disconnect.

## 4. v1 feature coverage in meshcore.js (`src/connection/connection.js`)
| v1 need | meshcore.js API | Notes |
|---|---|---|
| App start / self info | `getSelfInfo()` (sends `sendCommandAppStart`, waits for SelfInfo) | appName is hard-coded "test". Override `sendCommandAppStart` in the subclass |
| Device query | `deviceQuery(ver)` (auto on `onConnected`), returns firmwareVer, build date, model | lib targets protocol v3; fw code is 14, which is backward compatible |
| Get contacts | `getContacts()`, `findContactByName`, `findContactByPublicKeyPrefix` | `lastAdvert` gives "last heard" |
| Send DM with delivery ticks | `sendTextMessage(pubKey, text)` resolves with Sent `{result, expectedAckCrc, estTimeout}`. Later, `PushCodes.SendConfirmed {ackCode, roundTrip}` arrives, and ackCode === expectedAckCrc means delivered | **Retries are app-side.** If no ack arrives within estTimeout, resend (`attempt` byte, then `resetPath` for a flood fallback) |
| Channel message | `sendChannelTextMessage(idx, text)` (resolves on Ok, no delivery ack, by design) | |
| Set PSK channel | `setChannel(idx, name, secret16)`, `getChannel`, `getChannels`, `findChannelBySecret` | 16-byte secret, which matches the `meshcore://channel/add?name=…&secret=<32 hex>` QR format (MeshCore/docs/qr_codes.md) |
| Battery | `getBatteryVoltage()` returns `{batteryMilliVolts}` | map mV to % ourselves |
| Radio preset | `setRadioParams(freq, bw, sf, cr)` (uint32 / uint32 / u8 / u8); also `setTxPower`, `setAdvertName`, `syncDeviceTime` | Units from MyMesh.cpp ~l.1417: **freq = MHz×1000 (kHz), bw = kHz×1000 (Hz)**, sf 5–12, cr 5–8. Example: 869.525 MHz / 250 kHz is `setRadioParams(869525, 250000, sf, cr)`; take the exact EU preset from docs/radio_presets.md. Firmware v9+ also accepts an optional trailing `repeat` byte, which the library doesn't send. A reboot may be needed for changes to apply |
| Import contact | `importContact(advertPacketBytes)`, `exportContact()`, `shareContact()`, `addOrUpdateContact(...)` | `meshcore://contact/add?name&public_key&type` contains only a pubkey, so use `addOrUpdateContact(pubKey, type=1, flags, outPathLen=-1/0xFF, …)`, or better, have the QR carry an `exportContact()` advert blob for `importContact()` |
| Incoming messages | `PushCodes.MsgWaiting`, then loop `syncNextMessage()` / `getWaitingMessages()`, which return contactMessage / channelMessage `{pubKeyPrefix|channelIdx, text, senderTimestamp, snr}` | also call this on every (re)connect. `PushCodes.Advert` / `NewAdvert` update "last heard" |
| Manual vs auto-add contacts | `setManualAddContacts()` / `setAutoAddContacts()` | for family-only, use manual add |

## 5. Fallback libraries (if RN fails)
| Name | Lang | License | Maturity |
|---|---|---|---|
| Swift MeshCore (`MeshCore/` subfolder of MeshCore-One/MeshCoreOne, SwiftPM `Package.swift`) | Swift | **MIT** (subfolder LICENSE; README: "MeshCore One – GPL-3.0, Swift MeshCore – MIT") | actively used by a 223★ shipping app. iOS-native only. Use only that subfolder, never the app |
| zjs81/meshcore-open | Dart/Flutter | MIT | 698★, pushed 2026-12-09. A full app, not a library, but its `lib/connector` protocol code is MIT-reusable with attribution. **Best Flutter fallback** |
| Wavesonics/MeshCoreKmp | Kotlin MP | MIT | 5★, last push 2026-03-06. Early or stale |
| meshcore_dart (pub.dev 0.2.0, wel97459/meshcore.dart) | Dart | **GPL-3.0**, so avoid | |
| meshcore-dev/meshcore_py | Python | MIT | official. Useful as a test harness or reference |
| michaelhart/meshcore-decoder | TS | MIT | packet decoder (on-air packets, not the companion protocol) |
| Many Android apps (meshcoretwo, Highbridge, meshi, mobile-app) | Kotlin | GPL/AGPL, so avoid | |

## 6. Risks
1. **No request correlation and no timeouts** in meshcore.js. Responses are matched only by code (Ok, Err, Sent…), so two concurrent commands can steal each other's Ok or Err. The docs require one command at a time. **Mitigation:** serialize every high-level call through a single async queue with a 5 s timeout in our ProtocolService.
2. Minor library bug: `once()` wraps the callback, so the later `off(event, originalCb)` doesn't remove the wrapper. Stale Err/Ok listeners remain until they fire once. This is harmless with the queue, but it is another reason not to run commands concurrently.
3. MTU: Android needs an explicit request. A missed request means silent truncation or drops (frames over 176 bytes are also dropped by firmware).
4. Bonding UX: radios with screens show a random PIN each boot unless we set a fixed PIN via `CMD_SET_DEVICE_PIN` during admin provisioning. Re-flashing or "forget device" mismatches cause pairing failures that the app can't fix (the user has to forget the device in iOS/Android settings), so the family guide needs this step.
5. iOS background BLE: needs `bluetooth-central` background mode and ble-plx `restoreStateIdentifier`. Delivery while suspended is best effort, so test this early in milestone 6.
6. Android 12+ permissions (BLUETOOTH_SCAN/CONNECT, neverForLocation) and a foreground service for keep-alive. ble-plx needs a dev client (no Expo Go); its bundled config plugin handles the permissions.
7. ble-plx maintenance: the last release was Feb 2026. Acceptable; `react-native-ble-manager` is the drop-in alternative.
8. Write serialization: ble-plx writes are async, and the firmware queue is small (`FRAME_QUEUE_SIZE`), so use write-with-response and await each write.

## 7. Adapter sketch (TypeScript)
```ts
// src/transport/RnBleConnection.ts
import { BleManager, Device, Subscription } from 'react-native-ble-plx';
import { fromByteArray, toByteArray } from 'base64-js';
// deep imports: avoid src/index.js (it pulls in serialport/net dynamic imports)
import Connection from '@liamcottle/meshcore.js/src/connection/connection.js';
import Constants from '@liamcottle/meshcore.js/src/constants.js';

const SVC = Constants.Ble.ServiceUuid;          // 6E400001-…
const RX  = Constants.Ble.CharacteristicUuidRx; // 6E400002-… (we write)
const TX  = Constants.Ble.CharacteristicUuidTx; // 6E400003-… (we subscribe)

export class RnBleConnection extends Connection {
  private notifySub?: Subscription;
  private discSub?: Subscription;
  private writeChain: Promise<unknown> = Promise.resolve();

  private constructor(private manager: BleManager, private device: Device) { super(); }

  static async open(manager: BleManager, deviceId: string): Promise<RnBleConnection> {
    let device = await manager.connectToDevice(deviceId, { requestMTU: 185, timeout: 10000 });
    device = await device.discoverAllServicesAndCharacteristics();
    const conn = new RnBleConnection(manager, device);
    await conn.init();
    return conn;
  }

  private async init() {
    this.discSub = this.manager.onDeviceDisconnected(this.device.id, () => this.onDisconnected());
    // subscribing to the encrypted TX characteristic triggers OS pairing (passkey dialog) on first use
    this.notifySub = this.device.monitorCharacteristicForService(SVC, TX, (err, ch) => {
      if (err || !ch?.value) return;            // surface err to the store in real code
      this.onFrameReceived(toByteArray(ch.value)); // one notification == one frame
    });
    await this.onConnected(); // base: deviceQuery(3) then emit('connected')
  }

  // base class calls this for every command; one GATT write == one frame (no '<' header on BLE)
  async sendToRadioFrame(frame: Uint8Array): Promise<void> {
    this.emit('tx', frame);
    this.writeChain = this.writeChain.then(() =>
      this.device.writeCharacteristicWithResponseForService(SVC, RX, fromByteArray(frame)));
    await this.writeChain;
  }

  // nicer app name than the library's hard-coded "test"
  async sendCommandAppStart(): Promise<void> {
    const name = new TextEncoder().encode('FamilyMesh');
    const f = new Uint8Array(8 + name.length);
    f[0] = Constants.CommandCodes.AppStart; f[1] = 1; f.set(name, 8);
    await this.sendToRadioFrame(f);
  }

  async close(): Promise<void> {
    this.notifySub?.remove(); this.discSub?.remove();
    try { await this.manager.cancelDeviceConnection(this.device.id); } catch {}
  }
}
// Add a `declare module '@liamcottle/meshcore.js/src/*'` shim (the library has no types).
// Put a ProtocolService on top that runs every call through one queue with a 5 s timeout.
```

## 8. Protocol spike plan (milestone 1)
0. Hardware prep: flash one radio (e.g. a Heltec V3 or RAK) with stock **Companion BLE** firmware via flasher.meshcore.co.uk. Keep a second Companion radio (or the MeshCore app on another phone) as the peer. Note the PIN (123456, or the one on screen).
1. `npx create-expo-app family-mesh -t default`, then `npx expo install react-native-ble-plx expo-dev-client`, then `npm i @liamcottle/meshcore.js base64-js`. Add the ble-plx config plugin to app.json (`isBackgroundEnabled:false` for now, plus iOS `NSBluetoothAlwaysUsageDescription`). Build dev clients with `eas build --profile development` (iOS needs the Apple team) or run `npx expo run:android` locally.
2. Metro check: bundle with only the deep imports and confirm there are no `net` / `serialport` errors. Add the `resolveRequest` stub if needed.
3. Scan with `startDeviceScan([SVC], null, cb)`, list names (typically "MeshCore-…"), and connect via `RnBleConnection.open()`. Accept the OS passkey prompt. Log the negotiated `device.mtu` (expect ≥179).
4. On `"connected"`, log `deviceQuery`, then `getSelfInfo()`, `syncDeviceTime()` and `getBatteryVoltage()`.
5. Call `getContacts()` and render the names and pubkey prefixes. If the list is empty, send an advert from the peer, or use `addOrUpdateContact`.
6. Send a DM with `sendTextMessage(contact.publicKey, 'hej fra spike')`, store `expectedAckCrc`, and listen for `PushCodes.SendConfirmed`. Show sending → sent → delivered.
7. Receive: on `PushCodes.MsgWaiting` and right after connect, loop `syncNextMessage()` until null, and render the incoming DM.
8. Channel: `setChannel(1, 'Family', <16-byte secret>)` on both radios, then `sendChannelTextMessage(1, …)` and receive it on the peer.
9. Robustness: power-cycle the radio, auto-reconnect with backoff, re-run `syncNextMessage`. Test both iOS and Android, including the Android MTU path.
10. Exit criteria: steps 3–8 work on one iPhone and one Android phone. If the bundle, MTU or pairing can't be solved within about 2 days, switch to the fallback: Flutter plus the MIT protocol code from meshcore-open.
