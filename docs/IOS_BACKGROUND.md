# MeshCore One on iOS: background BLE, notifications and reconnects (study notes)

> Research note from 2026-12-11, kept for background. It describes public platform behaviour only. No GPL code may be reused.

Researched 2026-12-11 against **https://github.com/MeshCore-One/MeshCoreOne** (shallow clone at
`/workspace/meshcore-research/MeshCoreOne`, HEAD `09e6a907`, committed 2026-12-01 06:09 CET, marketing version 1.8.0).

## Licence breakdown (read this before reusing anything)

| Part | Path | Licence | What's in it |
|---|---|---|---|
| App (UI, state, widgets) | `MC1/`, `MC1Widgets/`, `Shared/` | GPL-3.0 (root `LICENSE`, README "License" section) | SwiftUI app, lifecycle, Live Activity |
| App services | `MC1Services/` (separate Swift package, **no own LICENSE**, so it falls under the root GPL-3.0) | GPL-3.0 | **All CoreBluetooth code**, reconnection, notifications, sync |
| Protocol library | `MeshCore/` (`MeshCore/LICENSE`) | MIT | Packet codec, `MeshCoreSession`, events, Wi-Fi transport. **No BLE code** (it uses a `MeshTransport` protocol; the BLE transport lives in GPL `MC1Services`) |

So the background/BLE mechanisms below are all in GPL code. These notes describe Apple APIs, flags and
behaviour only. No code was copied. Our app has to write its own implementation.

---

## 1. Info.plist / build settings

File `MC1/Info.plist` (mirrored in `project.yml` lines 82–98):

- `UIBackgroundModes` = `bluetooth-central`, `fetch` (Info.plist L50–54). **No** `bluetooth-peripheral`, `remote-notification`,
  `processing`, `audio` or `location`.
- `BGTaskSchedulerPermittedIdentifiers` = `$(PRODUCT_BUNDLE_IDENTIFIER).battery-refresh` (L55–58).
- `NSBluetoothAlwaysUsageDescription` (L37–38) says explicitly it keeps the radio connected in the background. `NSBluetoothPeripheralUsageDescription` is also set (legacy).
- `NSSupportsLiveActivities` = true (L80–81).
- AccessorySetupKit keys: `NSAccessorySetupSupports` / `NSAccessorySetupKitSupports` = Bluetooth, and
  `NSAccessorySetupBluetoothServices` = Nordic UART service `6E400001-B5A3-F393-E0A9-E50E24DCCA9E` (L25–36).
  Pairing goes through the iOS 18 system accessory picker (`MC1Services/.../Services/AccessorySetupKitService.swift`, `ASAccessorySession` L24/L59, `showPicker` L224, `ASDiscoveryDescriptor` L391).
- URL schemes `meshcore`, `meshcoreone` (L82–91).
- There's no `.entitlements` file in the repo: no `aps-environment`, no app group, no critical-alerts entitlement.

## 2. CoreBluetooth setup (`MC1Services/Sources/MC1Services/Transport/`)

- **Central creation**: `BLEStateMachine.swift` L305–332. One `CBCentralManager` on a dedicated serial utility queue, options
  `CBCentralManagerOptionRestoreIdentifierKey` (fixed ID `com.pocketmesh.ble.central`, L117) plus
  `CBCentralManagerOptionShowPowerAlertKey: true`. The delegate's back-reference is set *before* init, because iOS can call
  `willRestoreState` during or right after init (comment L318–320). `ConnectionManager.activate()` installs lifecycle handlers before
  the central is constructed, so a restoration callback is never missed (`Connection/ConnectionManager+Lifecycle.swift` L105–113).
- **willRestoreState**: `BLEStateMachine+CBDelegate.swift` L107–114 pulls the first peripheral from `CBCentralManagerRestoredStatePeripheralsKey`.
  `BLEStateMachine+CallbackHandlers.swift` L161–186 (`handleWillRestoreState`) ignores it if a session is already active. Otherwise it either
  restores now (central already `poweredOn`) or parks in `restoringState` until `poweredOn` (L38–41).
- **Re-attach after restore**: `handleRestoredPeripheral` L125–158 re-assigns the peripheral delegate, bumps a connection generation counter,
  arms a 15 s discovery watchdog (`autoReconnectDiscoveryTimeout` default 15 s, `BLEStateMachine.swift` L271), then:
  - if the peripheral is `connected`: `discoverServices([NUS])`, then discover characteristics, then `setNotifyValue(true, rx)` (L555–558, completion L633+);
  - if `connecting`: it waits for `didConnect`;
  - otherwise: `connect()` with `NotifyOnDisconnection` + `EnableAutoReconnect`.
