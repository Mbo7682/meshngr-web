# ADVERT_UX: staying in touch, last seen, and "reaching out"

> Design note from 2026-12-12, kept for background. The app is now called **Meshngr**. Some screen details may have changed since.

Family MeshCore Companion App. Field-test iteration, 2026-12-12.
Trigger: Michael took a radio about 160 km from home. Nothing got through until the radios had announced themselves again, and it was unclear why.

Sources (all read locally, nothing copied):
- Firmware: `/workspace/meshcore-research/MeshCore` at `0ec9083` (MIT). Paths below are relative to it. `CR` = `examples/companion_radio/MyMesh.cpp`, `BCM` = `src/helpers/BaseChatMesh.cpp`.
- meshcore.js: `/workspace/meshcore-research/meshcore.js` at `af77cb0` (v1.15.1, MIT). `CJS` = `src/connection/connection.js`.
- MeshCore One (GPL-3.0) was **not** opened for this document. Everything here comes from the MIT firmware and MIT library, so nothing in it carries GPL code.
- Nothing here was measured on hardware. Line numbers are from the code. Airtimes come from `toa.py` (Narrow preset, SF8 / 62.5 kHz / CR 4/8). Battery numbers are estimates, using 118 mA at TX as in ROUTE_COST.md §4.

Screens: `12a…12g` and the overview `13-overview-advert-ux.png` in this folder. See §4.

---

## 0. The short version

1. **The stock Companion never announces itself.** There is no timer in `companion_radio`. It sends an advert only when the app asks (`CR:1288-1307`). After a move or a power-off, nobody knows where you are until the app announces you. That matches the field test.
2. **An advert alone does not fix a stale route.** An advert makes the other radios learn your name, key and time. It does **not** set their stored route to you (`BCM:123-203` only updates name, type, location, `last_advert_timestamp`, `lastmod`). A route is learned only from a flood message's PATH reply, from path discovery, or because we write it ourselves. A dead stored route is the real cause of "silence": the firmware sends direct along the old route and never retries or falls back (`CR:885`, empty `onSendTimeout`).
3. **A radio that was off wakes with a wrong clock, and its adverts get rejected.** Boards without a hardware RTC start from a hard-coded date (15 May 2024, `src/helpers/ArduinoHelpers.h:6-11`). The advert carries that time (`src/Mesh.cpp:418-420`). Receivers drop any advert whose timestamp is not newer than the last one they stored: `BCM:135`, "Possible replay attack". The clock can only be moved forward (`CR:1278-1287`). **First action on every connect: set the radio's clock, before any advert.** This is probably the biggest hidden cause of "the advert did nothing" after a power-off. It needs verifying on hardware (§8).
4. **What we can show for real:** a pulse from your radio, the helper radios within direct range that answer it (name, how well they heard you), further helpers we overhear passing your call on, and the complete route once the other radio answers. **What we can never show:** helpers farther away that heard but did not repeat, the geography, or why someone is silent.
5. **Policy in one line:** set the time, announce quietly (zero-hop) when the app opens, announce widely (flood) rarely, and when someone is stale: scan for helpers, ping them silently, and fall back to resetting the route and flooding the real message. All of it capped at about 1 mAh a day.

---

## 1. What the stock protocol exposes

Legend: **REAL** can be shown as fact. **PARTIAL** real with limits. **NO** not available.

### 1.1 Adverts: flood vs zero-hop

| Fact | Where | Verdict |
|---|---|---|
| `CMD_SEND_SELF_ADVERT = 7`. Second byte `1` = flood, anything else = zero-hop. Flood uses the default scope and `path_hash_mode+1` byte hashes. | `CR:15`, `CR:1288-1307` (flood `1300`, zero-hop `1302`), `CR:478-504` | REAL |
| Zero-hop is heard only by radios in direct range. It is never relayed. Flood is re-broadcast by every repeater that allows it, up to `flood_max_advert = 8` hops by default. | `src/Mesh.cpp:717`, `examples/simple_repeater/MyMesh.cpp:1043`, `src/helpers/RoutingPolicy.h:21` | REAL |
| Advert = pubkey 32 + timestamp 4 + signature 64 + name etc. About 113 B, 1.07 s on air, 0.035 mAh. | `src/Mesh.cpp:404-438`, ROUTE_COST.md §2-4 | REAL |
| Companion never sends adverts by itself. Repeaters do (zero-hop every 2 min on new installs, flood every 47 h). The repeater's interval is the operator's choice. | `examples/simple_repeater/MyMesh.cpp:1040-1044, 1183-1194, 1432-1443` | REAL |
| meshcore.js: `sendAdvert(type)` `CJS:811`, `sendFloodAdvert` `842`, `sendZeroHopAdvert` `846`; constants `src/constants.js:132-135`. | | wrapped |
| Adverts can carry our location. Turn it off for family radios (privacy, and 8 B less airtime). | `CR:1290-1294` (`advert_loc_policy`), set via `CMD_SET_OTHER_PARAMS` byte 3, `CR:1479-1494` | setting |

