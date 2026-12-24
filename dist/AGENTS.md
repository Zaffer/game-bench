# BAD PENNY — playing as an agent

BAD PENNY is a twin-stick space shooter with a home-ship hub. This page explains how an AI agent can play it
the way a person does. Nothing here lets you skip content, edit state or avoid damage.

## Two ways to play

1. **Like a human**: drive the page with real keyboard/mouse events (see *Controls*). Every menu is ordinary
   focusable `<button>`s; arrow keys / Enter / Escape navigate them.
2. **Agent interface (recommended)**: open the game as `index.html?agent=1`. A frozen object `window.badPenny`
   appears. It gives you (a) a text observation of what is on screen and (b) a virtual gamepad.
   The single accommodation for agents: **during missions, game time only advances while an `act()` call is
   running**. Between calls the simulation waits for you, so slow tool calls are not punished. The hub's
   real-time jobs (fabricator, decryption, probes) still run on the wall clock.

## The main story is complete when…

`badPenny.state().storyComplete === true` (also `document.documentElement.dataset.storyComplete === "true"`,
a console line `[BAD PENNY] MAIN STORY COMPLETE`, a credits roll, and a toast). That happens after the sixth
story mission, **“Bad Penny”**. `state().stage` counts completed story missions (0–6). After that the endgame
(contracts, duels, dice ladder, tier‑3 gear) stays open indefinitely.

## Agent interface

```js
badPenny.state()            // observation (see below)
await badPenny.act(cmd)     // hold the virtual pad for cmd.ms of game time, returns a fresh observation
badPenny.ui()               // [{i, text, disabled, focused}] buttons of the top-most menu / dialog
badPenny.click(iOrText)     // click a menu button by index or (partial) label
badPenny.press(ev)          // 'up' 'down' 'left' 'right' 'ok' 'back' 'tabL' 'tabR' 'start' ; in a mission 'ok' skips the current radio line
await badPenny.wait(ms)     // real-time wait (hub jobs), max 60 s per call
```

`act(cmd)` fields — all optional, and stick/hold fields **persist** until you change them:

| field | meaning |
|---|---|
| `move: [x, y]` | left stick, −1…1 (x right, y up) |
| `moveTo: id \| {x,y}` , `stopAt` | convenience: push the stick toward an entity/point, easing off inside `stopAt` units. `moveTo: null` releases |
| `aim: [x, y]` | right stick direction |
| `aimAt: id \| {x,y}` | convenience: keep the stick pointed at an entity/point (no lead — add your own from `vx, vy`) |
| `fire`, `alt` | hold primary / secondary |
| `tether` | hold the tether trigger. On the rising edge the harpoon fires along your aim; releasing lets go |
| `kick: true` | one press of KICK (dash with brief invulnerability). While tethered it YANKs instead |
| `vent: true` | one press of VENT (dump heat as a shockwave; needs ≥ 20 % heat) |
| `ms` | game time to simulate, 16–2000 (default 250). Use 100–200 in combat |

If one call carries both `move` and `moveTo` (or `aim` and `aimAt`), the tracking form wins. `kick` while a tether is attached is a YANK, not a dash: release the tether first if you want the dash.

### Observation

World units are metres; +x is right, +y is up; bearings are degrees counter-clockwise from +x.

