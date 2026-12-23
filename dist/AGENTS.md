# CINDERWAKE — Agent Playability Guide

This guide helps an autonomous browser/UI agent play **CINDERWAKE** fairly, using the same controls and visual/tactical information available to a human player. There are **no cheats, no skip-mission commands, and no state mutators**.

---

## 1. Story Goal & How to Know When the Main Story Is Completed

Chapter 1 (**The Caldera Run**) consists of **5 story missions**:
1. `m1_rust_and_debt` — *Rust & Debt* (Glacier-4 Ice Ring)
2. `m2_phalanx_toll` — *The Phalanx Toll* (Concord Toll Relay 07)
3. `m3_crucible_vault` — *The Crucible Vault* (Boss: **Hearth-09**)
4. `m4_shatter_the_net` — *Shatter the Net* (3 Orbital Anchor Pylons + Hunter-Killers)
5. `m5_cinderwake` — *CINDERWAKE* (Final Boss: **ARCHON-IX: The Halo Sovereign**)

### Detecting Main Story Completion
When Mission 5 (`m5_cinderwake`) is cleared and the epilogue finishes, **all three** of the following become true automatically:
1. DOM attribute: `#app[data-story-completed="true"]`
2. On-screen Victory & Hangar badges: `[data-testid="story-complete-banner"]` (on Victory screen) and `[data-testid="badge-story-complete"]` (in the Hangar top bar)
3. Read-only telemetry: `window.__CINDERWAKE_OBSERVE__().story.mainStoryCompleted === true` (and `story.endgameUnlocked === true`, unlocking the endless *Abyssal Rift* endgame).

---

## 2. Read-Only Observation API (No Cheating)

To avoid brittle pixel-scraping while playing fairly with real keyboard/mouse/gamepad inputs, you may call the frozen, strictly read-only observer:

```js
const state = window.__CINDERWAKE_OBSERVE__();
```

Returned fields:
- `screen`: `'title' | 'hangar' | 'combat' | 'dialogue' | 'engineering' | 'foundry' | 'crew' | 'minigame' | 'multiplayer' | 'pause' | 'victory' | 'gameover'`
- `story`: `{ chapter, completedMissions, totalStoryMissions, currentMissionId, mainStoryCompleted, endgameUnlocked }`
- `resources`: `{ scrap, starGlass, cryoCoolant, chassisTier, powerRating }`
- `helix`: when on the Helix Breach minigame screen, `{ active, previewOnly, tier, gridSize, cursorX, cursorY, pulseTileX, pulseTileY, integrity, empCharges, traceTimer, score }`
- `combat` (when in combat, else `null`):
  - `missionId`, `isPvp`, `waveIndex`, `waveLabel`, `paused`, `duelCountdown`, `styleMultiplier`
  - `player`: `{ x, y, vx, vy, angle, hull, maxHull, shield, maxShield, heat, maxHeat, overheated, sweetSpotActive, capacitor, boostReady, parryReady, alive }`
  - `otherShips`: co-op allies or PvP rival ships `{ id, label, team, x, y, hull, shield, alive }`
  - `enemies`: array of `{ id, type, x, y, hp, maxHp, shield, primed, telegraphing }`
  - `pylons`: array of `{ id, label, x, y, hp }` (Mission 4 Anchor Pylons & Boss destructible Radiator/Shield Pods)
  - `obstacles`: array of solid asteroid cover `{ x, y, r }` (blocks shots, Stalker sniper lasers, Weaver beams, and Boss thermal beams!)
  - `bossBeams`: array of active/winding-up boss beams `{ x, y, angle, length, active, windingUp }`
  - `weaverBeams`: array of active Weaver laser tripwires `{ ax, ay, bx, by }`
  - `mortars`: array of incoming mortar impact zones `{ x, y, radius, eta }`
  - `gravWells` & `solarFlare`: active arena hazards
  - `threatsNearby`: array of hostile projectiles `{ x, y, vx, vy, parryable }`
  - `pickups`: array of `{ x, y, kind }`

Note: World coordinates are `(x, y)` on the orbital combat plane where `+x` is right and `+y` is down.