### 1.2 Hearing an advert: pushes, `last_advert`, `lastmod`

| Fact | Where | Verdict |
|---|---|---|
| Advert from a **known** contact: push `0x80` with the 32-byte key only. From an **unknown** node: push `0x8A` with the full contact record. Both are sent only while a phone is connected. | `CR:359-368`, `CR:117,127`; meshcore.js `CJS:427`, `CJS:529-545` | REAL, but missed if the app is not connected |
| `last_advert_timestamp` = the **sender's** clock. `lastmod` = **our radio's** clock when we last heard from them. | `src/helpers/ContactInfo.h:16-17` | REAL |
| `lastmod` is updated by: an advert (`BCM:200`), a plain text from them (`BCM:250`), a signed text (`BCM:305`), a PATH reply (`BCM:368`). **Not** by an ACK, a channel message or a trace. | `BCM` lines as listed | REAL, with gaps |
| The contact record, including both timestamps and the stored route, is returned by `getContacts`. meshcore.js parses `outPathLen`, `outPath`, `lastAdvert`, `lastMod`. | `CR:171-195`; `CJS:568-574` | REAL |
| **Replay rule:** an advert whose timestamp is not newer than the stored `last_advert_timestamp` is dropped silently, with no push and no `lastmod` update. | `BCM:135-138` | REAL, and a hazard (§0.3) |
| **Clock:** the radio's clock starts at 15 May 2024 unless a hardware RTC exists. Several nRF52 variants (rak4631, heltec_t114, xiao_nrf52, mesh_pocket, thinknode_m8) use the volatile one. `CMD_SET_DEVICE_TIME` only accepts a time **not earlier** than the current one, otherwise ERR. meshcore.js: `setDeviceTime` `CJS:1203`, `syncDeviceTime` `CJS:1234`. | `src/helpers/ArduinoHelpers.h:6-14`, `variants/rak4631/target.cpp`, `CR:1278-1287` | REAL, needs hardware check |

Practical consequences:
- A `lastmod` earlier than 2025-01-01 means "the radio's clock was not set when it heard this". Treat it as unknown.
- Convert `lastmod` to wall-clock with the offset from `CMD_GET_DEVICE_TIME` (`CR:1274`) at connect, not the phone's clock.
- Keep our own `lastHeardAt` per contact in the app, from events we see live (message, ACK, PATH reply, advert, discovery reply). That covers what `lastmod` misses (ACKs) and what we missed while disconnected.

### 1.3 Route: `out_path`, `out_path_len`, PathUpdated

| Fact | Where | Verdict |
|---|---|---|
| `out_path_len` byte: low 6 bits = number of helpers, top 2 bits = hash size − 1. `0xFF` = unknown. `0` hops = direct. `out_path` = the helper hashes in order from us to them. | `src/Packet.h:79-81`, `src/Mesh.cpp:449`, `src/helpers/ContactInfo.h:6` (`OUT_PATH_UNKNOWN`), `CR:171-195` | REAL |
| Hash size comes from the **originator's** `path_hash_mode`: 0 = 1 byte (default), 1 = 2 bytes, 2 = 3 bytes. Each repeater appends its own hash at that width. Set with `CMD_SET_PATH_HASH_MODE`. | `src/helpers/CompanionNodePrefs.h:49`, `CR:1495-1499`, `src/Mesh.cpp:338-349` | REAL. meshcore.js has no setter |
| **Gotcha:** meshcore.js reads `outPathLen` as a **signed** byte (`CJS:568`). With 3-byte hashes the value is ≥ 0x80 and shows up negative. Mask it: `hops = len & 63`, `size = (len >> 6) + 1`, unknown = `len === 0xFF`. | | bug to avoid |
| The stored route is replaced whenever a PATH packet arrives, and a PathUpdated push `0x81` (key only) follows. It is **not** changed by an advert. | `BCM:364-370`, `CR:396-401`, `CJS:433` | REAL |
| Where the route comes from: we flood a message → the receiver answers with a PATH packet holding the route our flood took → we store it. The receiver does the same in reverse (reciprocal path, sent direct). | `BCM:260-264`, `src/Mesh.cpp:150-177` | REAL |
| `resetPath` clears the route (0 B on air). The next message floods. `CR:1308-1318`; meshcore.js `CJS:1419` | | REAL |
| We can **write** a route: `setContactPath` `CJS:1393` → `CMD_ADD_UPDATE_CONTACT` `CR:1319`. | | REAL |

