# Gloamwick — Architecture & house rules (read fully before writing code)

Gloamwick is a browser action-adventure RPG: real-time, isometric (2:1 dimetric), pixel art, open world,
couch co-op (shared screen, up to 4) + online co-op (WebRTC). TypeScript, bundled by `bun build` into `dist/`.
Game id / namespace: **`gloamwick`** — every localStorage key, Cache name, BroadcastChannel and network room id
MUST start with `gloamwick:` (import `NS` from `src/core/types.ts`).

## Layout & ownership
```
src/core/types.ts   THE CONTRACT (integrator-owned, read it first; extend via declaration merging only)
src/core/game.ts    G singleton (services hang off it), event bus, rng, math helpers
src/main.ts         boot + fixed-step loop (integrator-owned)
src/render/         WebGL2 renderer, Fx (particles/shake/telegraphs), View (entities -> sprites, camera)
src/input/          keyboard+mouse, gamepads x4, touch, virtual frames, glyphs, rumble
src/audio/          WebAudio synth: sfx + adaptive music + ambience (no audio files)
src/sim/            world/areas, entities, collision, player controller, combat, statuses, projectiles, time of day, fog
src/ai/             (wave 2) senses, steering, stage-manager, mob brains, bosses
src/content/        (wave 2) data: items, weapons, arts, mobs, npcs, dialogue, quests, world generation
src/ui/             DOM overlay: HUD, prompts, dialogue, screens, title/pause/settings
src/meta/           save, settings, PWA glue, agent API, build-time constants
src/net/            (wave 2) WebRTC co-op
tools/bake/         build-time art baker + atlas packer  (art/ = model + tile + icon definitions)
tools/build.ts      bundles src -> dist/game.js, copies static files, runs bake if needed
static/             files copied verbatim into dist/ (index.html, css, manifest, sw.js, icons, AGENTS.md, game.json)
tests/              playwright-core scripts (system Chrome, `channel:'chrome'`), screenshots in tests/out/
```
Only edit files inside the paths you were assigned. If you need something from another module, code against
the contract in `types.ts`; if the contract is missing something, add the extension in YOUR module via
declaration merging and mention it in your final report. Never edit `types.ts`, `main.ts`, `game.ts`, `art/index.ts`,
`art/palette.ts`, `package.json` unless told you own them. Never run git commands. Never list or read git branches.

## Hard rules
- No runtime network fetches except `./assets/*` (relative paths only). No CDN links. No `alert/confirm/prompt`.
- No cheats/debug hooks in production: anything that mutates game state for testing must be behind `if (G.dev)`.
  `G.dev` is a build-time constant (false in dist) so the code is dead-stripped.
- Performance: zero per-frame allocations in hot paths (reuse arrays/objects, pool particles), no `forEach`/closures
  per entity per frame, no DOM writes per frame unless a value changed, typed arrays for grids.
- The sim advances only via `G.sim.step()` (fixed `SIM_DT = 1/120 s`). Never read wall-clock time in sim code;
  use `G.time.now` (sim seconds). Use `G.rng` for gameplay randomness.
- Players are driven ONLY by `InputFrame`s (`G.input.frame(slot)`), never by reading devices directly. This is how
  couch co-op, remote players, AI duelists, tests and the agent API all share one controller.
- Input must feel instant: actions start on the same sim step the press edge is seen (act on press, not release).
- Everything gameplay-relevant must be serialisable plain data (numbers/strings/arrays) — needed for saves + netcode.
- TypeScript strict. `bun x tsc --noEmit -p tsconfig.json` must show no errors in the files you own.
- Text shown to players: concise, British-flavoured, wry. No lorem ipsum, no placeholder art names leaking into UI.

## Coordinates
World = tile units; screen px `sx=(x-y)*16`, `sy=(x+y)*8 - z*20`. Controls are *screen-true*: convert stick/keys with
`screenDirToWorld`. Facing is a world angle; sprite dir index = `dir8(angle)` (0=+x → screen SE, 2=+y → SW, 4 → NW, 6 → NE).
Internal resolution ≈ 480×270 (integer upscaled; height 240..300 depending on display). One world unit along x or y ≈ 22.6 px;
a human is ≈ 1.45 world units tall ≈ 29 px.

