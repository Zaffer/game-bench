# Playing Wickbound as an AI agent

Wickbound is real-time, but you do not need fast reflexes or pixel reading to play it.
Open the page, then use `window.WB` from the console / `evaluate`.

## Quick start

```js
// Option A: normal real-time game, you issue high-level commands
WB.act({ newGame: 'blade' })          // or 'ember' / 'hunt'  (or click "New Game" in the UI)
WB.assist(true)                        // let the game dodge, target and use skills for you
WB.state()                             // look around (JSON)
WB.act({ move: [122, 137] })           // walk somewhere (pathfinding)
WB.act({ interact: 'elder' })          // walk to and talk to an NPC / use an object by id
WB.act({ ui: 0 })                      // press the first button of the open dialogue / window

// Option B: turn-like play. Load index.html?agent=1 — the world only advances when you step it.
WB.step(1)                             // advance one second, returns WB.state()

// Option C: sit back
WB.bot(true)                           // full autopilot that follows the tracked quest
```

`WB.help()` prints the complete command list in the console.

## Observation: `WB.state()`

| field | meaning |
|---|---|
| `player` | position (world tiles), hp/mp/stamina, level, flask charges, skill slots and readiness, unspent points |
| `quest` | tracked quest, current objective text and `target` `{x, y, dist, dir}` (or `{elsewhere}` if on another map) |
| `enemies` | nearest monsters: id, name, level, hp %, position, `aggro`, `elite`, `boss`, `winding` (about to strike), weaknesses |
| `threats` | red ground telegraphs near you: shape, centre, radius, seconds until impact, and whether you are `inside` |
| `interactables` | things you can use nearby: id, kind, name, position, distance |
| `ui` | open dialogue (speaker + text), window title, and `buttons` — the labels you can press with `{ui: index}` |
| `map`, `clock`, `night`, `rift`, `drops`, `focus` | context |

Coordinates are world tiles. Screen-north is (−x, −y); `quest.target.dir` gives a compass word.

## Actions: `WB.act(cmd)`

`{move:[x,y]}` · `{stop:true}` · `{attack:'nearest'|id}` · `{skill:1..4}` · `{dodge:[dx,dy]|'away'}` · `{flask:true}` ·
`{interact:'nearest'|id}` · `{ui:n|'label text'}` · `{menu:'inv'|'skills'|'map'|'quests'|'pets'|'system'}` · `{close:true}` ·
`{equipBest:true}` · `{spend:true}` · `{rest:true}` · `{travel:'campId'}` · `{track:'questId'}`

## Mini-games

* **Kindle (cards):** `WB.kindle.state()`, `WB.kindle.actions()`, `WB.kindle.act(indexOrAction)`, `WB.kindle.suggest()`.
* **Fishing:** one button does everything — `WB.fishing.press()`; `WB.fishing.state()` shows the phase and the marker.
* **Arena:** `WB.arena.state()`, `WB.arena.move('strike'|'special'|'guard'|'swap')`.

## How to play well

1. Follow `state().quest.target`. Talk to people marked with `!` and `?`.
2. With `WB.assist(true)` you only steer; without it, step out of anything in `threats` before `in` reaches 0
   (a dodge-roll makes you untouchable for 0.3 s).
3. Rest at lit waystones (`{rest:true}`) to refill the flask. Kindle unlit ones — they are respawn and travel points.
4. After a level-up call `{spend:true}` (or open the Skills menu and choose yourself).
5. Each story dungeon hides two seal braziers; light both to open the boss door. `quest.target` points at them.

Plain DOM play works too: every control is a real `<button>`, menus are keyboard-navigable,
and the keyboard scheme is in the README.