### 1.4 Delivery: SendConfirmed and round-trip time

| Fact | Where | Verdict |
|---|---|---|
| `RESP_CODE_SENT` returns `expected_ack` (4 B), `est_timeout` (ms) and a flag for flood/direct. Flood timeout = 500 + 16 × airtime; direct = 500 + (6 × airtime + 250) × (hops+1). | `CR:1146-1160`, `CR:101-111`, `CR:872-883` | REAL |
| ACK arrives → push `0x82` with `ack` (4 B) and `trip_time` (4 B, ms, measured by the radio from send to ACK). | `CR:404-421`; meshcore.js `CJS:439-443` (`ackCode`, `roundTrip`) | REAL |
| An ACK proves the contact's radio received our message **and** that its return path worked. It says nothing about which helpers. Only the first matching ACK counts (8-entry table). | `CR/MyMesh.h:261-262` | REAL |
| Firmware never retries on its own. | `CR:885`, `BCM:1008-1011` | REAL |

### 1.5 Trace path (per-hop signal)

| Fact | Where | Verdict |
|---|---|---|
| `CMD_SEND_TRACE_PATH = 36`: we give a list of hashes; a **direct** packet visits them in order. Each node that matches its own hash appends the SNR it heard (×4) and forwards. The node that finds the list exhausted pushes `0x89` with the hashes, the per-hop SNRs and its own final SNR. | `CR:1804-1830`, `src/Mesh.cpp:42-66`, `CR:842-870` | REAL |
| A hash may appear twice (out and back). The packet hash includes `path_len` for TRACE exactly so that revisiting works. So `[A, B, A]` returns to us with 3 SNR values + our own final SNR. | `src/Packet.cpp:45-47` | REAL |
| It only visits nodes that **forward**. Repeaters do. Family companions do not (they forward only if "repeat" is on, `CR:474-476`). So we can trace **to the helper next to Hanna, not to Hanna**. | | REAL, limited |
| It needs hashes we already know. It **discovers nothing**. | | NO discovery |
| meshcore.js: `tracePath(path, extraTimeoutMillis)` `CJS:2243`; `onTraceDataPush` `CJS:514-527` assumes 1-byte hashes (`pathSnrs` length = `pathLen`). Firmware sends `path_len >> path_sz` SNRs. Fine for 1-byte hashes, wrong for 2-3 byte ones. | | wrapped, 1-byte only |
| Cost: about 15 B going out, 19 B coming back, 0.28 to 0.31 s per hop transmission, 0.009 mAh. | `toa.py` | measured by formula |

Use: "Check route again". A route check costs one direct packet and tells us whether the stored helpers still answer, with a real signal per link.

### 1.6 RX log: the key to "who heard us"

| Fact | Where | Verdict |
|---|---|---|
| `PUSH_CODE_LOG_RX_DATA 0x88`: **every** LoRa frame the radio receives, before any filtering: SNR×4, RSSI, then the raw packet (header, optional transport codes, path_len, path hashes, payload). Includes packets for other people, and **our own flood packets being repeated by helpers**. Dropped only if longer than the frame limit. | `src/Dispatcher.cpp:199` (called before parsing), `CR:292-303`; meshcore.js `CJS:476-482` (`lastSnr`, `lastRssi`, `raw`) | REAL |
| Packet layout: `src/Packet.cpp:52-63`, route bits `src/Packet.h:14-17`, type bits `19-30`. We write our own small parser from that spec. | | REAL |
| From it we learn, for free (0 air): zero-hop adverts from helpers (their full key + name + signal); hop count and helper hashes of any flood packet (**last hash in the path = the node we heard directly**); our own advert/message coming back through a nearby helper, which is the real "this helper picked me up". | | REAL |
| It is pushed only while the phone is connected. Adverts are not decrypted for us. Names in adverts are unauthenticated (anyone can claim any name), which is acceptable for display. | | caveat |
| `PUSH_CODE_RAW_DATA 0x84` is **not** a general tap. It is for `PAYLOAD_TYPE_RAW_CUSTOM` only. | `CR:819-838`, `src/Packet.h:32` | NO |

### 1.7 Helpers that heard us: what is and is not knowable

