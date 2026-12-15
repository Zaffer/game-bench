# Emberwake Vale playtest report

The release candidate scored **93/100** on December 15, 2026. All 18 automated probes passed. This is a reproducible engineering score from a separate test harness. The author of the game also wrote the scoring script. Human enjoyment, artistic merit, and physical controller feel need independent players.

## Scorecard

The weights are recorded in [the production plan](PLAN.md). Each check in [the judge](tests/judge.js) either awards its full weight or returns a reason for withholding it.

| Area | Points | Evidence and limits |
| --- | ---: | --- |
| Feel and tactics | 18/20 | 20 of 20 inputs moved the player on the next animation frame. Enemy warnings, timed rolls, deflections and all bell songs passed. Reserve two points for hands-on feedback. |
| World and presentation | 17/20 | Checked interaction space at 567 sites, 78 underground connections, eight distinct chamber and guardian captures, sound activity and three 1280×720 photos. Reserve three points for independent art and listening tests. |
| Chapter and growth | 20/20 | Tested each of the three possible starting regions, all 16 encounters, 12 seals, both endings, survival after a defeat, fishing, pet behavior, upgrades and continued play. |
| Cooperation | 13/15 | Checked keyboard sharing, two virtual pads, four Chrome contexts over WebRTC, revive, disconnects and guest save isolation. Reserve two points for real connections across different networks. |
| Devices | 10/10 | Exercised portrait and landscape multitouch, both sticks, menu navigation, 52 menu layouts and nine trial scenes. Screen sizes and controls were emulated. |
| Reliability | 15/15 | No browser installation errors in Chrome’s installability check. Nested scope, cache update, offline restart, erase and exit passed. The synthetic neighboring application retained its data. |

## Browser expeditions

The driver navigated on foot in real time using the shipped player interface or synthetic controller inputs. Menu actions used the exposed choices. The driver knew the paths and puzzle solutions and could react immediately. These times exclude menus and do not establish a first-time human completion time. Checkpoint recovery was used when a browser process closed, including during the phone test. Runs spanned several revisions during development.

| Profile | First trail | Result | Game clock |
| --- | --- | --- | ---: |
| Initial desktop | Ash | Dawn | 17m 40s |
| Two virtual controllers | Ash | Keeper | 16m 36s |
| Portrait phone with agent input | Ash | Keeper | 16m 02s |
| One virtual controller | Ash | Dawn | 17m 37s |
| Ultrawide | Thorn | Dawn | 17m 20s |
| Desktop with side activities | Tide | Dawn | 17m 31s |

The last expedition caught four fish, taught Pip all three tricks, cooked a feast, visited all five fires and recovered all four relics. After the ending, it beat the Hollow Keeper’s echo, cleared a vault, walked home and visited all four residents. The final game clock read 19m 09s at level 27 and echo rank 2.

A separate combat simulation cleared all 14 optional ruins and four increasingly difficult guardian rematches in succession. It placed the party at each encounter to isolate the combat from navigation.

## What changed during testing

- A short screen could hide a stone during playback. The camera now frames the melody. Numbers, colors and a playback strip support muted play. Story mode keeps the sequence visible during input.
- Touch Use overlapped Pulse. The actions now have separate targets. The test enters a puzzle, a lock room and a guardian fight at both phone orientations.
- A party could lose a short attack when multiple packets arrived in one frame. The host now retains taps until the next simulation step. With 60 ms of injected latency each way, guest cut, bow, roll and pulse feedback took 9, 10, 1 and 9 frames before prediction and 1, 1, 1 and 1 afterward. Damage and world changes still wait for authority from the host.
- The compass used to point directly across impassable water. It now aims at a crossing on the route. The map keeps the destination visible.
- The initial vaults repeated a wave fight. Four timed effects now let the party lure enemies into fire, contest healing, snare pursuers or restore focus together.
- Terrain creation caused long frames while traveling. Prepainting in a worker reduced the worst frame interval in short movement samples from 33–50 ms to 16.8 ms.

## Performance and reproduction

Chrome ran on one machine. Each release sample measured about 5.7 seconds in motion after the first four frames. The 95th percentile frame interval was 16.7 ms at 1280×720, 390×844 with device scale 3, 2560×1080 and 3840×2160. The first rendered frame took 106–120 ms. Display latency and real phone thermals were outside the test.

The package contains 35 files totaling 1,905,960 bytes. A fresh audit saw 1,292 bytes of local storage including settings. The build was regenerated in a temporary directory from a Git archive without the committed output and compared byte for byte.

Run the following on a machine with Bun, Chrome at `/usr/bin/google-chrome`, Python and Pillow.

```sh
bun install
bun run build
bun tests/expedition.js journey
bun run test
bun tests/profile.js
bun tests/soak.js couch phone gamepad wide desktop
```

The judge writes a tree digest, per-check scores, raw logs and metrics to `.playtest/judge.json`. A fresh working tree earns at most 90 until a real-time expedition records a completion. A named expedition resumes its own local checkpoint. Use a new name to start over.

The next useful test is an unfamiliar pair playing together for an evening on physical hardware. Check where they first need help, whether the later memory sequences remain fair, and whether a direct WebRTC connection works between their networks. The game has no relay service.
