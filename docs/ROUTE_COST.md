# MeshCore route reset / advert cost (research, 2026-12-11)

> Research note from 2026-12-11, kept for background.

Sources: local clones, pulled 2026-12-11.
- MeshCore firmware `0ec9083` (2026-12-10). All paths are relative to `MeshCore/`.
- meshcore.js `af77cb0` (v1.15.1).
- Live preset list: https://api.meshcore.nz/api/v1/config (referenced by `docs/radio_presets.md:7`).

Nothing below was measured on hardware. Byte counts come from the code. Airtimes use the Semtech formula. Currents are datasheet or typical values, marked **[est]**.

## 0. Preset used
- **EU/UK (Narrow): 869.618 MHz / SF8 / BW62.5 / CR 4/8.** This is the current app preset from the live config API. It is also the firmware build default for freq/BW/SF (`platformio.ini:28-30`, `docs/companion_cli.md:114`, `docs/faq.md:192-194`). The firmware CR default is 5 (`examples/companion_radio/MyMesh.h:47-48`), so CR5 numbers are given too.
- 869.525 / SF11 / BW250 / CR5 is now labelled **"EU/UK (Deprecated)"** in the API.
- Preamble is 16 symbols (`src/helpers/radiolib/CustomSX1262.h:56`, the `begin(..., LORA_TX_POWER, 16, ...)` call). Header is explicit (RadioLib default) and CRC is on (`CustomSX1262.h:69`). LDRO is automatic and only applies when Tsym > 16 ms, so only SF12/BW125 here.
- TX power default: `LORA_TX_POWER=22` dBm on Heltec V3, T-Deck and RAK4631 (`variants/{heltec_v3,lilygo_tdeck,rak4631}/platformio.ini`). The generic fallback is 20 (`companion_radio/MyMesh.h:50-51`).

## 1. What "route reset" is
- `CMD_RESET_PATH = 13` (`examples/companion_radio/MyMesh.cpp:21`). The handler at `MyMesh.cpp:1308-1318` only sets `recipient->out_path_len = OUT_PATH_UNKNOWN`, schedules a lazy flash write and replies OK. **It transmits nothing: 0 bytes, 0 airtime.**
- The next DM then floods (`src/helpers/BaseChatMesh.cpp:492-495`), with timeout `500 + 16 x airtime` ms (`MyMesh.cpp:108-111, 875-877`). A direct send uses `500 + (6 x airtime + 250) x (hops+1)` (`MyMesh.cpp:878-883`).
- How the path is re-learned: the recipient sees a flood TXT_MSG, so it replies with a **PAYLOAD_TYPE_PATH** that carries the reversed route plus the ACK embedded as "extra". This reply is itself flooded (`BaseChatMesh.cpp:260-264`). The sender stores the new out_path and the ACK clears the timeout (`BaseChatMesh.cpp:364-379`). Later messages go direct. If a flood ACK arrives while we already hold a path, the firmware re-sends a reciprocal PATH directly (`handleReturnPathRetry`, `BaseChatMesh.cpp:381-402`).
- There is also an explicit **path discovery** command, `CMD_SEND_PATH_DISCOVERY_REQ = 52` (`MyMesh.cpp:55, 1642-1660`). It sends a flooded telemetry REQ of 9 B plaintext, which makes 22 B raw. The reply is a flooded PATH with the response embedded. meshcore.js does **not** wrap command 52.

### Wire format (`src/Packet.cpp:37-38, 52-63`; constants in `src/MeshCore.h`)
`header(1) [+ transport codes 4, only if a flood scope is set; none by default] + path_len(1) + path (1 B per hop, default hash size) + payload`.
Encryption = 2 B MAC + AES blocks padded to 16 B (`src/Utils.cpp:127-141`). Node hashes are 1 B (`PATH_HASH_SIZE 1`, `src/Identity.h:19-22`).
- **TXT_MSG** (`Mesh.cpp:488-509`, plaintext built at `BaseChatMesh.cpp:463-483`): dest 1 + src 1 + MAC 2 + enc(pad16(4 ts + 1 flags + text)). A 20-char text gives a 36 B payload, **38 B on air** at origin, +1 B per hop. A 160-char text (`MAX_TEXT_LEN`) gives 182 B.
- **PATH return with ACK** (`Mesh.cpp:448-485`): dest 1 + src 1 + MAC 2 + enc(pad16(1 path_len + n path + 1 type + 6 ack)). Up to 8 hops that is 20 B payload, **22 B on air**, +1 B per hop as it floods back.
- **ACK** (`Mesh.cpp:560-571`; 6 B ack hash at `BaseChatMesh.cpp:255-266`): 6 B payload, **8 B on air + hops**. Sent direct when a path is known, flooded otherwise (`BaseChatMesh.cpp:44-59`).
- **Cost of one reset cycle** (reset + next message): TXT 38 B out (flooded) + PATH 22 B back (flooded). The sender's own TX is the same as a direct send. The extra cost is that **every repeater** re-transmits both packets once.