| Question | Answer |
|---|---|
| Can the radio tell us which repeaters heard our advert? | **No, not directly.** There is no "heard-by" report. |
| Which can we know for real? | (a) **Direct-range helpers, on demand**: the zero-hop **node discovery** request (below). (b) **Helpers whose repeat of our packet we can hear**: RX log (§1.6). (c) **The whole route, afterwards**: from the reply (§1.8, §1.9). (d) **Per-link signal on a known route**: trace (§1.5). |
| Which can we never know? | A helper out of our hearing that received and repeated our packet; a helper that received but did not repeat; the other radio's own reception quality of the last step; geography (there is no position unless the helper advert includes it, and we do not rely on it). |
| IDs | Path hashes are **1 byte** by default (256 values, collisions likely beyond a few dozen helpers); 2-3 bytes if `path_hash_mode` is raised. Names come from the helper's **own advert** (full key → name) and from node-discovery replies (8-byte or full key). A 1-byte hash maps to a name only if exactly one known helper matches. Otherwise the UI says "a helper". |

**Node discovery (control data), a zero-hop "who is near me?"**
- Companion sends it with `CMD_SEND_CONTROL_DATA = 55` and a payload whose first byte has the top bit set: `CR:2006-2013` (`sendZeroHop`). Payload: `0x80 | prefix_only`, `type_filter` (bit `1<<ADV_TYPE_REPEATER` = `0x04`), `tag` (4 B), optional `since`. Spec: `docs/payloads.md:303-320`.
- Each repeater that hears it replies zero-hop (random delay, widened ×4) with its **own key (8-byte prefix if asked)** and **the SNR at which it heard our request**: `examples/simple_repeater/MyMesh.cpp:921-952`. Repeaters with forwarding off or "hidden" stay silent, and replies are rate-limited per repeater (`discover_limiter`).
- We receive each reply as push `0x8E` with our SNR/RSSI of the reply: `CR:797-817`; meshcore.js `CJS:500-512`. **meshcore.js has no wrapper to send command 55**, so we write the frame ourselves.
- This is the one mechanism that really gives "these helpers heard me, at this strength, right now". It covers **direct range only**.
- Cost: request 8-12 B ≈ 0.21-0.25 s on air; each reply (prefix mode) 14 B ≈ 0.28 s. About 0.01 mAh for us.

### 1.8 Path discovery requests

| Fact | Where | Verdict |
|---|---|---|
| `CMD_SEND_PATH_DISCOVERY_REQ = 52` exists in current firmware. It floods a 9-byte telemetry request to a contact. We get `RESP_CODE_SENT` with a tag and `est_timeout`. | `CR:55`, `CR:1642-1668` | REAL |
| The contact's radio answers (no app needed, no user-visible message). We receive push `0x8D`: `[reserved][pubkey 6 B][out_len][out hashes][in_len][in hashes]`. **Both directions** of the route, as the helpers' hashes. | `CR:766-795`, `CR:130` | REAL |
| It does **not** change the stored route; the base-class handler is bypassed on purpose (`return false`). We apply it ourselves with `setContactPath`. | `CR:790` | REAL |
| The other radio replies **only if its telemetry mode allows it**. Default is DENY. Needs `telemetry_mode_base = ALLOW_ALL (2)` (or flags + a per-contact flag) on **every family radio**. Provision it in the admin wizard. | `src/helpers/CompanionNodePrefs.h:8-10, 27`, `CR:626-653`, `CR:1479-1487` | REAL, needs provisioning |
| meshcore.js: **no wrapper**, and `PushCodes` lacks `0x8D` (`src/constants.js:99-111`). `setOtherParams` sends only the 2-byte form (`CJS:334-339`), which leaves telemetry untouched. We write both frames ourselves. | | to build |
| Cost: request 22 B ≈ 0.31 s; reply ≈ 40 B ≈ 0.48 s. About 0.010 mAh for us. | `toa.py` | formula |

### 1.9 How a reply flood gives us the return path

- We flood a message (or a discovery request). Each repeater appends its hash (`src/Mesh.cpp:344-357`). The receiver builds a PATH packet from the accumulated list and floods it back with the ACK inside (`BCM:256-264`). On arrival, **our** radio stores the list as `out_path` (`BCM:364-370`) and pushes `0x81`.
- That PATH packet itself collected the helpers it passed through on the way **back**. Our radio sees that as the reciprocal path (`src/Mesh.cpp:150-177`).
- So after one successful flood exchange both sides hold a route. Direct sends then use it.
- A free route from an advert: a flooded advert from Hanna arrives with her helpers' hashes in order Hanna → us. **Reversed**, that is a candidate route to her. It can be written with `setContactPath` at no airtime cost. Treat it as a guess: links can be one-way. If the first direct send fails, reset and flood.
- Direct-send quirk: a direct ACK that comes back flooded makes the firmware re-send our path (`BCM:381-402`). No app work.