- **Adoption fallback**: when restoration doesn't fire (common after app updates), it calls `retrieveConnectedPeripherals(withServices: [NUS])`
  and runs the same restore chain on a link the system still holds (`BLEStateMachine.swift` L436–462).
- **Connect options** (fresh connect, `BLEStateMachine.swift` L1188–1229): `CBConnectPeripheralOptionNotifyOnDisconnectionKey`,
  `CBConnectPeripheralOptionNotifyOnNotificationKey`, `CBConnectPeripheralOptionEnableAutoReconnect` (iOS 17+), plus an app-side 10 s timeout for the
  *initial* foreground connect (default L269). Service discovery has a 40 s timeout, which leaves room for the pairing PIN dialog (L270).
- **Pending connect / OS auto-reconnect**: after the first link is up, reconnection relies on **iOS's auto-reconnect** (`EnableAutoReconnect`), not on app timers.
  `didDisconnectPeripheral(...isReconnecting:...)` (the iOS 17 delegate variant, `+CBDelegate.swift` L141–150) leads to `handleAutoReconnectDisconnect` (`+CallbackHandlers.swift` L394–449).
  The peripheral is kept, the phase becomes `autoReconnecting` and the app waits for the OS. On `didFailToConnect` during auto-reconnect it **re-issues a timeout-less
  `connect()`** (pending connect) because "a suspended app's watchdog cannot retry" (L251–306). `ReconnectPolicy.swift` caps transient failures at 5 (L24) unless the app is
  backgrounded, in which case it keeps holding the pending connect (`backgroundHold`), and tears down only on a definitive bond/auth failure.

## 3. Surfacing incoming messages in the background

1. The radio sends a push frame on the NUS TX characteristic. The app is subscribed with `setNotifyValue`, and the `bluetooth-central` mode lets iOS wake the suspended app for it.
2. The MIT `MeshCore` library parses push code `messagesWaiting = 0x83` (`MeshCore/Sources/MeshCore/Protocol/PacketCodes.swift` L201). `MeshCoreSession.startAutoMessageFetching()`
   (`MeshCore/Sources/MeshCore/Session/MeshCoreSession.swift` L402–480) subscribes to that event and runs a drain loop, calling get-next-message until the radio says "no more".
   It's started by `MC1Services/.../Services/MessagePollingService.swift` L163–176.
3. Each message is persisted (SwiftData), then `NotificationService` posts a **local** notification with `UNUserNotificationCenter.add` and `trigger: nil`
   (`Services/NotificationService.swift` L336–380 for direct messages, ~L404–436 for channel messages). Content uses `threadIdentifier` per contact/channel, `categoryIdentifier`, `userInfo` (IDs and type),
   sound per preference, and `badge` = current unread + 1, then a recompute from the DB.
   - Authorization: `.alert, .sound, .badge` (L209).
   - Categories (L231–296): directMessage and channelMessage get a **Reply** action (`UNTextInputNotificationAction`) plus Mark as Read. room gets Mark as Read only. Reaction and lowBattery categories have no actions.
     All use `.customDismissAction` except the last two. Quick reply is handled in `didReceive` (L862+), which sends over the mesh. If disconnected, it stores an in-memory draft (L172–180).
   - `willPresent` (L822) controls the in-app banner. Notifications are **suppressed during a bulk sync window** so a reconnect backlog doesn't spam the user
     (`Sync/SyncCoordinator+Sync.swift` L261/L350 set, L201/L480/L949 clear).
   - Badge: `UNUserNotificationCenter.setBadgeCount` (`NotificationService+SystemOperations.swift` L21).
4. **No APNs / remote push anywhere.** There's no `registerForRemoteNotifications`, no `remote-notification` mode, no `aps-environment`, and the Live Activity is requested with `pushType: nil`
   (`MC1/State/LiveActivityManager.swift` L659–663).

## 4. Keep-alive and reconnection

- **No periodic BLE keep-alive ping** for the companion link. The link stays up because iOS holds it (bluetooth-central plus restoration plus auto-reconnect).
  The only "keepalives" are for room-server sessions, and those stop on background (`MC1/State/AppState+Lifecycle.swift` L71–74).
