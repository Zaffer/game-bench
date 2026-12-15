# Emberwake Vale

*Three bells keep a drowned village silent. Tonight, someone beneath the water is ringing back.*

![Hearthwood](dist/screen1.jpg)

The Hollow Bell is a single continuous action RPG chapter. Start in the red hood. Follow the gold marker, or choose another trail in the journal. Each freed voice brings someone home. The story ends with an explicit completion screen. Exploration, unclaimed relics, echo vaults and ranked guardian battles stay available.

## Run

The committed `dist/` is the complete site. Serve it over localhost or HTTPS, including from a subdirectory. The title launches directly into the world. Open the pause menu for fullscreen, settings, controls and exit. Chrome can install the app once it meets the browser's installation requirements. The current save belongs to this browser profile.

```sh
bun install
bun run build
python3 -m http.server 8140 --bind 127.0.0.1 -d dist
```

Open [the local game](http://127.0.0.1:8140/). Offline use requires one successful load. No server build, external font service, account or game backend is required.

## Play together

| Action | Player one | Player two | Standard controller |
|---|---|---|---|
| Move | WASD | Arrows | Left stick |
| Aim | Hold and point | Automatic | Right stick |
| Cut | J or left click | N | X or RB |
| Bow | K or right click | M | RT |
| Roll | Space | Comma | B or LT |
| Pulse | Q | Period | Y |
| Tonic | F | L | LB |
| Use or revive | E | Slash | A |
| Journal | Tab | Shared | View |
| Pause | Esc | Shared | Start |

Hold an attack to keep swinging or shooting. Use the pulse to reflect projectiles. Roll at the last moment to recover the roll immediately. Touch players move on the left and hold or drag the right-side actions to aim.

Press Enter for two people at one keyboard. With controllers, activate the first pad, then press Start on the second. P opens the party menu. A party shares the story, supplies, forging and gifts. Choose a different bell song for each player in the journal.

For online play, the host selects **Invite online**. Send the private invitation to a friend who selects **Join online**. Paste their reply into the host's invitation panel. Repeat for a second or third guest. Keep the host's tab active. Connections use WebRTC data channels and a public STUN address lookup. Private codes contain connection information. There is no relay, so restrictive networks may prevent pairing. Only the host advances the shared save. Guests return to their own world after disconnecting.

## Source and testing

- The authored site is in `src/`. Bun checks the browser modules, copies the site and bundled font files, then derives the offline cache revision from file contents. The two font licenses ship in `dist/`.
- The pixel atlas is already checked in. To regenerate it after art changes use `python3 art/paint.py` with Pillow, then rebuild. The renderer uses Canvas 2D and an OffscreenCanvas worker. Sounds and the score are synthesized locally.
- `bun run test` runs the scored regression suite. Browser probes use the system Chrome binary at `/usr/bin/google-chrome`, local loopback and Playwright Core. The scene probe uses Python and Pillow. Results go to `.playtest/judge.json`.
- `bun tests/expedition.js journey` runs an on-foot Chrome campaign with checkpoints. Use a different final argument for a new recording. `bun tests/soak.js couch phone gamepad wide desktop` runs extended input and display profiles. `bun tests/profile.js` measures frames.
- [Agent controls](dist/AGENTS.md), [production plan](PLAN.md) and [playtest report](QA.md) cover the interface, scoring criteria and test results.
