# DANGER CLOSE

A twin-stick military shooter for the browser, in Three.js on WebGPU. Seven operations, an endless mode, a boss time trial, a firing range, same-screen co-op, online co-op for up to four, and optional conditions for replaying anything you have finished.
Kills made with explosives close to yourself pay triple and refund the support that made them, which is the whole idea.

## Run it
There is no build step. Serve the folder with anything static and open it in a browser with WebGPU (current Chrome or Edge, Safari 26):

    bun tools/serve.ts        # http://127.0.0.1:47811/

All paths are relative, so it works from any sub-path. "Exit to site" on the title and pause screens goes to `/`.

## What the site serves
`dist/` is the game as the site serves it: a copy of `index.html`, `style.css`, `src/`, `vendor/` and `game.json`. After a change to any of them, make it again and commit both:

    bun run build

Saves are in local storage, under keys that start with `danger-close:`. Fullscreen is the first row of Settings.

## Controls
| | Keyboard and mouse | Gamepad |
|---|---|---|
| Move / aim / fire | WASD / mouse / left click | left stick / right stick / right trigger or full stick |
| Roll | Space or Shift | A or left bumper |
| Reload, again in the yellow window for a perfect one | R | X |
| Frag (hold, release) | right click or G | right bumper |
| Fire support (hold, release), choose | F, number keys or wheel | left trigger, d-pad |
| Swap / use / pause | Q / E / Esc or P | Y / X / Start |

Touch: the left thumb moves and the right thumb aims, each from wherever it lands, and pushing the right thumb out fires. Frag and the fire support button are held, dragged to where the round should land, and let go. A tap on the support tray picks the support, and the prompt is its own Use button. A phone gets its own layout on its side and upright, and draws at the lines a desktop window has (Medium, 900 lines, to start with). A screen narrower than 16:9 has the camera further back, until it shows the same area of ground, and the camera's look-ahead is a share of the screen's width, so the soldier stays in the picture upright. Camera distance in Settings goes to 160%.

## Online co-op
"Online co-op" on the title opens a room or joins one by its six-letter code; an invite link is the game's address with `?join=CODE`. Everything can be played: the seven operations, the endless mode and the time trial. Whoever opens the room hosts, picks the operation and must stay for it to go on. Someone who joins during an operation goes in with the next one. With more players, enemies and named targets have more health and more of them shoot at once. The menu does not pause a room.

The browsers talk directly over WebRTC, through [Trystero](https://github.com/dmotz/trystero). Public Nostr relays introduce them: those see a hashed room name and encrypted handshakes, never the game. There is no TURN server, so some pairs of networks (about one in ten) cannot connect; `src/net/config.js` takes one, and a list of relays of your own. Rooms need a secure page, as WebGPU does: `https://` or `localhost`.

The host's machine runs the fight. Each player's own soldier runs on that player's machine, so moving, aiming and reloading have no delay, and hits on it are judged on the screen of the one being hit. A guest's shots are judged on the host against where the target was on the guest's screen. Game code mostly does not know about any of this: `src/net/tap.js` writes down what it asks of the effects, sound and readouts, and the guests are asked for the same, so a new mission or boss needs no network code. What does: anything that hurts a player by a new route, or changes the ground other than through `World`.

## Where things are
- `src/gfx`: renderer and post, storage-buffer rigs, compute particles and debris, decal terrain, procedural models
- `src/game`: combat, player, infantry AI, vehicles and bosses, fire support, mission runner
- `src/missions`: one file per operation, plus the endless and time-trial modes
- `src/net`: rooms and the lobby's rules (`session`), the host's and guests' ends (`host`, `guest`), what is sent (`tap`, `state`, `pack`), other people's soldiers (`remote`)
- `src/ui`, `src/core`: menus, HUD, generated map sheets, input, synthesised audio, saves
- `tools`: headless WebGPU harness and a bot that plays through the normal control struct. `check.sh` parses every module, `flow.mjs` walks the menus, `survive.mjs` plays a whole mode unattended, `coop.mjs`, `perf.mjs`, `soak.mjs` and `audio.mjs` do what they say. For rooms, start `relay.ts` beside `serve.ts`: `net.mjs` fills one with bots, adds lag and compares what each machine ended up with, `netflow.mjs` checks joining, reviving, leaving and the rest

Every model, texture, sound and note of music is generated in code. Third-party: Three.js r188 (MIT), Trystero 0.27.1 (MIT, bundled by `bun run vendor:trystero`) and three OFL fonts, licences in `vendor/`.

`GOAL.md` has the target and the blind-judge protocol, `JUDGE_LOG.md` the verdicts.
