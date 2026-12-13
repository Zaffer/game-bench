# Playing Emberwake

Serve this directory over HTTP with `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/` in Chrome. There is no build step. For a fresh playthrough, use a new browser profile. The first frame is playable. Keep the tab focused while playing solo.

## Observe and control

Wait for `typeof window.emberwake === "function"`. Evaluate `window.emberwake()` after each action. It returns an independent JSON snapshot. It cannot change the game.

- Read `menu`, `choices`, `focused`, `interaction`, `notice`, `objective` and `encounter`. An empty menu means live play. An encounter of -1 means no active shrine.
- `player` includes x, y, hp, mp, dodge immunity in seconds (`ifr`) and remaining cooldowns in the order strike, dash, fireball, frost, potion. `chapter` contains inventory and progress. `landmarks` lists destinations and `enemies` lists local foes. A positive `wind` is the time left before an enemy attack. Avoid targeting the king while `shield` is true.
- Hold WASD for 100–300 ms at a time, release and recheck. East adds x and south adds y. Measure range with `Math.hypot(dx, dy / 0.68)`. Movement is about 115 ground units per second. If stuck, sidestep or dash. Trees and buildings can obscure destinations.
- Click a destination to walk. For a world point, multiply `0.5 + (x-view.x)/view.width` by the window width and `0.54 + (y-view.y)/view.height` by the window height. Click near the middle of an object or foe. Walking to a clicked enemy automatically attacks it.
- Press F to interact when a prompt appears. Select a visible dialog button by name or use arrows and Enter. Esc closes menus or pauses. Required choices must be selected. M opens the map, B the pack and H the guide.
- Hold J to chain cuts, hold Q to launch fireballs, press E to freeze, Space to dash in the movement direction and R to drink a potion. Attacks auto-aim. Right-click to aim a fireball manually. Dash during a warning to dodge and empower a counterattack. Hold attacks only during live play and release keys before choosing rewards.
- On touch devices, drag at bottom left, press skill icons at bottom right and tap landmarks or prompts. A standard gamepad uses left stick to move, right stick to aim, X to strike, A to dash, RT for fire, Y for frost, LB for healing and B to interact. View opens the map, right stick click opens the pack and Start pauses. In menus use the D-pad, A and B.

## A complete run

1. Walk east to Mira around (91, -19). Accept the quest and close the map. Spend 15 gold on a blade upgrade from B. The village chest lies west of the cottage.
2. Follow the gold diamond to any unlit shrine. Approach within 55 units, press F and light the flame. Kill its defenders, then pick a gift. Do this at Sunfall Wood (716, -400), Frostpine Vale (-775, -450) and Violet Ruins (795, 440) in any order. M allows travel to restored shrines and the village outside encounters.
3. Approach the Ashen Gate (-740, 466) and accept the challenge. Alternate attacks with dashes. Kill both guards each time the king shields himself. Choose an ending. Continue exploring or begin a stronger journey at the fire. Equipment, fox training and cards carry forward.
4. For quiet activities, plant or tend berries near (144, 91), trade and play cards at the lodge, and train Pip in the pack. The campfire at (53, 32) offers sentry building and a two-wave defense.
5. Pause and choose Party & duels for couch or online play. With one pad and a keyboard, the pad drives P2. Two pads work, as do arrow keys with L, K, O, I for P2. The online guest enters the host's room code. Public relays and a direct WebRTC connection are required. Only the host advances the shared adventure. Duels restore campaign stats afterward.

## Maintaining the static build

Keep the branch and game ID `emberwake`. Never pull or force push. Use relative asset paths, manifest and worker scope. The exit action goes to `/`. Save only to `emberwake:save` in localStorage. Never clear the origin or other games' data. Bump the `emberwake:assets-` cache version in `sw.js` after asset changes and update its explicit file list. Do not cache the promo images. Test offline reload, controller navigation and both phone orientations. Keep all shipped files below 10 MB in total and saves below 100 KB.

Jersey 10, Trystero 0.21.4 and noble-secp256k1 licenses are in LICENSES.txt. The vendored Trystero bundle uses the Nostr entry point, built for browsers with Bun, with its RTC data channel label changed to `emberwake:data`. The multiplayer module loads only on request. See ART.md for original asset prompts.
