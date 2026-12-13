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

The Hearthstead's hearth is a waystone with the id `stead`.

## Mini-games

* **Kindle (cards):** `WB.kindle.state()`, `WB.kindle.actions()`, `WB.kindle.act(indexOrAction)`, `WB.kindle.suggest()`.
* **Fishing:** one button does everything — `WB.fishing.press()`; `WB.fishing.state()` shows the phase and the marker.
* **Arena:** `WB.arena.state()`, `WB.arena.move('strike'|'special'|'guard'|'swap')`.

## The Hearthstead (farming and building)

East of the village is a steading you can claim: `WB.act({ interact: 'stead' })` walks to its hearth and lights it
(three gloamlings squat there first). `WB.state().stead` gives `{ claimed, hearth:[x,y], here, building, ripe, growing, siege }`.

```js
WB.stead.state()                 // from/to (its 15x15 tiles, world coordinates), pieces [{id, group, cost, affordable}],
                                 // placed [{id,x,y}], plots [{id,x,y,crop,grown %,ripe,watered}], mats, comfort, siege
WB.stead.plant('sunroot', x, y)  // sunroot | glow | wheat | spore | melon | star — tills the tile if needed
WB.stead.build('fence', x, y)    // any piece id from state().pieces; returns true, or the reason it was refused
WB.stead.remove(x, y)            // takes up what is there (full refund; rocks, stumps and brambles give materials)
WB.stead.tend()                  // harvest everything ripe and water everything dry (stand on the steading)
WB.stead.gather('wood')          // or 'stone': walks to the nearest tree / rock and strikes it three times
WB.stead.siege(1)                // dare the Gloam: 3–5 waves; fight with the normal actions, stay near the hearth
WB.stead.mode(true)              // the human build mode (cursor + palette); not needed for the calls above
```

Build and plant calls work while you stand on or beside the steading. Crops ripen with play time wherever you are;
a plot is also an interactable (`{ interact: plot.id }`) that harvests, waters or plants like the Interact key does.
Seeds, Timber and Fieldstone are sold by Sil (`merchant`) once the hearth is lit.

## Couch co-op (a second hero on the same screen)

```js
WB.coop.join('ember')     // 'blade' | 'ember' | 'hunt'. Played by the computer unless you pass a device: 'kb' or a gamepad index
WB.coop.input({ move: [1, 0], attack: true })   // drive player two yourself: move is a SCREEN direction ([0,0] stops),
                                                // plus dodge:true, skill:1..4, flask:true; inputs add to the device's
WB.coop.state()           // { active, origin, device, p2:{x,y,hp,maxHp,level,flask,down,revive,skills}, p1Down }
WB.coop.leave()
```

Player two shares your camera, loot and experience and matches your level. A downed hero gets up when the other stands
beside them for 2.5 s; `WB.state().coop` mirrors `WB.coop.state()` while a partner is present.

## Duels against other players

Real-time player-versus-player over WebRTC, between two games in the same room.

```js
WB.room('my-room')        // join a room (no argument: the public duelling hall); WB.room(false) leaves
WB.duel.state()           // { online, room, peers:[{id,name,level,rating,inDuel}], record, incoming, outgoing, active, ... }
WB.duel.challenge(id)     // challenge a peer (no id: the first free one); needs you to be in the open world, not busy
WB.duel.accept()          // or .decline() when state().incoming is set
// once state().active: phase is 'count' | 'fight' | 'over' | 'result'; round, score {me, them}, timeLeft,
// opponent {name, hp %, x, y, dist, attacking, rolling}. Fight with the normal actions; WB.assist(true) helps.
WB.duel.rematch()         // on the result screen; starts when both ask
WB.duel.leave()           // leave the result screen, or forfeit a running duel
```

The opponent also appears in `WB.state().enemies` (id `duelist`) and their projectiles and ground attacks in
`threats`, exactly like monsters. `WB.bot(true)` accepts challenges, fights, and leaves when the match is over.
First to two rounds; damage and health are normalised, so level and gear numbers do not matter.

## How to play well

1. Follow `state().quest.target`. Talk to people marked with `!` and `?`.
2. With `WB.assist(true)` you only steer; without it, step out of anything in `threats` before `in` reaches 0
   (a dodge-roll makes you untouchable for 0.3 s).
3. Rest at lit waystones (`{rest:true}`) to refill the flask. Kindle unlit ones — they are respawn and travel points.
4. After a level-up call `{spend:true}` (or open the Skills menu and choose yourself).
5. Each story dungeon hides two seal braziers; light both to open the boss door. `quest.target` points at them.

Plain DOM play works too: every control is a real `<button>`, menus are keyboard-navigable,
and the keyboard scheme is in the README.