## 2. Adverts
- Payload (`Mesh.cpp:404-438`): pubkey 32 + timestamp 4 + signature 64 + appdata ≤ 32 (`MAX_ADVERT_DATA_SIZE`). Appdata is 1 flags/type byte, optional lat/lon (8), then the name (`src/helpers/AdvertDataHelpers.cpp:4-29`).
  - A 10-char name without location gives a 111 B payload, **113 B on air**.
  - Name plus location: 1+8+10 = 19, so 121 B.
  - Maximum: 134 B.
- `CMD_SEND_SELF_ADVERT = 7` (`MyMesh.cpp:15, 1288-1307`): `cmd_frame[1] == 1` means flood (scoped by the default scope), anything else means zero-hop.
- **The stock Companion sends no periodic adverts and no boot advert.** There is no timer in `companion_radio`. `ENABLE_ADVERT_ON_BOOT` is used only by the repeater, room, sensor and secure_chat examples. Companion adverts only go out when the app asks.
- Repeater defaults (`examples/simple_repeater/MyMesh.cpp:1040-1044, 1183-1194, 1432-1443`):
  - `advert_interval = 1`, in units of 2 minutes, so a zero-hop advert every 2 min on new installs.
  - `flood_advert_interval = 47` h.
  - `flood_max = 64`, `flood_max_unscoped = 64`, **`flood_max_advert = 8` hops**, enforced in `src/helpers/RoutingPolicy.h:15-23` via `allowPacketForward` (`simple_repeater/MyMesh.cpp:562-565`).
- Repeaters **do re-flood flood adverts**. A valid advert goes through `routeRecvPacket` (`src/Mesh.cpp:250-286`), with de-dup via `wasSeen`, up to 8 hops.

## 3. Airtime (Semtech formula, preamble 16, explicit header, CRC on)
| packet (bytes on air) | Narrow SF8/62.5 CR4/8 | Narrow CR4/5 | Old EU SF11/250 CR5 | SF7/125 CR5 | SF12/125 CR5 (LDRO) |
|---|---|---|---|---|---|
| ACK direct (8-10) | 214 ms | 177 | 313 | 44-49 | 1253 |
| PATH+ACK (22) | 312 | 239 | 395 | 65 | 1745 |
| TXT 20 ch (38) | 443 | 321 | 518 | 90 | 2236 |
| TXT 160 ch (182) | 1623 | 1058 | 1624 | 300 | 6988 |
| ADVERT 10-ch name (113) | 1066 | 710 | 1092 | 198 | 4694 |
| ADVERT max (134) | 1230 | 812 | 1255 | 229 | 5349 |
Script: /workspace/meshcore-research/toa.py

## 4. Battery [est]
- SX1262 at +22 dBm draws **about 118 mA** (datasheet, DC-DC). RX is about 4.6-5.3 mA. The board baseline adds to that.
- Charge per TX at Narrow CR8:
  - Advert (113 B): 118 mA x 1.066 s = 126 mAs = **0.035 mAh**.
  - TXT flood (38 B): 0.015 mAh.
  - PATH (22 B): 0.010 mAh.
  - **A reset alone costs 0 mAh.** A reset followed by the next message costs the sender the same as a direct send (about 0.015 mAh). Each repeater spends about 0.025 mAh to re-transmit the TXT and the PATH.
- Advert timer per day:
  - 15 min (96/day): **3.4 mAh/day**, which is 0.34% of 1000 mAh or 0.17% of 2000 mAh.
  - 30 min (48/day): **1.7 mAh/day**, which is 0.17% or 0.08%.
