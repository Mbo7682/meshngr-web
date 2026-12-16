# Using the stock MeshCore Companion protocol

Meshngr talks to a radio running **unmodified MeshCore Companion firmware** over the Companion Radio Protocol. The protocol frames come from the MIT-licensed `@liamcottle/meshcore.js` (v1.15.x). Meshngr adds its own transports and app logic on top. Nothing in this document comes from GPL-licensed code.

## Links to the radio

| Transport | Used on | Notes |
|---|---|---|
| `RnBleConnection` (`react-native-ble-plx`) | iOS, Android | Nordic UART Service `6E400001-B5A3-F393-E0A9-E50E24DCCA9E`. One BLE notification is one protocol frame. |
| `WebBleConnection` (Web Bluetooth) | Browser, Electron desktop | The desktop main process handles the device chooser. |
| `WebSerialRadioTransport` | Electron desktop | "Connect with a USB cable". |
| `FakeRadio` | All | Test radio. It speaks real Companion binary frames in-process. |

`MeshService` (`src/protocol/MeshService.ts`) sends commands through a single FIFO `CommandQueue` with timeouts, so commands never overlap.

## What the app asks the radio to do

The list below describes behaviour at app level. For byte-level details, read the MIT firmware and `meshcore.js`.

- **Identify and set up:** read device info and self info, set the radio name, set the clock, read the battery.
- **Radio settings:** set radio parameters (frequency, bandwidth, spreading factor, coding rate) from the preset picker in *Settings → Advanced*. `src/protocol/familyPreset.ts` holds the 27 official presets. Default: EU/UK Narrow, 869.618 MHz, 62.5 kHz, SF8, CR 4/8. The coding rate is sent as its denominator (8 for 4/8).
- **Contacts:** read the contact list, add contacts (from nearby adverts or a scanned code), remove contacts, reset a contact's path.
- **Messages:** send direct and channel (group) messages, and sync waiting incoming messages. Delivery confirmations update the status under each message.
- **Announcing:** the stock Companion only sends an advert when the app asks. Meshngr announces you during onboarding ("Say hello"), with *Tell everyone I'm here*, and automatically under the policy described in [ADVERT_UX.md](ADVERT_UX.md).
- **Routes:** path discovery, trace path and the RX log tell the app which helpers carried a message and how strong the signal was.
- **Map ping:** pinging a helper sends a trace to that helper. Pinging a contact sends a path discovery request. Both time out after 15 s (`MAP_PING_TIMEOUT_MS`).
- **Groups:** set channel slots on the radio. Groups are shared as `meshcore://channel/add?name=...&secret=...` codes.
- **Rooms:** log in to a MeshCore room server with a password (see [ROOM_ROUTING.md](ROOM_ROUTING.md)).
- **Location:** the app updates the radio's advertised position from the phone while the app is open, and prefers the radio's own GPS when it has one.

## Contact and group codes

`src/protocol/meshUri.ts` reads and writes MeshCore URIs:
- `meshcore://contact/add?name=...&public_key=...&type=...`
- `meshcore://channel/add?name=...&secret=...`
- raw advert packet hex in the form `meshcore://<hex>`

Open "#hashtag" groups derive their 16-byte secret from the SHA-256 of the normalised name. Anyone who knows the name can join, which is how MeshCore defines them.

## Further reading

- [FEASIBILITY.md](FEASIBILITY.md): why meshcore.js over BLE works.
- [ADVERT_UX.md](ADVERT_UX.md): adverts, last seen, reaching out.
- [ROUTE_COST.md](ROUTE_COST.md): airtime and battery cost of route resets and adverts.
- [ROOM_ROUTING.md](ROOM_ROUTING.md): room servers compared with direct contacts and channels.
- [IOS_BACKGROUND.md](IOS_BACKGROUND.md): iOS background Bluetooth behaviour.
