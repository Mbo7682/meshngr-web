# MeshCore routing: room servers vs direct contacts vs channels

> Research note from 2026-12-11, kept for background.

Sources: local clones, pulled 2026-12-11. MeshCore at `0ec9083` (committed 2026-12-10), meshcore.js at `af77cb0` (2026-11-15). Paths are relative to each repo. RS = `examples/simple_room_server/MyMesh.cpp`, CR = `examples/companion_radio/MyMesh.cpp`, BCM = `src/helpers/BaseChatMesh.cpp`.

## 1. Companion -> room server
- A room server is a normal contact whose advert type is `ADV_TYPE_ROOM` (RS:136-141 `createSelfAdvert` builds the advert with `ADV_TYPE_ROOM`).
- **Login**: `CMD_SEND_LOGIN` (CR:1568-1586) calls `BaseChatMesh::sendLogin` (BCM:620-653). For room contacts the payload is `[timestamp 4][sync_since 4][password ≤15]` (BCM:627-631). It is sent as an `ANON_REQ` datagram (BCM:638), which carries the sender's full public key, so the server can work out the shared secret before it knows the client. Routing follows the same rule as DMs: direct if `out_path` is known, flood otherwise (BCM:642-650).
- **Server side** (`onAnonDataRecv`, RS:326-415): the password is checked against the admin password, then the guest (room) password, then the read-only setting (RS:347-357). The client is then added to the ACL (`putClient`, RS:360). It stores `sync_since` from the login (RS:370) and clears `pending_ack` and `push_failures` (RS:371-372). **If the login arrived by flood, the server resets its own path to the client** (`out_path_len = OUT_PATH_UNKNOWN`, RS:382-384). It replies with a PATH packet that has the login response inside (RS:399-403). The server's login response carries keep-alive interval = 0 ("Legacy", RS:390).
- **Companion side**: `onContactResponse` (CR:677-709) emits `PUSH_CODE_LOGIN_SUCCESS`. It only calls `startConnection` (firmware keep-alive) when `keep_alive_secs > 0` (CR:692-695). **With the stock room server that value is 0, so the radio never sends keep-alives on its own.**
- **Posting**: a post is an ordinary `CMD_SEND_TXT_MSG` with `TXT_TYPE_PLAIN` addressed to the room contact (CR:1121-1161 -> `sendMessage` BCM:485-500). It is routed exactly like a DM: `sendDirect(out_path)` if known, else flood. The server stores it (`addPost`, RS:494-496) and returns a normal ACK, direct when it knows the path and flood otherwise (RS:503-519). Guests (read-only) get no ACK (RS:490-492). Posts are capped at 151 chars (`MAX_POST_TEXT_LEN 160-9`, MyMesh.h:83).

## 2. Companion's path to the room server
- It is learned the same way as for any DM contact. The first send floods. As the flood is relayed, each repeater appends its hash to the packet (Mesh.cpp:344-357). The receiver answers with a PATH return (`createPathReturn`). The companion's `onContactPathRecv` then stores `out_path` (BCM:364-370) and pushes `PUSH_CODE_PATH_UPDATED` to the app (CR:396).
- For a room, that PATH return is the login response (RS:399-403). When the companion gets a PATH packet that arrived by flood, it sends its own path back directly, the "reciprocal path" (Mesh.cpp:173-177). That gives the server its path to the client at once.
- The server's ACK to a post is a plain ACK, not a PATH return (RS:503-507). In practice the companion learns its path to the room at login.
- **No automatic recovery in the firmware**: `onSendTimeout()` is empty (CR:885). The firmware never retries, never falls back to flood and never clears a stale path. The app has to do this: resend with `attempt`+1 (`CMD_SEND_TXT_MSG` byte 2, CR:1124). After N failures it calls `CMD_RESET_PATH` (CR:1308-1318, which just sets `OUT_PATH_UNKNOWN`) and resends, which now floods.
- Exception: on direct sends, the firmware re-sends the reciprocal path if the peer keeps answering by flood (`handleReturnPathRetry`, BCM:345-348, 388-391, 397-402).