- **Foreground-only reconnection watchdog**: `ConnectionManager+BLE.swift` L132–180. It starts at 30 s, doubles up to 120 s, skips while BT is off, stops on background
  (`ConnectionManager+Lifecycle.swift` L25), and is re-armed on foreground only if iOS isn't already auto-reconnecting (L62–77).
- **Bluetooth power off/on** (`+CallbackHandlers.swift` L7–78): `poweredOff` cancels the active operation and reports a disconnect. There's a 1 s grace period while a fresh central settles (L80–104, `bluetoothPowerOffGrace` = 1 s).
  `poweredOn` resumes parked connects, finishes a parked restoration, and calls `ConnectionManager.handleBluetoothPoweredOn` (`ConnectionManager+BLEHealth.swift` L175–208), which opportunistically reconnects to the last device.
  `unauthorized`/`unsupported` tear down a pending auto-reconnect explicitly (L106–123).
- **Stale-callback fencing**: disconnect callbacks are compared against a connection-generation timestamp, because iOS can deliver queued disconnects from before suspension on resume (L326–360).
- **Background-time behaviour**: on background, scanning stops and the auto-reconnect discovery timeout is cancelled. Timeouts are ignored while inactive (`BLEStateMachine.swift` L1033–1050, L1471–1480), since timers freeze when suspended.
- **scenePhase**: `MC1/MC1App.swift` L146–148 and L202–231. Background flushes logs and the DB inside a `beginBackgroundTask` (`MC1/Utilities/BackgroundTaskRunner.swift`, comment: a SQLite lock held at suspension kills the app with `0xdead10cc`).
  Active calls `handleReturnToForeground` (`AppState+Lifecycle.swift` L78–129): badge recompute, BLE health check (`checkBLEConnectionHealth`, `ConnectionManager+BLEHealth.swift` L89–149), expired-ACK check, resync if sync failed, restart battery loop.
- **BGTaskScheduler**: there's only one `BGAppRefreshTaskRequest`, used for battery: `MC1/State/BatteryRefreshScheduler.swift` (15 min earliestBeginDate), handled with SwiftUI `.backgroundTask(.appRefresh(...))` (`MC1App.swift` L150–152).
  It fetches radio battery if overdue "for quiet meshes where RX wakes are rare". Battery is otherwise piggy-backed on RX wakes (`BatteryMonitor.swift` L44, L116–130). BGTasks are not used for messaging.
- **Before-first-unlock launches**: a BLE restoration can relaunch the app before the phone has been unlocked since boot. The app waits for `isProtectedDataAvailable` before opening its store (`MC1App.swift` L44, L76, L97–112, L181–198).

## 5. Other notable pieces

- **Live Activity** (`MC1Widgets/MeshStatusLiveActivity.swift`, attributes `Shared/MeshStatusAttributes.swift`): connected state, radio battery, packets/min, unread count, disconnected time. Updated locally only.
- **Control Center control** (`MC1Widgets/MC1RadioControl.swift`, iOS 18 `ControlWidget`): it only opens the app (no radio access from the extension).
- No home-screen widgets with data, no Notification Service Extension, no app group shared storage, no Focus filters, no critical or time-sensitive alerts (no `interruptionLevel` usage).

---

## Mapping to React Native + Expo (dev client)