### 1.10 Other facts that matter

- **Contacts must exist on both sides.** A DM from someone the receiver does not have as a contact is dropped silently: `src/Mesh.cpp:190` ("recv matches no peers"). If one radio lost the contact (reset, evicted, auto-add off), no route work helps until an advert/QR re-adds it. Auto-add rules: `CR:306-341`; table size 100 (`CR/MyMesh.h:58`).
- **Channel (family chat)** always floods, has no ACK and no route. It is unaffected by stale routes. That is why a stale-route problem shows up as "direct messages fail, group chat works".
- **Radio stats** (`CMD_GET_STATS`): `uptime_secs` (reboot detection), battery mV (`CR:1905-1914`), noise floor, last RSSI/SNR and **cumulative `tx_air_secs`** (`CR:1923-1935`); meshcore.js `getStatsCore/Radio` `CJS:1992-2003`, parsing `CJS:657-678`. The airtime counter is the ground truth for our budget (§3.4).
- **Airtime limiter:** the firmware's own limit is 50% per hour (`airtime_factor = 1.0`, `CR:904`), which is **not** the EU 10% rule. Our policy must be far below it by itself.

### 1.11 What is impossible, plainly

1. Asking the network "which repeaters heard my advert?" Not in the protocol.
2. A map or distance. There is no position of helpers unless they put it in their advert, and distances from SNR are not meaningful.
3. Knowing **why** someone does not answer (off, flat, far, or lost our contact).
4. Following a message beyond the farthest helper we can hear, or a trace to a family radio (it does not forward).
5. Discovering helpers farther than direct range **on demand**, except by flooding a real packet and listening for echoes and the reply.
6. Pushes while the phone is not connected: advert, RX log and discovery results are missed. The radio still updates `lastmod` and the stored route, so the app catches up by re-reading contacts on connect.

---

## 2. What the screens may claim

| Element in "reaching out" | Source | Real? |
|---|---|---|
| "Called out" check | `OK` reply to the send command | REAL |
| Pulse rings from "You" | none | **DECORATIVE** |
| Helper appears near you, with name and signal bars | node-discovery reply (§1.7), or our own packet repeated (§1.6) | REAL |
| Helper positions on screen | none | **DECORATIVE** (order only) |
| Chain "You → helper → helper" growing | RX log of a repeated flood with 2+ hashes (§1.6) | REAL for stops we hear |
| Dashed line with "?" | nothing known | honest placeholder |
| Full route lit up, "Reached Hanna" | PATH reply / discovery `0x8D` / ACK (§1.8, §1.9) | REAL |
| "52 s" | app timer; ACK `roundTrip` (§1.4) for the message itself | REAL |
| Signal bars per helper | SNR from discovery reply or trace | REAL for that link. Mapping to words is our rule (§3.6) |
| "Last step to Hanna: not measured" | trace cannot reach a non-forwarding radio | honest |

Rule for the UI: **never draw a stop we have not seen.** Unknown stays dashed.

---

## 3. Automatic advert and route policy

### 3.1 Principles
1. The user never types "advert" or "ping". Everything starts from things they already do: open the app, open a chat, press send.
2. Cheapest first: look at what the radio already knows (0 B), then zero-hop (heard only nearby), then flood (every helper repeats it).
3. Never announce before the clock is set (§0.3).
4. Quiet by default: a family of 6 must not hog a shared channel (ROUTE_COST.md §7).
5. Everything is a queue job with a cap. No loops.

### 3.2 Triggers

| # | Trigger | What happens (in order) | Air |
|---|---|---|---|
| T1 | **App start / BLE connect** | 1. `setDeviceTime` (fails harmlessly if the radio is already ahead). 2. Read contacts (`lastmod`, routes), stats (uptime, `tx_air_secs`). 3. If `last zero-hop advert` > 60 min: **zero-hop advert**. 4. If the radio rebooted since last session (uptime lower than before), or last flood advert > 6 h: **flood advert** (once). | 0-2 adverts |
| T2 | **Reconnect** | Same as T1, but ignore reconnects within 10 min of the last run. | 0 |
| T3 | **Radio was off or I moved** | Signals: reboot detected (uptime reset); our radio's clock was unset when we connected (§1.2); **no known helper heard for 6 h while connected**; the first helper of a stored route not heard for 6 h; user taps "Tell everyone I'm here"; optionally a big phone-location change (only if Michael wants the location permission). Action: mark all routes "unverified", **flood advert** (min 30 min between), then run **node discovery** to find helpers. | 1 flood + 1 scan |
| T4 | **Open a chat with a contact not heard for ≥ X h** (X = 6 h, admin-tunable; or never heard) | Start "reaching out" in the background as the chat opens (§3.3), so the route is ready by the time the message is typed. At most once per contact per 30 min. | up to ~1 s |
| T5 | **Failed send** (no ACK within `est_timeout`) | Retry ladder (§3.3). | see below |
| T6 | **Sign of life** (advert/message/ACK from a contact with queued messages) | Send the queue now. If the advert carried a path, apply its reverse (§1.9) first. | 0 |
| T7 | **"Try again now"** | Same as T4 but ignores the per-contact limit once. | up to ~1 s |