- Idle baseline [est]: an ESP32-S3 with BLE (Heltec V3, T-Deck) at 40-100 mA uses about **960-2400 mAh/day**, so a 2000 mAh battery lasts roughly 1-2 days whatever we do. An nRF52 board (RAK4631, WisMesh Tag, T1000-E) at about 5-10 mA uses about 120-240 mAh/day. There a 15-min advert timer adds about 1.5-3%.
- Conclusion: the TX energy is negligible. The board's idle current dominates battery life, so choose nRF52 radios for outage use.

## 5. meshcore.js (`src/connection/connection.js`, `src/constants.js`)
- `resetPath(pubKey: Uint8Array(32)): Promise<void>` (l.1419). It resolves on OK and rejects on Err. The raw form is `sendCommandResetPath(pubKey)` (l.141).
- `sendAdvert(type): Promise<void>` (l.811), with `type` = `Constants.SelfAdvertTypes.ZeroHop (0)` or `.Flood (1)` (constants.js:132-135).
- `sendFloodAdvert()` (l.842) and `sendZeroHopAdvert()` (l.846). The raw form is `sendCommandSendSelfAdvert(type)` (l.89).
- Related: `setContactPath(contact, path)` (l.1393), `tracePath(path, extraTimeoutMillis=0)` (l.2243), and the `onPathUpdatedPush` event (l.433).
- Path discovery (command 52) is **not** wrapped. We would write the frame `[52, 0, pubkey32]` ourselves.

## 6. Built-in adaptive refresh?
- **No automatic path reset or flood fallback after ACK failure.** `txt_send_timeout` fires `onSendTimeout()` (`BaseChatMesh.cpp:1008-1011`), and the Companion implementation is empty (`MyMesh.cpp:885`). The firmware does not retry on its own. It returns `RESP_CODE_SENT` with `expected_ack` and `est_timeout`, and leaves retries to the app.
- The only adaptive behaviour is passive:
  - Every received PATH packet overwrites out_path (`BaseChatMesh.cpp:364-367`).
  - `handleReturnPathRetry` re-sends our path when the peer keeps flooding (`BaseChatMesh.cpp:345-347, 388-391`).
  - The attempt counter (0-3, extended >3) is carried in the message so retries de-dup correctly (`BaseChatMesh.cpp:466-480`).
- Duty-cycle limiter: `airtime_factor = 1.0` (`MyMesh.cpp:904`) means a budget of 1/(1+1) = **50%** per 1 h window (`src/Dispatcher.cpp:25-27`, `Dispatcher.h:155`). **This does not enforce the EU 10% limit.** An airtime factor of 9 would give 10%.

## 7. Verdict
- **Battery:** a 15-30 min timer is feasible. It costs ≤ 3.4 mAh/day, well under 1% of a 1000-2000 mAh pack. Per device duty cycle is also fine: 96 adverts x 1.07 s ≈ 103 s/day, about 0.12% vs the 10% allowed in 869.4-869.65 MHz.
- **Mesh:** a timer is a bad idea there.
  - A periodic **path reset** is pointless. It turns every next DM into a flood out and a flood back, which costs every repeater airtime, and it fixes nothing that the ACK-timeout logic wouldn't fix anyway.
  - Periodic **flood adverts** are worse. Each one is re-transmitted by every repeater within 8 hops. With 30 repeaters that is about 30 s of shared channel per advert. With 6 family radios every 15 min, that is about 12 min/hour of channel time, roughly 20% of the channel. This is poor etiquette, and repeater operators commonly run a flood advert only every ~47 h.
- **Recommended approach:**
  1. App-level retry: send, wait `est_timeout`, retry direct up to 2x (attempt 1-2), then `resetPath()` and resend as flood (attempt 3). This re-learns the path through the PATH return.
  2. `sendZeroHopAdvert()` on app open / BLE connect, throttled to once per hour or less (0.035 mAh, no relays).
  3. `sendFloodAdvert()` only at provisioning, from a manual "announce me" button, or at most once a day.
  4. In an outage, "last heard" comes from any received packet or advert, not from polling.
  5. Optionally set the airtime factor to 9 to respect EU 10%.