| MeshCore One mechanism | RN/Expo equivalent | Gap? |
|---|---|---|
| `bluetooth-central` background mode | `react-native-ble-plx` config plugin `modes: ["central"]` (writes `UIBackgroundModes`). Note: `isBackgroundEnabled` only affects the **Android** manifest (`plugin/build/withBLEAndroidManifest.js`). | — |
| State restoration (`RestoreIdentifierKey`, `willRestoreState`) | `new BleManager({ restoreStateIdentifier, restoreStateFunction })`. ble-plx's native adapter (MultiplatformBleAdapter 0.2.0) passes the identifier to `CBCentralManager` and emits a restore event with the peripherals, or `null` on first launch. **Construct the BleManager at JS module top level** (not inside a component effect) so it exists as soon as the bundle loads. | Medium: the central is created when JS loads, not in `didFinishLaunching` as Apple recommends. Usually works; if restores prove flaky, a small Expo module (AppDelegate subscriber) that owns the central is the fix. |
| Re-attach after restore (discover NUS, then subscribe RX) | In `restoreStateFunction`: `discoverAllServicesAndCharacteristicsForDevice` then `monitorCharacteristicForDevice(rx)`. ble-plx caches restored services but does **not** re-subscribe for you. | — |
| Adoption of a system-held link (`retrieveConnectedPeripherals`) | `bleManager.connectedDevices([NUS_UUID])` on launch/foreground, then connect/discover/monitor. | — |
| `NotifyOnNotification`, `NotifyOnDisconnection`, **`EnableAutoReconnect`** connect options | **Not exposed.** ble-plx iOS calls `connect(peripheral, options: nil)`. Only `timeout` is honoured, and `autoConnect` is Android-only. | **Yes, the main gap.** Without `EnableAutoReconnect`, iOS won't silently relink after a drop. Mitigation in pure JS: call `connectToDevice` **without a timeout** after a disconnect (a pending connect that iOS completes when the radio returns, and that survives suspension via restoration). Better: patch-package MultiplatformBleAdapter to pass the options, or write our own small Swift Expo module for the NUS transport (our own MIT code). |
| `didDisconnect ... isReconnecting` handling | `onDeviceDisconnected` then immediately re-issue the pending connect. | Minor |
| Bluetooth on/off (`centralManagerDidUpdateState`) | `bleManager.onStateChange(cb, true)`. On `PoweredOn`, reconnect to the last device ID. | — |
| `messagesWaiting` (0x83), then drain loop | meshcore.js emits the push. In JS, run the get-next-message loop through our single command queue until NoMoreMessages, **write to SQLite, post the notification, and finish in well under ~10 s** (that's iOS's usual budget per BLE wake). Keep it lean: no React re-render dependency, no network, batch SQLite writes in one transaction. | JS has to boot on a cold relaunch (bundle load ~1–3 s of that budget). Keep the bundle small. Use Hermes. Optionally wrap the drain in a `beginBackgroundTask` via a tiny native module (Expo has no JS API for it) to get ~30 s. |
| Local notifications, categories, reply action, badge | `expo-notifications`: `scheduleNotificationAsync({ content, trigger: null })`, `setNotificationCategoryAsync` with a `textInput` action, `setBadgeCountAsync`, `setNotificationHandler` (= willPresent), `addNotificationResponseReceivedListener` (= didReceive). Use `threadIdentifier`-style grouping via content (supported). | To verify: a background (non-foreground) text-reply on a cold-killed app. It may need the expo-notifications background task / `opensAppToForeground: false` path. Test on a device. |
| Suppress notifications during bulk resync | Same idea in our sync code. | — |
| `BGAppRefreshTask` for battery | `expo-background-task` (BGTaskScheduler, minimum ~15 min, iOS decides when) plus `expo-task-manager`. It **won't** keep BLE alive and is opportunistic. Fine for "check radio battery". Simpler: fetch battery on each RX wake, like MC1. | — |
| scenePhase active/background | `AppState` change listener (`active` = foreground resync, badge recompute, connection health check. `background` = stop scans, flush SQLite). | — |
| `beginBackgroundTask` around DB flush (0xdead10cc) | Not exposed by Expo. Keep SQLite transactions short. expo-sqlite in the app's own container (no app group) is low-risk. | Small native module if needed |
| Before-first-unlock relaunch | expo-sqlite files default to `CompleteUntilFirstUserAuthentication`. If the phone rebooted and hasn't been unlocked yet, opening the DB fails. Catch it, defer until unlocked. | Edge case (phone reboot during outage) |
| AccessorySetupKit picker (iOS 18) | No mature Expo module yet. Use the normal ble-plx scan + pairing PIN flow. ASK would need a native module (nice-to-have, not v1). | Optional |
| Live Activity / Control widget | Needs a native widget extension (e.g. `@bacons/apple-targets` or `expo-live-activity`). **Out of scope for v1.** | Later |
| APNs | Not needed (MC1 doesn't use any). Don't add `remote-notification`. | — |

**Android counterpart:** run the BLE link inside a **foreground service** (`foregroundServiceType="connectedDevice"`, persistent "Family radio connected" notification), e.g. via `react-native-ble-plx` + a small Expo module or a library like Notifee's foreground service. Use `autoConnect: true` on reconnect, and ask the user to exempt the app from battery optimisation.

## What I could not determine
- How many seconds MC1 actually needs per wake. The repo has no measurement, and the ~10 s figure is Apple's general guidance for BLE background events, not something MC1 documents.
- I didn't build or run MC1 or ble-plx. The behaviour above is from reading source only.