---

## 3. Controls (Human-Equivalent Inputs)

### Combat Controls (Keyboard + Mouse)
- **Move**: `KeyW` (up / `-y`), `KeyS` (down / `+y`), `KeyA` (left / `-x`), `KeyD` (right / `+x`)
- **Aim**: Move mouse cursor toward target screen coordinates (canvas raycasts mouse position onto the combat plane)
- **Fire Primary**: Hold Left Mouse Button (`mousedown` button 0) or hold `KeyJ`
- **Fire Secondary / Tactical (EMP / Singularity / Prism)**: Press `KeyQ` or `KeyK`
- **Boost Dash (with invulnerability frames)**: Press `Space` or `ShiftLeft`
- **Parry-Reflect Pulse**: Right-click or press `KeyE` / `KeyF` when a parryable enemy projectile is close
- **Active Heat Vent (clears nearby bullets in Sweet Spot 68%–95%)**: Press `KeyR`
- **Pause**: Press `Escape`

### Gamepad Support
Standard twin-stick mapping (`Left Stick` move, `Right Stick` aim, `RT` primary fire, `RB` secondary, `LT`/`A` boost, `LB` parry, `X` active vent, `D-Pad`/`A`/`B` menu navigation).

### Semantic UI Selectors (`data-testid`)
- Title: `[data-testid="btn-start"]`, `[data-testid="btn-exit"]`
- Hangar: `[data-testid="btn-launch-next"]`, `[data-testid="nav-engineering"]`, `[data-testid="nav-foundry"]`, `[data-testid="nav-minigame"]`, `[data-testid="nav-crew"]`, `[data-testid="nav-missions"]`, `[data-testid="btn-pet-pippin"]`
- Dialogue: `[data-testid="btn-dialogue-next"]`, `[data-testid="dialogue-choice-0"]`, `[data-testid="btn-dialogue-skip"]`
- Engineering Grid: `[data-testid="btn-auto-balanced"]`, `[data-testid="mod-<id>"]`, `[data-testid="eng-cell-<x>-<y>"]`, `[data-testid="btn-back-hangar"]`
- Launch Bay / Co-op / PvP: `[data-testid="btn-couch-coop"]`, `[data-testid="btn-webrtc-host"]`, `[data-testid="btn-webrtc-join"]`, `[data-testid="btn-pvp-bot"]`, `[data-testid="btn-pvp-local"]`, `[data-testid="btn-mission-<id>"]`
- Victory / Game Over: `[data-testid="btn-next-mission"]`, `[data-testid="btn-return-hangar"]`, `[data-testid="btn-retry-mission"]`

---

## 4. Recommended Fair Strategy

1. **Between every mission**, open **Engineering Grid** (`nav-engineering`), buy newly unlocked tier modules with Scrap, and place them adjacent to your Reactor / Conduits / Radiators (or use **Auto: Balanced** to wire strong synergies).
2. **Pet Pippin** in the Hangar before launching (`btn-pet-pippin`) for a 10-minute Lucky Capacitor combat buff.
3. **Combat Tactics**:
   - Keep strafing perpendicular to enemy fire to dodge & **Graze** projectiles for free Capacitor charge.
   - **Phalanx cruisers** block frontal shots—hit them with `KeyQ` (EMP/Arc) or flank behind them.
   - **Mend Drones** heal allies—destroy them first.
   - **Rail Stalkers** telegraph red sightlines (`telegraphing === true`)—Boost (`Space`) or Parry (`KeyE`) right before impact.
   - Use **Primer → Detonator** combos (`ARC` prime + Kinetic shot = **Kinetic Shatter**; `THERMAL` prime + Grav/Parry = **Implosion Nova**).
   - Tap `KeyR` (Active Vent) when `heat / maxHeat >= 0.72` to reset heat instantly and clear nearby bullets.
4. **Side Activities**: Try **Helix Breach** (`nav-minigame`) for extra Scrap & Foundry speed-ups, **Alloy Foundry** (`nav-foundry`) for real-time crafting, and **Caldera Duel Arena** (`nav-missions` → `btn-pvp-bot`) to test your ship build.