## 3. Room server -> members (store-and-forward hub)
- Posts sit in a RAM ring buffer of 32 (`MAX_UNSYNCED_POSTS`, MyMesh.h:70; `storePost` RS:55-69). **They are not saved to flash** (cleared in the constructor RS:701; there is no save code). A reboot or power loss empties the room.
- Clients: the ACL holds 32 (`MAX_CLIENTS`, ClientACL.h:47). When it is full, the least recently active non-admin is evicted (ClientACL.cpp:97-120). **Only admins are saved to flash** (`saveFilter`, RS:1004-1006). After a server reboot, guests must log in again before they get pushes.
- Push loop (RS:1008-1052): a round-robin over the clients. For each client that has no pending ACK, `last_activity != 0` and `push_failures < 3`, the server takes the oldest post that is newer than the client's `sync_since`, is at least 6 s old (`POST_SYNC_DELAY_SECS`) and was not written by that client. It pushes one post per client at a time, then waits 1.2 s (`SYNC_PUSH_INTERVAL`), or 150 ms if it had nothing to push.
- Each push is a separate encrypted `TXT_MSG`, flagged `TXT_TYPE_SIGNED_PLAIN`. The payload is `[post timestamp][flags][author pubkey prefix 4][text]` (RS:71-93). It is sent direct over the path the server stored for that client, or **flooded if that path is unknown** (RS:95-104). ACK timeout: 12 s for flood, otherwise 4 s + 2 s × (hops+1) (RS:9-11, 98, 103).
- On ACK, the server moves the client's `sync_since` forward and clears `push_failures` (`processAck`, RS:123-134). If the ACK times out, `push_failures` goes up by one (RS:1013-1019). **After 3 failures the server stops pushing to that client** until the client does something: logs in, posts or sends a request (RS:372, 463, 559). Then pushing resumes from `sync_since`, so nothing is lost if it is still among the 32 posts in the buffer.
- On the companion, the radio itself ACKs the push (BCM:301-318). If the push came by flood, the ACK goes inside a PATH return, so the server also re-learns its path to the client (RS:612-629). The radio then queues the post offline for the phone (CR:427-460, 537-542) and advances its own `sync_since` (BCM:302-304). The phone does not need to be connected.
- **Keep-alive** (`REQ_TYPE_KEEP_ALIVE`, RS:561-587): this is an optional direct request from the client. It can force `sync_since`, and it clears `push_failures` (RS:559). The server answers with an ACK plus a count of unsynced posts, but **only if it has a direct path** (RS:577-587). Clients do not send it with the stock room server (see §1).
- So yes, the room server is a hub. Everyone sends to it and it fans out to each member separately. It does **not** relay for others (§6).

## 4. Channels and plain DMs
- **Channel**: `sendGroupMessage` builds `GRP_TXT` with the text `"<name>: <msg>"` and always floods (BCM:530-552). Receivers decrypt with the channel key and re-flood (Mesh.cpp:226-248). There are no paths, no ACKs and no storage: if you are out of range at that moment, you miss the message. Airtime is one packet, repeated by every repeater.
- **DM**: one encrypted `TXT_MSG` per message, routed by `out_path` (or flood the first time) and ACKed (BCM:249-267). Nothing is stored in the mesh. If the recipient's radio is off, the sender's retries fail and the message is lost unless the app retries later.
- **Room**: DM-style routing on both legs plus server-side storage, so a member who was offline catches up later, within 32 posts and while the server stays powered.

## 5. Do route resets matter for rooms?
Yes, on both legs. Each leg has its own stored path.
- **Companion -> room** (posts, login): if the stored path is stale, the post is not ACKed. The app should retry, then `resetPath` and resend, which floods. Logging in again by flood also refreshes the path.
- **Room -> client** (pushes): a stale path at the server makes each push time out. **The server never resets its path on timeout** (RS:1013-1019 only increments failures). After 3 failures it stops pushing to that client. Recovery comes only from the client side:
  - (a) a **login by flood**, which resets the server's path (RS:382-384) and sets it again via the reciprocal path (Mesh.cpp:173-177);
  - (b) any post or request from the client, which clears `push_failures`, but the next pushes still go over the **old** path and fail again;
  - (c) a PATH packet from the client (RS:612-621).
  So the reliable fix is: client `resetPath(room)`, then `login(room)`. The login floods, and both sides get fresh paths.
