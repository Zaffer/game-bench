# AGENTS.md — Playing Ashen Crown: The Shattered Vale

`Ashen Crown: The Shattered Vale` (`id: "ashen-crown"`) exposes a structured, deterministic JavaScript observation and control interface at **`window.ASHEN_AGENT`**, alongside semantic `data-agent-*` attributes on key DOM controls and standard keyboard/mouse/gamepad inputs.

## Quick Start

1. Load `./index.html` in Chrome (or any modern browser).
2. Wait for `window.ASHEN_AGENT` to be defined (attached on `DOMContentLoaded`).
3. Start or resume a session:
   ```js
   window.ASHEN_AGENT.act('startNewGame'); // or 'continueGame'
   ```
4. Observe the world at any time:
   ```js
   const state = window.ASHEN_AGENT.getState();
   const valid = window.ASHEN_AGENT.getActions();
   const map   = window.ASHEN_AGENT.getMapSummary();
   ```

## Observation Schema (`window.ASHEN_AGENT.getState()`)

Returns a compact JSON-serializable snapshot containing:

- `screen`: `'title' | 'playing' | 'dialogue' | 'fishing' | 'modal:<tab>'`
- `world`: `{ id, name, biome, w, h }`
- `player`: `{ x, y, hp, maxHp, mp, maxMp, stamina, shield, level, xp, gold, skillPoints, flasks, maxFlasks, lanternOn, atk, def, skills[] }`
- `quest`: `{ stage, title, objective, shards[], woodsKills }`
- `discoveredShrines`: array of shrine IDs (`'havenbrook'`, `'woods'`, `'marsh'`, `'quarry'`, `'spire'`)
- `nearestInteract`: `{ id, label } | null`
- `nearbyEnemies`: up to 12 closest enemies with `{ id, typeId, name, x, y, dist, hp, maxHp, isBoss, isElite, spectral, weak, catchable, windingUp, parryable, staggered }`
- `nearbyProps`: up to 12 closest interactive props (`shrine`, `chest`, `gather`, `fishing`, `brazier`, `portal`, `raid_bell`, `signpost`)
- `npcs`: list of NPCs in the active world with distance
- `dialogue`: `{ speaker, text, choices: [{ index, label }] } | null`
- `fishing`: `{ cursor, zoneStart, zoneEnd, inZone } | null`
- `homestead`: `{ bestWave, raidActive, raidWave, plots[], defenses[] }`
- `petBattle`: `{ over, winner, turn, playerHp, enemyHp, moves[] } | null`
- `cardMatch`: `{ over, winner, turn, hand[], lanes } | null`
- `materials`, `pets`, `multiplayer`, `storageBytes`, `stats`

## Action Reference (`window.ASHEN_AGENT.act(command, ...args)`)

### Lifecycle & Navigation
- `startNewGame()` / `continueGame()`
- `moveTo(x, y)` — walks hero smoothly toward world coordinates `(x, y)`
- `moveDir(dx, dy, ms)` — directional world movement for `ms` milliseconds
- `stop()` — cancels movement
- `teleportShrine(shrineId)` — fast travel to a discovered Wayshrine (`'havenbrook'`, `'woods'`, `'marsh'`, `'quarry'`, `'spire'`)
- `openMenu(tab, subTab?)` — opens `'inventory' | 'skills' | 'craft' | 'homestead' | 'pets' | 'cards' | 'quests' | 'map' | 'multiplayer' | 'save' | 'rift'`
- `closeMenu()` — closes any open modal or dialogue
- `saveLocal(slot?)` / `loadLocal(slot?)` — persists/loads in `localStorage` under `ashen-crown:save_slot_<n>` (<100 KB)
- `exitGame()` — saves and navigates to site root `"/"`