## Frame flow (main.ts)
`input.poll()` → `ui.update(dt)` → N × `sim.step()` (skipped while `ui.blocking`/paused) → `fx.update(dt)` → `view.render()` → `audio.update(dt)`.
Sim reads `G.input.frame(slot)` then calls `G.input.consume(slot)` once per step.

## Combat feel spec v1 (sim owner implements; numbers are starting points — tune by feel)
- Move: top speed 4.6 tiles/s, reach top speed in ~60 ms, stop in ~80 ms. Out of combat for 2.5 s → "travel pace" +25%.
- Aim: explicit aim (mouse point / right stick) wins; otherwise face move direction; on attack press with aim assist on,
  snap facing to the best enemy within 3.2 tiles and ±55°.
- Input buffer 150 ms for attack/dodge/art; buffered input fires at the first cancellable step.
- Light combo (3 hits, per weapon family): windup ~4f@60 / active ~3f / recovery ~10f; small forward lunge; dodge-cancel allowed from
  the first recovery frame, attack-chain allowed from mid recovery.
- Heavy: hold ≥ 0.22 s to charge (full at 0.8 s, visible glow + sfx `charge_full`), release to strike; big poise damage, breaks guards.
- Dodge roll: 0.33 s, 3.1 tiles, i-frames from step 1 to 0.22 s, stamina 20. Perfect dodge (an attack would have hit during the
  first 0.13 s) → 0.2 s slow-motion beat (solo/local only), `perfect_dodge` sfx, next hit is a guaranteed crit, +1 flame.
- Block: frontal 150° arc, 80% reduction, stamina per hit; press within 0.14 s before impact = parry → attacker staggered 1.3 s, +1 flame.
- Stamina 100, regen 40/s after 0.55 s; you may act with any stamina > 0 (overdraw → "winded": regen delay 1.2 s).
- Hit-stop is PER ENTITY (`entity.freeze`): light 25 ms, heavy 60 ms, kill +25 ms, parry 80 ms. Never freeze the whole world.
- Enemy poise: damage builds stagger; at threshold enemy is staggered (crit window ×1.5 dmg). Backstabs (hit from behind an
  unaware/engaged-elsewhere enemy) crit.
- Flame (0..5 pips): +1 per ~4 landed hits, parry, perfect dodge; arts cost pips and have short cooldowns.
- Death: players go *downed* first (ally revives in 2 s by holding Interact nearby; solo: Pip the mothling rekindles you once per
  rest). Full party down = "guttered": wake at the last kindled waylamp, dropped wax waits where you fell.
- Co-op scaling: enemy HP × (1 + 0.5·(players−1)); never scale enemy damage.

## Art direction (baker + tiles + UI)
Mood: lamplight against a violet-teal fog. Dark, desaturated world; warm amber light is the accent and the player's tool.
Mature and melancholic with a few genuinely cute things (Pip the mothling, critters). Palette: ONLY `art/palette.ts` ramps.
Sprites: no anti-aliasing, 1 px selective outline (darkest ramp colour / INK), 3–5 tone banded shading lit from the upper-left,
readable silhouettes at 24–32 px tall. Humans ≈ 29 px tall in a 48×48 frame (weapon arcs may need 64×64).
Accent pixels (scarf/cloak trim that recolours per player) use the `accent` ramp written with **alpha = 254**.
Ground tiles are 32×16 diamonds (anchor 16,8). Props anchor at their ground-contact point.

## UI direction
DOM overlay above the canvas (`#ui`), pixel fonts (Silkscreen for labels, Pixelify Sans for body), palette colours as CSS variables,
`image-rendering: pixelated`. Diegetic framing: the HUD is the player's lantern + belt; the menu is a leather journal; currency is gloamwax.
Must work with keyboard, mouse, gamepad and touch; scale with `--ui-scale` so it reads on a phone, an ultrawide monitor and a 4K TV
(safe-area insets respected). Button glyphs always come from `G.input.glyph(slot, btn)`.