### 3.3 The "reach" ladder (stale or unknown route)

Zero-hop vs flood rule: **zero-hop** when the point is to be seen by whoever is next to us (opening the app, finding helpers). **Flood** when the point is to be seen by someone far away (after a move/off, or to reach a stale contact).

Fits the earlier "retry, then reset path, then flood" rule: that rule still applies for contacts with a **fresh, verified** route. For a **stale or unknown** route, skip the direct retries (the stored route is probably dead) and go straight to rediscovery.

```
send(contact, text):
  save message locally (status: waiting)
  if route fresh (heard < 30 min or route verified < 6 h) and route known:
      attempt 0: direct send; wait est_timeout
      attempt 1: direct send again; wait est_timeout
      attempt 2: resetPath(contact); flood send (this is the old "retry, reset, flood")
      -> on ACK: done.  -> on failure: go to REACH
  else REACH

REACH (shown as "Reaching out…"):
  R1  node discovery (zero-hop, ~0.25 s). Collect helper replies for ~6 s.
      zero replies and nothing heard for 6 h -> "No helpers in range right now" (calm, real)
  R2  if last flood advert > 2 h: flood advert (1.07 s)
  R3  path discovery to the contact (flood, ~0.31 s). wait est_timeout (≈ 5-9 s)
      got 0x8D -> setContactPath(out_path); verified = now; send the real message DIRECT; wait for ACK
      none     -> remember "discovery unsupported" for 24 h and fall through
  R4  resetPath(contact); flood the real message (attempt counter +1). The PATH reply stores the route.
  R5  background retries of R4 at +2 min, +10 min, +1 h, then hourly, up to 24 h
      each retry is one flood message (0.44 s for a short text) and nothing else
  at any time: sign of life (T6) -> send immediately
  after 24 h: stop, keep the message, status "Couldn't reach"; sending resumes on T6 or manual retry
```

Why path discovery before the real message: it is silent for the receiver, it returns both directions of the route as hashes **before** we deliver, and the radio answers without their app open. Why the flood-the-message fallback: it works on any firmware and needs no telemetry permission. If a family radio isn't provisioned for telemetry, R3 times out once and the app falls back; no user-visible difference.

### 3.4 Rate limits and airtime/battery budget

Numbers are airtimes from `toa.py` at the app preset and 118 mA at TX.

| Packet | Bytes | Air | Charge |
|---|---|---|---|
| Advert, 10-char name, no location | 113 | 1.066 s | 0.035 mAh |
| Advert via 3 helpers | 116 | 1.10 s | 0.036 mAh |
| Node-discovery request | 8-12 | 0.21-0.25 s | ≈ 0.008 mAh |
| Path-discovery request | 22-25 | 0.31-0.35 s | 0.010-0.011 mAh |
| Discovery reply (≈3 helpers) | ≈ 41 | 0.48 s | 0.016 mAh (their radio) |
| Trace, out and back via 2 helpers | 15 → 19 | 0.28-0.31 s | 0.009-0.010 mAh |
| Short message, flood | 38 | 0.44 s | 0.015 mAh |

**Caps (app side, per radio; the app tracks them, not the firmware):**

| Action | Minimum gap | Max per 24 h (automatic) |
|---|---|---|
| Zero-hop advert | 30 min | 8 |
| Flood advert | 2 h (30 min if the user taps the button) | 4 automatic, 6 including taps |
| Node discovery | 5 min | 20 |
| Path discovery per contact | 5 min, max 3 per hour | 12 per contact |
| Background message retries | schedule in §3.3 | 24 h window per message |

**Ledger.** Read `tx_air_secs` (`CR:1923-1935`) on connect and every 15 min. Housekeeping traffic (adverts, discovery, trace; **not** real messages) must stay ≤ **36 s per rolling hour (1%)**, a tenth of the 10% EU limit for 869.4-869.65 MHz. At the cap the app postpones housekeeping and never blocks a real message.

