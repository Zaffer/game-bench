# Gloamwick — guide for agent players

Gloamwick is a real-time isometric action RPG. You are **Wick**, a Guild lamplighter sent to a fog-drowned valley whose
Beacon has gone dark, with **Pip**, a mothling who lives in your lantern. This file explains how an automated player can
play it **the way a person would**: by reading what is on screen and pressing buttons. There are no cheats, no teleports
and no hidden state in the shipped build — the interface only reports what a player could see.

## Start

1. Open `index.html?agent=1` (relative to wherever the game is hosted). `?agent=1` turns on **step-lock**: the world only
   advances inside your `act()` / `advance()` calls, so you can think for as long as you like between inputs.
2. Wait until `window.gloamwick` exists. `window.gloamwick.help()` prints a short version of this guide.
3. You start on the title screen. `await gloamwick.ui.actions(['confirm'])` chooses the focused entry (**New Game**, or
   **Continue** if a save exists). Progress saves automatically to local storage at waylamps and story beats.

## The interface (`window.gloamwick`)

| Call | What it does |
|---|---|
| `observe()` | JSON of what is on screen now (see below). |
| `await act(input, ms)` | Hold an input for `ms` of game time, then return `observe()` plus `acted`. Returns early when you are hurt, a new enemy or prompt appears, a dialogue or menu opens, or you go down. |
| `await press(button, ms)` | Tap one button, then let `ms` pass. |
| `await advance(ms)` | Let time pass with nothing pressed (at most 10 000 ms per call). |
| `await ui.actions([...])` | Menu / dialogue presses: `up down left right confirm cancel tabL tabR menu journal alt alt2`. |
| `ui.state()` | Open screen, focused item, dialogue and overlay text. |
| `setStepLock(bool)` / `releaseAll()` | Toggle step-lock / let go of everything. |

`input = { move:[x,y] | toward:{dx,dy}, aim:[x,y] | aimAt:{dx,dy}, hold:[buttons], press:[buttons], noInterrupt? }`

- `move` / `aim` are **screen space** (x right, y down, length ≤ 1). `toward` / `aimAt` take the same `dx, dy` (in tiles,
  relative to you) that `observe()` reports for every entity and prompt — the easy way to walk to or aim at something.
- Buttons: `Attack, Heavy, Dodge, Block, Art1, Art2, Art3, Interact, Flask, Item, ItemNext, Lantern, PetCmd, Journal, Pause`.

### What `observe()` tells you

- `phase`: `title | playing | dialog | menu | downed …` — who has the controls.
- `objective`: the current suggestion (the story is non-linear: any lead, any order).
- `objectiveMarker`: `{ name, dx, dy, dist, dir }` toward the place the objective is about, measured from you right now
  (`dx, dy` in tiles — pass them to `toward`; `dir` is a screen compass word, `N` = up the screen). `null` when the place
  is unknown or inside another area you have not entered (for a dungeon it points at its door). People see the same thing
  as an arrow and a pace count on the objective plate.
- `blocked`: `{ N, NE, E, SE, S, SW, W, NW }` — `true` when you cannot walk about a tile that way (screen directions,
  the same words as `dir`; `N` is `move:[0,-1]`, `E` is `move:[1,0]`).
- `players[0]`: hp, stamina, flame (fuel for lantern arts), flasks, wax (currency + experience), position, weapon, arts.
- `entities[]`: what is visible near you — `kind` (mob / npc / prop / pet), `def`, `dx, dy, dist, dir`, `anim`, `hostile`.
  An enemy whose `anim` is `windup` is about to strike: dodge or block now.
  `los` is false when a wall stands between you and it (listed because it is on screen, but you cannot hit or reach it
  in a straight line). The list is capped: the nearest are kept, plus the nearest one of every kind of prop
  (`moreEntities` counts what was left out). Neutral creatures such as the Glimmerhart are **not** `hostile`: striking
  one, or approaching it with the lantern shuttered, are story choices, not requirements.
- `interact[]` (alias `prompts[]`): interaction prompts in reach (text + button, sometimes hold progress). Absent when
  nothing is in reach. Walk around solid props (lore stones, carts, fences) — `toward` moves in a straight line.
- `dialog`: speaker, text and — once the line has finished writing — `choices` with the cursor `focus`. While
  `dialog.typing` is true press `confirm` once and observe again before choosing.
- `screen`: the open menu, if any. `log`: recent banners and notes. `time`: `{ phase: dawn|day|dusk|night, clock }`.
  Nights are thick with fog: stay near lit lamps, and kindle the ones you pass.
- `story`: `{ completed, ending }`.
- `phase: 'menu'` with `screen.id: 'overlay'` is a hint or text plate (no menu behind it): read it with `ui.state()`,
  then `ui.actions(['cancel'])` dismisses it.
- `act()` / `advance()` run at most **10 seconds** of game time per call (longer values are capped): loop for long waits.

### How to navigate

1. Read `o = observe()`; if `o.objectiveMarker` is null open the journal (`Journal`) and read the lead, or explore.
2. Take `d = o.objectiveMarker.dir`. If `o.blocked[d]` is true, try the neighbouring directions (NW -> W or N, ...).
3. `await act({ move: screenVector(d) }, 400)` — or `{ toward: { dx, dy } }` when nothing is in the way.
4. Repeat; `dist` should fall. If it does not for a few steps, keep the detour direction longer (walls are long).
5. When `dist` < 3 look at `interact[]` and `entities[]` (prefer `los: true`) and walk `toward` the one you need.
6. A new `objective` moves the marker: follow it again. Kindle every waylamp you pass (checkpoint + free kindling).

