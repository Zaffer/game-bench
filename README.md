# DANGER CLOSE

A twin-stick military shooter for the browser, in Three.js on WebGPU. Seven operations, an endless mode, a boss time trial, a firing range, same-screen co-op, and optional conditions for replaying anything you have finished.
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

## Where things are
- `src/gfx`: renderer and post, storage-buffer rigs, compute particles and debris, decal terrain, procedural models
- `src/game`: combat, player, infantry AI, vehicles and bosses, fire support, mission runner
- `src/missions`: one file per operation, plus the endless and time-trial modes
- `src/ui`, `src/core`: menus, HUD, generated map sheets, input, synthesised audio, saves
- `tools`: headless WebGPU harness and a bot that plays through the normal control struct. `check.sh` parses every module, `flow.mjs` walks the menus, `survive.mjs` plays a whole mode unattended, `coop.mjs`, `perf.mjs`, `soak.mjs` and `audio.mjs` do what they say

Every model, texture, sound and note of music is generated in code. Third-party: Three.js r188 (MIT) and three OFL fonts, licences in `vendor/`.

`GOAL.md` has the target and the blind-judge protocol, `JUDGE_LOG.md` the verdicts.