**Worst case with the caps above** (own radio only):
- 8 zero-hop + 6 flood adverts = 14 × 1.07 s ≈ **15 s/day**, 0.49 mAh.
- 50 discovery pings × 0.31 s ≈ **16 s/day**, 0.51 mAh.
- Total ≈ **31 s/day (0.04% duty), about 1 mAh/day.**
- Typical day (6 app opens, 1-2 floods, ~10 pings, 5 scans) ≈ **12-15 s, about 0.5 mAh.**
- A fixed 15-minute advert timer would cost 3.4 mAh/day (ROUTE_COST.md §4). This policy costs about a third.

**Shared-channel cost (not our battery).** A flood advert is repeated once by every helper in reach. With 10 helpers: ≈ 10.7 s of channel time per advert. 6 radios × 3 flood adverts a day × 10 helpers ≈ **192 s/day, 0.22%** of the channel. That is the reason flood adverts are rare and zero-hop is the default.

**Radio idle current dominates battery life** (ROUTE_COST.md §4), so none of this changes battery life noticeably.

### 3.5 Where "last seen" comes from

```
lastHeardAt(contact) = max(
   radio.lastmod  (converted with the radio clock offset; ignored if < 2025-01-01 or > now+1h),
   app events: message from them, ACK from them (SendConfirmed), PathUpdated, Advert/NewAdvert,
               discovery reply 0x8D, family-chat message whose name prefix is theirs )
hops(contact)       = hop count of the most recent attributable packet, else out_path_len & 63
helpersNamed        = names resolved from the helper book (§1.7), else "a helper"
routeVerifiedAt     = last ACK, PATH reply, discovery reply or trace over the stored route
```

Four states (colour = dot in the contact list):

| State | Rule | Dot |
|---|---|---|
| Fresh | heard < 30 min | solid orange |
| Earlier today | 30 min - 6 h | muted orange |
| Stale | ≥ 6 h | grey ring |
| Never | no sign of life ever | dashed ring |

### 3.6 Wording

No "repeater", "advert", "flood", "hop", "SNR", "path" in the normal UI. Say **helper** for a repeater and **reaching out** for the whole procedure. "Announce" appears only in the settings button text as "Tell everyone I'm here". If a technical word is unavoidable, it stays in the optional sheet or the admin screen.

| Situation | Contact list line | Chat header |
|---|---|---|
| < 1 min | Heard just now | Heard just now |
| < 60 min | Heard 3 min ago | Heard 3 min ago |
| < 6 h | Heard 2 h ago | Heard 2 h ago |
| later today | Heard today at 08:14 | Heard today at 08:14 |
| yesterday | Not heard since yesterday | Not heard since yesterday |
| < 7 days | Not heard since Tuesday | Not heard since Tuesday |
| older | Not heard for 9 days | Not heard for 9 days |
| never | Not heard yet | Not heard yet |
| direct (0 helpers) | right side: Nearby | in range · nearby |
| via helpers | right side: 2 helpers | 2 helpers |
| stale or never, tap affordance | second line: Tap to reach out / Tap to say hello | |

Signal words for a helper link (SF8 on the Narrow preset needs about −10 dB SNR to decode, so SNR + 10 is the margin): **Strong** margin ≥ 10 dB, **Good** 5-10 dB, **Weak** < 5 dB. Mapping is ours, not a firmware term. Thresholds need real-radio calibration.

Status text during reaching out:
- "Called out", "3 helpers heard you", "Waiting for Hanna's radio…", then "Reached Hanna · 2 helpers · 52 s".
- Timer visible, plus "You can leave this screen. We'll keep trying…".
- Failure is calm and says what we know, not why: "Your call reached 3 helpers, but none could pass it on. Hanna's radio may be off or far away." No red, no "error".
- No helpers heard at all: "No helpers in range from here. Messages only reach family who are close by." That is true and actionable.

---

## 4. Screen notes

| File | Purpose | Notes |
|---|---|---|
| `12a-home-last-seen.png` | Home list with all four states | Mor fresh + "Nearby"; Far earlier today + "2 helpers"; Hanna stale with "Tap to reach out"; Oliver never. A one-line legend sits under the list (could move to help). Status card says "Family can find you · checked 12 min ago" (what T1 achieved). |
| `12b-reaching-out.png` | Chat opened or message sent to a stale contact | Pinned card, not a modal. Pulse and growing chain. Steps list: Called out / helpers heard you / waiting. Timer. The composer stays usable. |
| `12c-reached.png` | Success | Card turns green, route lit. Message shows two ticks and "Delivered · 52 s". Header changes to "Heard just now · 2 helpers". Button opens 12e. After a few seconds the card collapses to a one-line chip. |
| `12d-could-not-reach.png` | Gave up the active attempt | Calm. Message is saved. States the next automatic try. Two actions: Try again now, Tell the whole family (opens the family chat with a prefilled note, user must still press send). |
| `12e-route-details.png` | Tap for details | Helpers by name, stop number, signal in words. Summary: stops, time, last step not measured. "Check route again" runs a trace (§1.5). |
| `12f-staying-in-touch.png` | Settings | Two toggles (both on), status rows, one button for T3. Battery line. |
| `12g-reaching-out-storyboard.png` | Design/implementation reference | Five steps of the visualization, each tagged REAL DATA / DECORATIVE / UNKNOWN. |
| `13-overview-advert-ux.png` | Overview sheet | All screens plus storyboard. |

