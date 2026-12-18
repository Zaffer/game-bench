# Research digest (from two web-research sub-agents, 2026-12-17)

## Design (sources: Game Developer DS3 attack anatomy, Game AI Pro ch.9/18/28, Eiserloh GDC16, Dead Cells/Vlambeer talks, Halo GDC02, Sasko GDC23, George Fan GDC12, D3 Loot 2.0)
- Input→response < 100 ms; buffer latest press 100–150 ms; whitelist cancels (dodge cancels recovery).
- Enemy attacks: windup+strike ≥ 340 ms (human reaction ≈ 240 ms), active 2–4 frames, long recovery = punish window. One telegraph language, never broken. Ranged: charge particles → sound → flash → fire.
- Player hitboxes several× weapon size; hidden assists (Dead Cells has 30–40).
- Dodge i-frames from frame 1 (~300–430 ms DS3); attack mid-dash forfeits i-frames (Hades).
- Hitstop tiers 2 / 5 / 10 frames (light / heavy / parry-finisher); none on DoT; restraint.
- Screenshake: trauma 0–1, shake = trauma² × max, linear decay; camera kick ~6 px along aim axis; user slider.
- Camera: smooth-damp with look-ahead; pixel-perfect canvas + sub-pixel offset.
- Enemy roles: fodder / mid / elite / boss; Emphasizer vs Enforcer. Player attacked every 2–3 s, never simultaneously, never from off-screen.
- Kung-fu circle: 8 slots, grid capacity 12 (small=4, big=8), attack capacity 10 (attack weights 3–6); denied enemies stand at empty slots → free flanking.
- Context steering: 8–16 direction slots, interest + danger maps, mask by lowest danger, pick best interest.
- Perception: vision shape + detection timer scaled by distance; investigate at partial fill; hearing.
- Legibility > cleverness: show intent with posture + barks; tougher enemies read as smarter; morale (flee when leader dies).
- Progression: fewer/better drops, build-changing uniques, pity timer; draft 1-of-3 (+skip); 1 h budget: small reward every 60–90 s, draft every 4–6 min, 8–10 level-ups, 3–4 build-defining items.
- Story: withhold info, exposition in the world, stakes before dilemma, delayed-but-visible consequences; carrying an item is OK only if it reveals/chooses.
- Couch co-op: one shared screen, zoom-to-fit/leash + teleport stragglers; per-player loot; proximity revive + timed auto-revive; avoid tagalong trap; teach by doing, ≤ 8 words per prompt, hints only to players making the mistake.
- Cozy: fishing = cast/wait/react/reel, learnable in seconds, feeds main loop; card game best-of-three, simple points, cards won from NPCs.

## Tech (sources: MDN, web.dev, Chrome blog, Gaffer, trystero docs 0.27, XInput docs)
- `desynchronized:true` works for webgl2 but can tear/flicker → draw to FBO + blit; make it a setting. `antialias:false`, `powerPreference:'high-performance'`.
- Fixed dt + accumulator, clamp 0.25 s, interpolate render. Never assume 60 Hz.
- Keyboard: `event.code`, ignore repeat, clear on blur. Gamepad: poll `navigator.getGamepads()` each rAF; radial deadzone ≈ 0.24 with rescale; trigger ≈ 0.12. Haptics: `vibrationActuator.playEffect('dual-rumble', …)`, feature-detect.
- WebGL2: one draw per atlas, preallocated Float32Array + `bufferSubData`; `texStorage2D`; atlases ≤ 4096; NEAREST + padding; low-res FBO one tile larger, integer camera, fractional offset at blit. Size canvas via ResizeObserver `device-pixel-content-box`. Handle context lost/restored. Zero per-frame allocation.
- PWA: manifest name, icons 192+512 (+maskable), `start_url:"./"`, `scope:"./"`, `display_override:["fullscreen"]`, `display:"standalone"`, `orientation:"landscape"`. SW: versioned cache name with prefix, delete old own caches on activate, skipWaiting + clients.claim. Wake lock re-request on visibilitychange. `viewport-fit=cover`, safe-area insets, `touch-action:none`.
- Touch: floating move stick left half (pointer events, setPointerCapture, deadzone 0.15–0.2 of ~55 px radius); buttons ≥ 48 px, ideally 64–80.
- **trystero 0.27.0 is a rewrite**: `import {joinRoom} from 'trystero'` (nostr default, pkg `@trystero-p2p/nostr`). `joinRoom({appId, password?, rtcConfig?, turnConfig?, relayConfig?}, roomId)`; `room.onPeerJoin(({peerId,userId})=>…)`; `await room.getSelf()`; `const a = room.makeAction('name'); a.onMessage((data,{peerId})=>…); await a.send(data,{target})`; `room.onError`; `await room.leave()`. Binary payloads OK (Uint8Array), ≤16 KiB inline. Single reliable ordered channel → keep snapshots small, 20 Hz. Two tabs in one profile share a userId (use peerId).
- Netcode: host owns world, clients own avatar; interpolation buffer ≈ 3× send interval (20 Hz → 150 ms); 16-bit seq, drop stale.
- Audio: create/resume AudioContext in gesture; `latencyHint:'interactive'`; master gain → compressor (−10 dB, ratio 12–20, attack 3 ms); cap polyphony 16–24; cache noise buffers; ramp gains.
- localStorage: try/catch, `{v:…}` versioned, backup key, debounce; UTF-16 so keep JSON well under 250 k chars.
- Headless: Playwright chromium with `--use-gl=angle --use-angle=swiftshader-webgl --enable-unsafe-swiftshader` (or real GPU `--use-angle=vulkan --enable-features=Vulkan`); expose `window` API with step(n) + state dump; screenshot after ready flag.
- Long sessions: state files + progress log + commit per verified feature; smoke-test at start of each stretch.