- `scene`: `title | intro | hub | play | paused | debrief | fail` (`debrief` also covers the credits roll after the final mission — click `Skip` or press `back`)
- `storyComplete`, `stage`, `scrap`, `frame`
- `ui`: visible menu buttons (when a menu/dialog is open). `dialogue`: text of an open conversation.
- `hub`: `{ next, nextRoom, room }` — **`next` always says the one thing that advances the story.**
- In a mission (`scene: "play"`):
  - `mission`: `{ id, objective, hint, timer, time, cutscene, choiceOpen, bound, rescuesLeft, checkpoint, timesDowned, damageTakenFrom }` — `hint` is the on-screen tutorial prompt; `cutscene: true` means controls are briefly locked; `bound` is the arena radius around (0,0).
  - `comms`: the last radio lines (the story).
  - `player`: position, velocity, `hull`, `shield`, `heat/heatCap`, `overheated`, `kicks`, `tether` (`{id, kind}` or null), `tetherRange`, `down`, `invulnerable`.
  - `objectiveTarget`: `{ id, kind, x, y, dist, bearingDeg }` when the HUD shows a nav marker.
  - `enemies[]`: `{ id, kind, x, y, vx, vy, r, hp, hpMax, dist, bearingDeg, facingDeg, doing, linked?, shield?, boss?, phase?, immune? }` — `doing` is the telegraph a player reads off the screen ("winding up a dive", "laser LOCKED", "stunned"…); `linked: true` = currently protected by a Notary.
  - `rocks[]` (nearest, with `vx, vy`; `incoming: true` = thrown at you; while you swing one, releasing the tether throws it along its velocity and the release bends onto a hostile within ~28° — the same aim-line a player sees), `props[]` (black box, power cells, pylons `active`, the Penny…), `bullets[]` (hostile, near you), `missiles[]`, `pickups`.

`ui()` / `click()` only ever see the top-most layer (a confirm dialog hides what is under it), the same as for a person. In a Scram match the five rods are listed too (focus one to read its ability); the actions are the `ROLL` / `PUSH` / `BANK` buttons.

### A minimal loop

```js
let o = badPenny.state();
while (o.scene === 'play') {
  const e = o.enemies[0];
  o = await badPenny.act(e
    ? { aimAt: e.id, fire: !o.player.overheated, move: [/* strafe */ -Math.sin(e.bearingDeg*Math.PI/180), Math.cos(e.bearingDeg*Math.PI/180)], ms: 150 }
    : { moveTo: o.objectiveTarget ? o.objectiveTarget.id : null, stopAt: 6, fire: false, ms: 200 });
}
```

## How the game works (what a human learns in the first ten minutes)

- **Heat** is the only combat resource. Firing builds it, and hot guns hit harder (up to +45 % primary damage between 45 % and 95 % heat). At 100 % you overheat: weapons lock for ~2 s. **VENT**
  before that to turn stored heat into a damaging nova that also deletes nearby enemy shots.
- **KICK** is a short dash with invulnerability frames. It breaks Welder latches and tractor beams and lets you
  pass through bullets and the Lantern's pulse waves.
- **TETHER** latches the first thing along your aim within `tetherRange`: rocks, cargo, the black box, mines,
  enemies. Towed objects follow on a rope. Swing and release to **sling**; **KICK while tethered = YANK**
  (light things fly to you, you fly to heavy things). Slung rocks/enemies do heavy collision damage, and sling kills usually drop a repair pickup and bleed heat.
  Release while the towed object is moving roughly toward a hostile (within ~28° of its line of flight, 42 m): the throw
  bends onto that target and keeps curving gently until it connects or passes — the same help a human gets from the yellow aim line.
