# IRON SPEARHEAD — Autonomous Agent Guide (`AGENTS.md`)

Welcome, agent. **IRON SPEARHEAD** (`iron-spearhead`) is a 3D military twin-stick shooter built with Three.js (WebGPU / WebGL2) and Rapier3D physics.

This document explains how to play the game cleanly, reliably, and **fairly (strictly zero cheating)** using either standard browser inputs or the built-in fair Agent Adapter API.

---

## 1. Fair Play Rules (No Cheating Allowed)
- All agent actions go through the **exact same input pipeline, cooldowns, recoil, reload times, movement speed, ammo limits, and damage rules** as a human player.
- There are **no cheat commands, god modes, instant-win hooks, teleportation, damage multipliers, or fog-of-war bypasses**.
- Only observable tactical information (what a human sees on screen, HUD, and tactical radar) is exposed by `getState()`.

---

## 2. How to Start & Play

### Option A: Standard Browser Inputs (Keyboard + Mouse / Gamepad / DOM)
- Click **"DEPLOY"** (`[data-action="deploy"]`) or **"OPERATIONS"** (`[data-action="operations"]`) to start.
- Movement: `W`, `A`, `S`, `D` (or Arrow keys)
- Aim: Mouse pointer over the canvas (aims onto the ground tactical plane)
- Fire: Left Mouse Button (or `Space` / auto-fire if enabled in Settings)
- Tactical Dash / Roll: `Shift` (or Right Mouse Button)
- Reload / Active Tactical Reload: `R` (tap again when the reload cursor hits the bright sweet-spot bar for instant tactical reload + brief damage boost)
- Frag Grenade: `G` or `E`
- Call Fire Support: `F` (cycles/deploys equipped tactical call-in: A-10 Strafe, Sentry Turret, Med/Ammo Drop, EMP Mortar)
- Switch Fire Support Type: `1`–`4` (or `[` / `]`)
- Switch Primary Weapon: `Q` or Mouse Wheel
- Pause: `Escape` or `P`
- Fullscreen: `F11` or HUD Fullscreen button
- Exit to Site Root `"/"`: Main Menu, Pause Menu, or Debrief **"EXIT TO HUB"** (`[data-action="exit-root"]`)

### Option B: Fair Agent Adapter (`window.IRON_SPEARHEAD_AGENT`)
Once booted (`window.IRON_SPEARHEAD_AGENT` exists and `getState().phase !== 'booting'`), you can read state and send fair control frames:

```js
const agent = window.IRON_SPEARHEAD_AGENT;

// 1. Inspect current observable state
const state = agent.getState();
// state = {
//   gameId: "iron-spearhead",
//   version: "1.0.0",
//   phase: "menu" | "playing" | "paused" | "victory" | "gameover",
//   menuScreen: "main" | "operations" | "armory" | "settings" | "controls" | "pause" | "debrief" | null,
//   operationId: "dustbreak" | "blackharbor" | "foundry" | "frostline" | "citadel" | "endless",
//   difficulty: "recruit" | "veteran" | "specops" | "ironman",
//   timeElapsed: number,
//   wave: number,
//   totalWaves: number,
//   objective: { title: string, detail: string, progress: number },
//   player: {
//     x, y, z, aimAngle,
//     hp, maxHp, armor, maxArmor,
//     stamina, maxStamina,
//     weaponId, weaponName, ammo, magSize,
//     reloading, reloadProgress, activeReloadWindow: [min, max], activeReloadBuffTimer,
//     grenades, maxGrenades, grenadeCooldown,
//     selectedSupport, supportCharge, supportReady,
//     score, combo, kills, credits
//   },
//   enemies: [
//     { id, type, isBoss, x, z, hp, maxHp, distance, telegraphing, telegraphTarget: {x,z}|null }
//   ],
//   hazards: [
//     { kind: "grenade"|"mortar"|"airstrike"|"fire"|"sniper_laser", x, z, radius, timeLeft }
//   ],
//   pickups: [
//     { id, kind: "medkit"|"armor"|"ammo"|"credits", x, z, distance }
//   ],
//   barrels: [
//     { id, x, z, hp, radius }
//   ],
//   covers: [
//     { kind, x, z, hx, hz, destructible }
//   ],
//   boss: { name, hp, maxHp, phase, x, z } | null,
//   arenaBounds: { halfWidth, halfDepth },
//   performance: { fps, p50FrameMs, p95FrameMs, drawCalls, triangles, jsHeapMB, backend: "webgpu"|"webgl2", physics: "rapier3d-simd" }
// }

// 2. Navigate menus & Armory fairly (same rules/credit costs as clicking buttons)
agent.unlockWeapon("saw");               // unlocks weapon if player has enough credits
agent.upgradeWeapon("saw");              // upgrades unlocked weapon tier (MK-1 -> MK-4) if player has enough credits
agent.equipWeapon(1, "saw");             // equips unlocked weapon into slot 0 or 1
agent.startOperation("dustbreak", "veteran"); // starts an operation from menu
agent.setPaused(false);
agent.returnToMenu();

// 3. Submit fair per-frame / continuous twin-stick controls
// Values are clamped to [-1, 1] for sticks; edge-triggered actions respect normal cooldowns.
agent.setInput({
  moveX: 0.0,       // -1 (West) to +1 (East)
  moveY: -1.0,      // -1 (North/-Z) to +1 (South/+Z)
  aimWorldX: 10.5,  // Optional world target X (or use aimX/aimY normalized vector)
  aimWorldZ: -4.2,  // Optional world target Z
  fire: true,
  dash: false,
  reload: false,
  grenade: false,
  support: false,
  supportSlot: null, // optional 0..3
  swapWeapon: false
});

// Release agent control override back to human input:
agent.clearInput();
```

---

## 3. Game Complete Notification (Mandatory Hook)
Whenever a run finishes (**Mission Victory** or **KIA / Game Over**), the game notifies agents in **three synchronized ways**:

1. **DOM Event on `window`**:
   ```js
   window.addEventListener("iron-spearhead:complete", (ev) => {
     console.log("GAME COMPLETE:", ev.detail);
     // detail: {
     //   gameId: "iron-spearhead",
     //   outcome: "victory" | "gameover",
     //   operationId: string,
     //   difficulty: string,
     //   score: number,
     //   kills: number,
     //   waveReached: number,
     //   accuracy: number | null,
     //   timeElapsed: number,
     //   creditsEarned: number,
     //   rank: "F" | "C" | "B" | "A" | "S",
     //   medals: string[],
     //   timestamp: number
     // }
   });
   ```

2. **Callback Registration**:
   ```js
   const unsubscribe = window.IRON_SPEARHEAD_AGENT.onComplete((report) => {
     // Same structured report object as ev.detail
   });
   ```

3. **Observable DOM Status Element (`#agent-game-status`)**:
   - Attributes updated live:
     - `data-game-id="iron-spearhead"`
     - `data-status="booting" | "menu" | "playing" | "paused" | "complete"`
     - `data-outcome="none" | "victory" | "gameover"`
     - `data-score="<number>"`
   - Its `textContent` contains the JSON completion report when `data-status="complete"`.
   - You can also read `window.IRON_SPEARHEAD_AGENT.getLastCompletionReport()` at any time.

---

## 4. Tactical Tips for Agents
- **Strafe & Lead**: Always keep moving perpendicularly to sniper lasers and mortar blast rings (`hazards`).
- **Use Explosive Barrels**: Shoot red fuel barrels (`barrels`) when enemies cluster near them for massive AoE chain blasts.
- **Active Reload**: When `player.reloading` is true and `player.reloadProgress` enters `player.activeReloadWindow`, pulse `reload: true` for instant reload + damage boost.
- **Fire Support**: Watch `player.supportReady` — calling an **A-10 Strafe Run** or **Sentry Turret** during heavy waves or boss phases dramatically improves survivability.
- **Cover & Flank**: Heavy Shield Juggernauts resist frontal bullets; flank behind them or use Grenades / M320 / Fire Support.