### Real-Time Combat & Exploration
- `attack()` — melee combo strike (automatically Ripostes staggered enemies)
- `useSkill(slotIndex)` — casts equipped Active Skill `0..3`
- `dodge(dx, dy)` — stamina dodge roll with invulnerability frames
- `parry()` — timed parry window; parry when `enemy.parryable === true` to stagger enemies
- `useFlask()` — consumes a healing flask
- `toggleLantern()` — toggles Astral Lantern Spectral Sight (reveals hidden bridges, chests & weakens Veil Wraiths)
- `usePetSkill()` — triggers active Spirit Familiar companion ability
- `interact(targetId?)` — talks to NPC, opens chest, lights brazier, activates shrine, gathers herb/ore, starts fishing, rings raid bell, or bonds weakened catchable beasts
- `selectDialogue(index)` — chooses dialogue option `0..N`
- `reelFish()` — reels fishing line (succeeds when `state.fishing.inZone === true`)

### Progression, Homestead, Pets, TCG & Endgame
- `equip(itemId)` / `unlockStar(nodeId)` / `craft(recipeId)` / `brew(consumableId)` / `useConsumable(consumableId)`
- `plantCrop(plotId, cropId)` — `plot_0..plot_5`, crops: `'sunwheat' | 'emberroot' | 'moonpetal' | 'starbloom'`
- `waterPlot(plotId)` / `harvestPlot(plotId)` / `harvestAll()`
- `buildDefense(padId, typeId)` — `pad_0..pad_5`, types: `'barricade' | 'turret_flame' | 'turret_frost' | 'turret_tesla' | 'beacon_heal'`
- `upgradeDefense(padId)` / `startDefenseWave(waveNum?)`
- `trainPet(drill)` (`'atk' | 'hp' | 'def'`) / `feedPet(foodId)` / `evolvePet()`
- `startPetBattle(tier)` / `petBattleMove(moveIdx)`
- `startCardMatch(opponentId)` (`'mira' | 'pip' | 'rowan'`) / `playCard(handIdx, lane)` (`'vanguard' | 'arcane' | 'wild'`)
- `enterRift(tier)` / `startArenaDuel()`
- `toggleCouchCoop()` / `joinMultiplayer(roomCode, pvp?)`

## Chapter I Playthrough Checklist for Agents

1. `act('startNewGame')`, move near Elder Rowan `(16, 34)`, `act('interact', 'elder_rowan')`, `act('selectDialogue', 0)` -> Stage 1.
2. Walk east across the bridge `(27, 37)` into Whispering Woods, activate Glade Wayshrine `(38, 36)`, defeat 3 monsters -> Stage 2.
3. Collect all **3 Ember Shards**:
   - Light the 3 Ancient Braziers around `(43, 32)`, `(48, 36)`, `(43, 40)` with `useSkill(0)` (Cinder Slash) or `interact`.
   - Defeat **Oakhart, The Mire Stag** in Moonwell Marsh `(49, 65)`.
   - Defeat **Varkos the Ironbound** in Ironridge Quarry `(50, 12)`.
4. Enter **The Sunken Spire** `(70, 37)` and defeat **Malakor** (2 phases) -> Stage 4.
5. Teleport to Havenbrook (`act('teleportShrine', 'havenbrook')`) and speak with Elder Rowan -> Epilogue & Endgame (**Endless Ashen Rifts**, **Homestead Raid Waves**, **Pet Arena**, **Crown & Ember TCG**, **PvP Arena**).

## Shared-Origin Storage & Isolation Notes

All persistent browser state for this game is strictly isolated under the `"ashen-crown:"` prefix:
- `localStorage`: `ashen-crown:save_slot_0..2`, `ashen-crown:active_slot`, `ashen-crown:settings` (strictly < 100 KB total)
- Cache Storage (Service Worker): `ashen-crown:cache-v2`
- BroadcastChannel / WebRTC: `ashen-crown:room:<CODE>`, `ashen-crown:trystero-v1`

## Automated Headless Verification

Run the included end-to-end agent playthrough & performance benchmark:
```bash
bun run tests/playtest.mjs
```