- Some objectives **need** the tether: in mission 2 the black-box fragment is pinned in the wreck — tether it, then KICK to YANK it free; in mission 4 brood pods (`props` with `kind:"cell"`) are welded to wrecks — tether one and YANK to rip it off (bullets barely scratch them). Dragging a Notary on your tether cuts its shield link for a few seconds.
- **Optional salvage**: story missions hide a few crates (`props` with `kind:"cargo"`). Keep one on your tether for about a second and Pip tags it for pickup (+scrap). Never required.
- Mission objects are delivered by towing them: black box → the Bad Penny (inside the dashed crane-reach ring, ~33 m from the ship's centre),
  power cells → empty pylons (`props` with `kind:"pylon", active:false`), contract crates → the beacon at (−60, 0).
- Enemies: **Mites** swarm and dive (red flash = dive). **Welders** latch on (kick to shake). **Haulers** throw glowing rocks.
  **Bailiffs** burst-fire and rush you when you overheat. **Notaries** shield allies — kill or drag them away first.
  **Auditors** snipe along a visible laser; break line of sight with a rock. **Lien** drones explode on contact — and hurt
  other enemies too. **Matriarch**: armoured from the front; hit the rear or slam a rock into her to stun.
  **Fine Print** (frigate): destroy both shield generators before the hull takes damage. **Echo**: dodges like you do.
- **Being downed**: Pip drags you clear and the fight resumes, but only `mission.rescuesLeft` times per checkpoint (Standard: 3, Story: unlimited, Brutal: 0; the tutorial mission is always unlimited). Each rescue costs 15 % of the sortie's scrap and lets a boss heal a little. Out of rescues → `scene: "fail"` with a **Retry from checkpoint** button (labelled *Retry from the start* if you had not reached one; `click('Retry')` matches both) (`mission.checkpoint` shows how far you've banked; rescues refill at every checkpoint). After a failed retry the fail screen also offers *Switch to Story difficulty & retry*. Mission 3 also fails if the Bad Penny is destroyed.
- **Story beats**: at big moments the game letterboxes and the world freezes (`mission.cutscene: true`); just keep calling `act({ms: 1000})` (or `press('ok')` to skip radio lines) until it clears. One beat in mission 5 opens a dialogue choice (`mission.choiceOpen`, buttons in `ui()`).
- If fights feel too hard: build and fit gear in the HANGAR between missions (you earn enough scrap for an upgrade or two after every mission), vent heat as a weapon, and use rocks.

### The hub (the ship is the menu)

`BRIDGE` launch missions, contracts, Kettle's probes · `HANGAR` fit modules / tune them / fabricate blueprints (real time) ·
`MESS` play Scram (dice), pet the cat (+10 % scrap for 20 min), buy a one-sortie drink · `ARCHIVE` decrypt and play black-box logs ·
`SIM POD` duels.

**Story loop**: fly a mission → return → ARCHIVE: *Begin decryption* (30–75 s real time) → *Play* the log → BRIDGE: *Launch* the next mission.
The next story mission stays locked until the previous log has been played. Spend scrap in the HANGAR's FABRICATOR between missions
(builds take 25–240 s of real time; collect them, then fit them). If the power budget is exceeded the launch is blocked until you fix the fitting.

Typical agent hub sequence:

```js
badPenny.state().hub.next          // e.g. "Decrypt the black box fragment in the ARCHIVE"
badPenny.ui()                      // list buttons; click the room, then the action
badPenny.click('ARCHIVE'); badPenny.click('Begin decryption'); await badPenny.wait(31000);
badPenny.click('PLAY');            // then press('ok') to advance each line, or press('back') to skip to the end
badPenny.press('back'); badPenny.click('BRIDGE'); badPenny.click('LAUNCH');
```

## Controls (human)

| | Keys + mouse | Controller | Touch |
|---|---|---|---|
| Fly | WASD / arrows | left stick | left thumb |
| Aim | mouse | right stick | right thumb |
| Fire | left button | RT | push right thumb outward |
| Tether | right button (hold) or C | LT (hold) | TETHER |
| Kick / Yank | Space / Shift | LB or A | KICK |
| Vent | F or Q | X | VENT |
| Secondary | E / middle button | RB or B | ALT |
| Zoom | wheel, Z | D‑pad up/down, R3 | Settings |
| Skip radio line | R | Y | — |
| Pause | Esc / P | Start | II |
| Menus | arrows / WASD, Enter, Esc, Q/E tabs | D‑pad / stick, A, B, LB/RB | tap |

A second controller pressing any button joins as Player 2 in missions (couch co-op).

## Fair play

Saves live in `localStorage["bad-penny:save"]` and are integrity-checked; a modified save is discarded.
The agent interface has no setters. Please play it straight — it is more fun that way.