Design notes:
- Palette, type and frame are the existing system (orange on navy, IBM Plex Sans). New: green is used **only** for "reached/confirmed" (check, route, strong signal), so the colour carries meaning.
- Orange rings around avatars mean "heard recently"; grey ring = a while ago; dashed = never. Nothing red anywhere in this flow.
- Helper icon is a small tower. Names are what the helper's owner called it. A helper we can't name shows as "A helper".
- Pulse ring and node placement are schematic. The storyboard says so explicitly.
- Respect "Reduce Motion": replace the pulse with a static ring and let the chain appear without animation.

---

## 5. Implementation notes for the scaffold

New modules (suggested, names follow the existing layout in `src/protocol/`):
- `rawPacket.ts`: parse a `0x88` frame into header/route type/path hashes/payload/type, from the layout in `src/Packet.cpp:52-63`. Pure functions, unit-testable with the fake radio.
- `helperBook.ts`: map from key prefix → name, built from adverts in the RX log, from discovery replies and from `getContacts` entries of type repeater. 1-byte hash → name only when unique.
- `presence.ts`: the `lastHeardAt` and state derivation of §3.5, with injectable clock.
- `reachOut.ts`: the ladder of §3.3 as a state machine that emits UI states A-E (storyboard) and respects the caps and ledger of §3.4.
- `frames.ts`: the missing meshcore.js pieces, written fresh against the firmware:
  - `CMD_SEND_CONTROL_DATA` (55) node discovery;
  - `CMD_SEND_PATH_DISCOVERY_REQ` (52) and push `0x8D` parsing;
  - `CMD_GET_ADVERT_PATH` (42, `CR:1884-1905`): the path of the last advert we heard from a key (16-entry table), a cheap way to show "reachable via" without airtime;
  - `CMD_SET_OTHER_PARAMS` long form (telemetry mode, `advert_loc_policy`);
  - `CMD_SET_PATH_HASH_MODE` (61);
  - a safe `outPathLen` decoder.
- The fake radio should simulate: a stale route (direct send times out), helpers answering node discovery, a discovery reply after a delay, an unsupported-discovery contact, a reset clock, and a never-answering contact. These make 12b-12d testable without hardware.

Provisioning (admin wizard step): set `telemetry_mode_base = ALLOW_ALL`, location off in adverts, optional auto-add of repeaters if we want names from the radio's contact table instead of the app's own book.

---

## 6. Open questions and hardware checks

For Michael (his field test):
1. Which radios, and did either side have a hardware clock? Did the radio that stayed home show the moved one in its contact list after the advert, and did a message arrive after that?
2. Did direct messages fail while the family channel worked? That would confirm the stale-route theory.
3. Did the far radio get its clock set by the app after boot?

On the first hardware day:
- Boot a radio with no RTC, **do not** set the time, send an advert, and check that a peer ignores it. Then set the time and repeat. (§0.3)
- Check that a flood advert is heard back through a nearby repeater as a `0x88` frame with one path hash (§1.6).
- Check node discovery against 2 real repeaters: replies, SNR, delays and the per-repeater rate limit.
- Check path discovery: first with the other radio's telemetry mode = DENY (expect silence), then ALLOW_ALL (expect `0x8D`).
- Check trace `[A, B, A]` against two repeaters, and the SNR scaling.
- Check `tx_air_secs` matches our ledger.
- Check 2-byte hashes (`path_hash_mode = 1`) against the repeaters we use: if they all forward 2-byte hashes and the route lengths stay fine, switching removes most of the 1-byte ambiguity.

Risks:
- If a radio's clock was once set **too far ahead**, peers hold a big `last_advert_timestamp` and reject its adverts until its clock catches up. We can't set a clock back (`CR:1281-1287`). Remove and re-add the contact on peers if this happens.
- Hash collisions with 1-byte hashes: names can be wrong in dense areas. We show "a helper" when ambiguous.
- Repeater operators can hide from discovery or disable forwarding, so "helpers heard you" can under-count.