- A keep-alive does **not** refresh the server's path. It only clears failures and needs a working direct path for its ACK.

## 6. Repeaters and where the room fits
- Direct packets: a node forwards one only if the next hash in the packet's path is its own. It strips itself from the path and forwards at top priority. Everyone else drops the packet (Mesh.cpp:78-110).
- Flood packets: every node that is allowed to forward re-broadcasts each new packet once, appends its hash to the path and uses a random delay. A seen-table removes duplicates, and hop limits apply (Mesh.cpp:112, 344-357; RoutingPolicy.h:15-21).
- Room server: forwarding is **off** by default (`disable_fwd = 1`, RS:671). `set repeat on` is now rejected with "ERR - repeat now deprecated" (RS:997-998). The FAQ (docs/faq.md:154) still describes the old behaviour. **Treat a room server as a pure endpoint**, and use a separate repeater device if you need range (FAQ:156).
- Companions forward only if repeat is enabled in their prefs (CR:474-476).

## 7. meshcore.js
- `login(pubKey, password)` (connection.js:1624) sends `CMD_SEND_LOGIN`. It resolves on `PushCodes.LoginSuccess` and otherwise times out after `estTimeout` + 1 s. `LoginFail` (0x86) is not handled ("not usable yet", constants.js:106), so a wrong password shows up as a timeout. `onLoginSuccessPush` only parses `reserved` and `pubKeyPrefix` (connection.js:461-466). Our app needs to parse the newer fields (permissions, server timestamp, ACL, firmware level) itself.
- Posting: `sendTextMessage(roomPubKey, text, TxtTypes.Plain)` (connection.js:1023), the same call as a DM. `Sent` returns `expectedAck` and `estTimeout`; delivery comes as `PushCodes.SendConfirmed`.
- Incoming room posts arrive as ordinary `ContactMsgRecv` from the **room's** pubkey prefix, with `txtType === 2` (SignedPlain, constants.js:140). **meshcore.js does not strip the 4-byte author prefix**: `text` = `readString()` begins with 4 raw pubkey bytes (connection.js:750-769 vs CR:444-447). Our app must take `text[0..3]` as the author prefix and match it to a family contact.
- `resetPath(pubKey)` (connection.js:1419) sends `CMD_RESET_PATH`. `setContactPath` is also available. `PathUpdated` push events show when a path changes.
- Not wrapped: `CMD_LOGOUT` (29, CR:1739) and the keep-alive request. A keep-alive could be sent with `sendBinaryRequest`, but the server only answers it directly.
- No retry or flood-fallback logic exists in the library. We build it (see §2).

## Practical implications for the family app
1. **Default to the family channel plus 1:1 DMs.** That needs no infrastructure.
2. **A home room server is worth it as a mailbox**, so whoever was out of range or had the radio off catches up. Conditions:
   - It must sit on a UPS or battery, because posts live in RAM and guest logins are lost on reboot.
   - It needs a working clock (RTC/GPS or a time sync after boot), because sync uses timestamps.
   - If you need range, put a separate repeater next to it.
3. **App logic for the room:**
   - Log in on every app start and BLE reconnect, and when the user taps "catch up".
   - Before logging in, `resetPath` if the last room send failed or no push has arrived for a while (≈30-60 min), so the login floods and fixes both paths.
   - Retry posts with a growing `attempt` counter, then `resetPath`, then flood.
   - Strip the 4-byte author prefix from incoming posts.
4. **Route resets matter** for DMs and both room legs whenever someone moves or a repeater changes. They do not matter for channel messages, which always flood.
