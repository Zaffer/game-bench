# Netcode: WebRTC co-op via trystero (researched 2026-12)

Checked against trystero **0.27.0** docs. The API differs from older tutorials: no `selfId`, no `getPing`, no `relayUrls`/`relayRedundancy`, no `[send, get] = makeAction()` tuple.

## Recommendations

**Trystero API (0.27)**
1. `bun add trystero`; `import {joinRoom, getRelaySockets} from 'trystero'` (alias of `@trystero-p2p/nostr`, pure ESM, bundles with `bun build`). Other strategies are separate packages: `@trystero-p2p/mqtt|torrent|ws-relay|supabase|firebase`. Lazy-load with `await import('trystero')` only when the player opens the Online menu, so solo/couch play pays nothing.
2. `const room = joinRoom({appId:'gloamwick.game/v1', password: code, maxUsers: 4, relayConfig:{redundancy:5}, turnConfig:[...]}, code)`; `await room.ready`. Joining the same `(appId, roomId)` twice throws: always `await room.leave()` first.
3. Ids: `room.getSelf().peerId` (20-char, per tab) and `.userId` (22-char, persisted). Use **peerId** for network slots, `userId` for reconnect/"same player returns". Two tabs in one profile share a `userId`, so `onUserJoin` does not fire; use `onPeerJoin/onPeerLeave` and test with `identity:'none'` or Incognito.
4. Actions: `const a = room.makeAction('s')` (name 1-32 bytes), `a.send(u8, {target: peerId})`, `a.onMessage(...)`. Binary arrives as `Uint8Array`. RPC: `makeAction('join', {kind:'request'})` with `request(data,{target,timeoutMs})` / `onRequest`: ideal for late-join sync.
5. Latency: `await room.ping(peerId)` every 5 s; `room.getPeers()[id].direct` shows direct vs multi-hop. Errors: `room.onError(e)` with `e.code` in `peer-connect-failed` (check `e.turnConfigured`), `room-full`, `decrypt-failed`, `relay-failed`.
6. Every action message carries a ~36-byte header (+ name/metadata); a single frame budget is **16 KiB including header**, beyond that trystero chunks. So use **2 actions only** (`s` state, `e` events), each with our own 1-byte message type, and batch everything for a tick into one send.

**Topology and authority**
7. Trystero connects all peers in a full mesh. Use it: each player broadcasts its own state directly to everyone (no relay hop through the host); only the host sends enemy/world state.
8. Client-owned: own position, facing, animation, dodge i-frames, own HP (victim-authoritative damage: "I got hit" is decided on the victim's machine so dodges always feel fair). Host-owned: enemies, loot rolls, world flags, lamp/fog state, quest state.
9. Hits on enemies: guest plays hit-stop/flash/knockback **immediately** (predicted), sends `HIT{enemyId, attackSeq, dmgSeed}` on `e`; host validates loosely (range + cooldown), applies, replies in next snapshot. Never wait for the host for feel.

**Rates and packing**
10. Player state 20 Hz, host enemy snapshots 15 Hz, both from a fixed-step accumulator (not rAF). Remote entities render at `now - 120 ms` (about 2 snapshot intervals), linear interpolation; clamp extrapolation to 100 ms then freeze. Adapt delay to `2*interval + jitter`.
11. Quantise: position int16 at 1/16 px, velocity int8, facing 3 bits, anim id + frame 1 byte, hp uint8 fraction. About 8 bytes per enemy; 60 enemies is under 500 bytes. Keep each message **under 1100 bytes** so SCTP never fragments it.
12. Delta: per-entity dirty bitmask against the last host snapshot the client acked (ack tick rides in the guest's player-state packet); 1 bit for unchanged/at-rest entities. Only send enemies within ~1.5 screens of any player; sleeping enemies cost nothing. Full keyframe every 2 s and on request.
13. Events (`e`): spawn/death, damage numbers, loot drop/pickup, lamp lit, quest flag, chat/emote. Idempotent with `(senderSlot, seq)`.

**Sessions**
14. Room code: 5 chars from a 31-symbol alphabet without `0O1IL`, used as both `roomId` and `password`. Shareable URL `#j=CODE`.
15. Late join: guest sends `join` request; host returns full world blob (flags, lamps, enemy keyframe, roster, tick). Under 16 KiB it is one frame; larger is auto-chunked.
16. Host loss: host broadcasts roster order + world flags on every change; on `onPeerLeave(host)` the lowest surviving slot promotes itself, adopts enemies from its last snapshot, bumps an `epoch` byte carried in all packets (stale-epoch packets dropped). Show a 1 s "the lamp gutters..." pause instead of a menu.
17. TURN: 10-15% of pairs cannot connect directly. Ship `turnConfig` (Cloudflare Realtime TURN or Metered Open Relay, short-lived credentials), otherwise surface `peer-connect-failed` with a clear message. Defaults already include Google + Cloudflare STUN.
18. Signalling fallback: if `Object.keys(getRelaySockets()).length === 0` after 4 s, or no peer after 15 s, `leave()` and retry with `@trystero-p2p/mqtt` (both sides apply the same rule order).

## Pitfalls
- Trystero docs expose **no unreliable/unordered send option**; assume reliable-ordered SCTP, so a lost packet stalls everything behind it (head-of-line). Mitigate with small packets, low rates, latest-state-wins sends, and dropping a state send when `bufferedAmount` is high. `getPeers()[id].connection` is exposed; a second negotiated channel `{ordered:false, maxRetransmits:0}` on it is a possible upgrade but **unverified**.
- Never send JSON per tick; never send above 16 KiB in the hot path (chunking + interleaving stall).
- Public Nostr relays are best-effort and rate-limit; the docs give no reliability guarantee. Relays only carry signalling, so a relay dying mid-session does not drop gameplay, but blocks new joins.
- `password` runs PBKDF2 with 600k iterations: expect a visible join delay on weak machines; show a spinner.
- Background tabs throttle timers to 1 Hz: a backgrounded host freezes the world. Drive host sim from a Worker timer or migrate host on `visibilitychange`.
- `maxUsers` is advisory; enforce the 4-slot cap in the host's `join` handler too.
- React StrictMode/HMR double-`joinRoom` throws.
- Gaffer's "buffer = 3x send interval" rule assumes lossy UDP; over a reliable channel 2x is enough.

## Sources
- https://github.com/dmotz/trystero (README, 0.27.0)
- https://raw.githubusercontent.com/dmotz/trystero/main/docs/api.md
- https://raw.githubusercontent.com/dmotz/trystero/main/docs/actions.md
- https://raw.githubusercontent.com/dmotz/trystero/main/docs/troubleshooting.md
- https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels
- https://gafferongames.com/post/snapshot_interpolation/
- https://gafferongames.com/post/snapshot_compression/