### The kindle screen (`screen.id: 'kindle'`)

Opens from a kindled waylamp's menu (entry "Kindle"); it can also open by itself when a kindling becomes affordable. Row 0 is
**Rise** (leave, changes nothing); the rows below are the stats you can grow, each showing `FREE` or the wax cost
(60 wax at first, about a third more each time). The first kindle of every waylamp grants one free kindling. To spend:
move `down` to a stat and `confirm` — a free kindling is spent at once, a paid one asks for a second `confirm` on the
same row. To leave: `confirm` on Rise, or `cancel`.

## Playing

- **Move** with `move` / `toward`. **Attack** chains a 3-hit combo; **Heavy** can be held to charge; **Dodge** has
  invulnerability from its first frame and costs stamina; **Block** just before a hit parries. Inputs are buffered.
- **Lantern** shutters or opens your lamp. Light matters: some things fear it, some are drawn to it, some only wake
  when it is rude. **Art1–3** spend flame (earned by landing hits and kindling lamps). **Flask** heals.
- **Interact** (hold where the prompt shows a ring) kindles lamps, opens chests, talks, rests. Kindled **waylamps** are
  checkpoints: rest, spend wax to *kindle* yourself (level up), and fast-travel between them.
- **PetCmd**: tap — Pip fetches a pickup or lights the nearest unlit lamp; hold — Pip dazzles what you aim at.
- **Journal** opens leads (who said what, where to go next), the map, bestiary and lore. `cancel` closes any screen.
- In shops and loops of dialogue choices, the last option (or `cancel`) leaves.
- If you fall, `phase` becomes `downed`. Alone, hold **Interact**: once per rest Pip's spark rekindles you where you lie
  (it also happens by itself after a few seconds). Otherwise you wake at the last waylamp and your dropped wax waits
  where you fell. In co-op a partner revives you by holding Interact beside you.
- Tall shielded enemies block frontal hits: get behind them, use **Heavy** to break the guard, or bring light.
- Calm things (optional): lamp rounds at dusk, fishing spots, cooking at lit campfires, feeding Pip.

### Shape of the chapter (about an hour for a person)

1. Follow the Tallow Road west, kindle the roadside waylamp, reach the village of Gloamwick and meet the elders at the inn.
2. Three leads open — **Flame** (the Saltmarsh and the Drowned Chapel), **Oil** (the Thornwood and its hart),
   **Glass** (the Quarry kiln and the Hollow). Take them in any order; each ends in a choice that changes the finale.
3. After **any two** leads the Beacon on Keeper's Rise opens (go at night). Climb it, face what is in the lamp room,
   and decide what the valley's light is worth. There are three endings.
4. Afterwards the valley stays open (endgame: the Undertow, bounties, unfinished leads).

## Knowing the main story is complete

All of these happen together when an ending has played:

- `observe().story.completed === true` and `observe().story.ending` names the ending (`long_burn`, `quiet_tide`, `vigil`).
- The page title becomes `Gloamwick — STORY COMPLETE`.
- The console logs `[gloamwick] MAIN STORY COMPLETE: <ending>`.
- On screen: credits, then a "CHAPTER COMPLETE" banner, and you are returned to the village.

## Human controls (for reference)

- Keyboard + mouse: `WASD` move, mouse aims, `LMB` attack, `RMB` heavy, `Space` dodge, `Shift` block, `1 2 3` arts,
  `E` interact, `Q` flask, `R` item, `F` lantern, `C` Pip, `Tab` journal, `Esc` pause. (`K` / `L` attack without a mouse.)
- Gamepad: left stick move, right stick aim, face buttons attack / dodge / interact, shoulders block / heavy / arts,
  Start pause. A second, third and fourth controller (or keyboard) can join from the pause menu for couch co-op.
- Touch: left thumb stick, right button cluster. Fullscreen and "Exit to site" are on the title and pause menus.

## Online play (optional)

Title or pause menu -> Play Together -> **Host online game** shows a five-letter code (and a `?join=CODE` link); a friend
chooses **Join online game** and enters it. The host runs the game; guests see its picture and HUD and send their input,
exactly like extra couch players (max 3 guests). Nothing connects unless one of these is chosen, and agents do not need it:
on a guest page `window.gloamwick` observes that page's own idle title state, not the host's game.

## Fair play

Use only `window.gloamwick` and ordinary keyboard / pointer / gamepad events. Do not edit local storage, call game
internals, or change the clock; the interface is designed so you never need to.

## After the chapter: the Undertow (endgame)
Once `observe().story.completed` is true a stair opens in the Hollow (west, past the kiln camp; journal lead "The Undertow",
world object `undertow_mouth`, prompt "The Undertow"). Use it and pick "Go down." Each floor: kill everything, then use the
stair ("Descend"). Every cleared floor adds wax to a haul that is paid only when you use the rope by a floor's entry
("Climb out"); a party wipe pays half the haul and half your purse and wakes you at your last waylamp. Each new deepest floor
grants a free kindling. Every 4th floor is a warden; beating one adds "Take the warden's stair." to the mouth's menu.
The objective line shows depth and haul while you are below.
