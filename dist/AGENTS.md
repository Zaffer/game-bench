# Tenderhook, for agents

A top-down space shooter with a home ship to walk around between jobs. You tow flight recorders out of a war graveyard. The main story is eight jobs. You can play it entirely from the page's JavaScript console.

**Goal:** finish the main story. When it is done, `agent.observe().story.complete` is `true`, `document.documentElement.dataset.story` is `"complete"`, and the console prints `TENDERHOOK: the main story is complete.` Everything after that is optional.

## How it works

`window.agent` reads what is on the screen and moves the same controls a person has. **The fight only moves while a call is running**, so take as long as you like to think. (Timers aboard, such as the furnace and the fabricator, run on the real clock, even with the page closed.) `observe()` answers at once. Every other call is async and returns the new observation.

```js
await agent.observe()              // what is on the screen now
await agent.click('First day')     // press a button: start of its text, or its number in panel.buttons
await agent.press('ok')            // 'ok' 'back' 'up' 'down' 'left' 'right' 'pause' 'alt'
await agent.talk()                 // read a conversation until it ends or you must choose. Then talk.choices, and click one
await agent.goto('chart')          // aboard: close any open panel, walk to a place and use it. IDs are in observe().places
await agent.wait(3)                // let 3 seconds pass
await agent.act({ ... })           // fly. See below
```

The game saves by itself. Reload and choose `Continue` at any time. `agent.release()` gives the clock back to a person.

## Flying: `agent.act({...})`

| Field | Meaning |
|---|---|
| `move` | `[x, y]` direction (y is up), `'marker'` (go to the objective), `'away'` (from the nearest enemy), `{orbit: id, r: 12}` (circle something), `{to: id}` or `{to: [dx, dy], r: 5}` |
| `aim` | `'nearest'` enemy, `'marker'` (the nearest objective: a clamp, a turret, a box), an `id`, or `[dx, dy]`. Guns lead moving targets for you |
| `fire` | hold the trigger |
| `hook` | hold the grapple: fires, grabs, then reels in. **Letting go throws what you hold** where you aim. It stays held only if you pass `hook: true` in every call |
| `kick` | a short dash. Shots pass through you |
| `vent` | dump your heat as a shockwave that stuns and clears bullets |
| `q`, `e` | ship abilities, if fitted |
| `call` | call in the favour you chose at the chart. Once a job |
| `for` | seconds, up to 10. Default 0.5 |
| `until` | stop early on any of `'hit'`, `'hot'`, `'hooked'`, `'objective'`, `'panel'` |

Positions in `observe()` are relative to you, in metres. `markers` are the objective, nearest first. `move: 'marker'` goes to the nearest, stops within easy hooking range of anything big, and steers round single rocks but not mazes: use `[x, y]` to get out of a corner. `enemies`, `things`, `rocks` and `dangerCircles` are what is on the screen. `saidLately` holds the last few things anybody said, in case you were busy. Game time only passes inside a call, and runs faster than a clock.

### How to survive

- **Keep moving.** `{move: {orbit: id, r: 12}, aim: id, fire: true, for: 2, until: ['hot']}` is a good default. It circles and shoots, and stops when you run hot.
- **Heat:** firing heats the ship. At 100% the guns seize. Vent at 80% or more (`me.whiteVentReady`) for the big one. Between 80% and 100% your guns also hit 25% harder.
- **Danger circles** land in `in` seconds. Be somewhere else, or `kick`.
- **Tearing:** enemies and wrecks with `parts` can be pulled apart. Hook one and keep holding for about three seconds.
- **Towing:** hook the thing, keep `hook: true`, and `move: 'marker'`. The marker becomes the place to bring it.
- **Talking them round** (later jobs): stun an enemy with a vent, kick or thrown rock, then hook it and hold for two seconds. From job 6 a beaten ship goes adrift (`stunned: true`, low hull) for seven seconds before it is lost, and that is the easiest time to do it. Whoever you talk round fights for you, and up to three come along on the next job.
- **When a big core or a mail cutter drags you**, `move` the opposite way or `kick`. Let go and you start again.
- **`THEY ARE LISTENING`** fills while you fire or run hot in the dark. Fly cold and it empties.
- **`progress`** is a bar with a percentage. Stay where the objective says until it fills.
- **Plated enemies** (`ping`, no damage): hit them with something heavy. A thrown rock, a vent, a kick.
- If the ship is destroyed you are reeled in and can go again from the last checkpoint. Each failure makes that job slightly easier. Settings has a `Difficulty` button; `Gentle` is allowed and nobody will say anything.

### Example: a fight

```js
let o = await agent.observe();
while (o.mode === 'space' && !o.panel) {
  const foe = o.enemies[0];
  if (o.me.whiteVentReady && foe && foe.dist < 9) o = await agent.act({ vent: true, for: 0.2 });
  else if (foe && foe.dist < 32) o = await agent.act({ move: { orbit: foe.id, r: 12 }, aim: foe.id, fire: !o.me.overheated, for: 1.5, until: ['hot', 'panel'] });
  else o = await agent.act({ move: 'marker', aim: 'nearest', fire: true, for: 1.5, until: ['hot', 'panel', 'objective'] });
}
```

Read `o.objective` and `o.hint` between calls. They say what to do, and `hook` jobs will not finish by shooting.

## Aboard the Second Helping

`observe().places` lists everywhere you can go, with a mark such as `[!]` where somebody has something to say. A sensible round between jobs:

1. `goto` each person with a `!`, then `talk()`. Pick answers with `click`.
2. `goto('bench')` to fit parts to the ship. `Ask Tam` offers three ways to build and does a decent job of whichever you pick. By hand: `observe().bench` has the hull (`#` is a usable cell), what is fitted and what is spare, then `await agent.fit('Radiator Fin', [x, y], turn)` (turn is 0 to 3 quarter turns) and `await agent.unfit([x, y])`. Cool guns fire longer, and fins like an open edge.
3. `goto('fabricator')` and `goto('bar')` to turn scrap into parts. A bigger hull is at `goto('press')`.
4. `goto('chart')`, choose the next job, pick who is on the radio for it (one favour a job, stronger the more they like you), and launch. `Odd job` entries are optional: a minute or two each. Every one leaves you something that lasts (the chart says what), pays more for a clean run, and can be flown again if it goes badly.

After the second job there is also the furnace shift, `goto('quench')`, an 80 second kitchen panic with hot metal. `observe().shift` shows the tickets, what you are holding and what it needs `next`. `goto('furnace')`, `goto('press')`, `goto('quench')` and `goto('fabricator')` (the hatch) walk there and do whatever the place offers. If it was not ready, `wait(0.5)` and `press('ok')`. On the press, `press('ok')` once more while `needle` is inside `strikeBetween`.

`goto('longline')` is The Deep, a fishing line. While it runs, `act({ move: [-1, 0] })` or `[1, 0]` steers: miss the fish on the way down, steer into them on the way up, and `observe().deep` lists what is near. `kick` yanks the line.

You are only ever as strong as the ship you built. If a job keeps going wrong, spend some scrap.

## Playing with others

`Fly with friends` on the title or pause menu makes a four-letter code. Open the page with `?join=CODE` to join one directly.

Please do not edit the save or reach into the page's internals. The game is the interesting part.
