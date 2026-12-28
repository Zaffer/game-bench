# IRONHAIL agent interface

IRONHAIL is a twin-stick military shooter. Agents may play through the documented browser API only.

## Fair play

- Use `window.ironhail` methods listed below.
- Do not modify health, ammo, score, mission index, physics, or save data.
- Do not pause the simulation clock, skip waves, or grant invulnerability.
- Do not write `localStorage` keys. Saves belong to the game (`ironhail:` prefix).
- Human and agent runs share the same rules, damage, and win conditions.

## Ready state

Wait until `window.ironhail` exists and `window.ironhail.ready === true`.

## API

```js
const g = window.ironhail;

g.getObservation();
// {
//   t, mode, paused, complete, victory,
//   player: { x, z, yaw, hp, armor, ammo, reserve, grenades, dash, weapon, alive },
//   enemies: [{ id, type, x, z, hp, yaw }],
//   pickups: [{ kind, x, z }],
//   objective, score, wave, mission
// }

g.setAction({
  moveX: 0, moveZ: 0,   // -1..1 world XZ
  aimX: 1, aimZ: 0,     // world aim direction
  fire: false,
  dash: false,
  grenade: false,
  reload: false,
  swap: false
});

g.isComplete();          // true after campaign finale or leaving a finished run
g.getResult();           // { complete, victory, score, mission, wave }
g.onComplete(fn);        // called once when the campaign is finished
```

`setAction` injects the same inputs a player uses. Menus still require a start: from the title/command screens an agent may call `g.startCampaign()` or `g.startSurvival()` once. Those helpers only press the same start the UI exposes.

## Game complete

The campaign is complete after mission 5 (Citadel) is extracted. The game:

1. Sets `window.ironhail.complete = true`
2. Dispatches `window` event `ironhail:complete` with `detail` result
3. Invokes `onComplete` listeners

Survival has no campaign-complete flag; it ends on death.

## Coordinates

Y is up. Gameplay is on the XZ plane. +X is east, +Z is south. Aim is a direction, not a screen point.
