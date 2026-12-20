# GLOAMWICK — plan (expansion of MEMO.md)

Clock: started 01:48, hard stop 06:48 (5 h). Branch/id: `gloamwick`. Everything shipped lives in `dist/`.

## What is being built
A demo chapter of an isometric pixel-art action-adventure RPG — see `docs/DESIGN.md` (game bible) and
`docs/ARCHITECTURE.md` (technical contract + house rules). One sentence: *a lamplighter and a moth walk into a
valley whose great Beacon has gone dark, and learn what its light was burning.*

### Memo → design mapping
| Memo asks for | How Gloamwick answers |
|---|---|
| real-time, isometric, pixel art, open world | 2:1 dimetric WebGL2 renderer at ~480×270 integer-scaled; 256×256 seamless valley + 5 sub-areas; sprites baked from primitive 3D rigs (Dead Cells-style) so every creature has 8 directions and consistent light |
| couch co-op / online with friends | 1–4 on one screen (drop-in by pressing a button), online via WebRTC (trystero), host-owned world, instanced gear, shared wax |
| adventuring + calm sessions | day/night you control by sleeping; homestead farming/building, cooking, fishing, cards, pets, mapping |
| reactions OR thinking | dodge/parry/perfect-dodge vs. light, oils, fire, lures, stealth (lantern shutter), bestiary weaknesses, terrain |
| game feel first | fixed 120 Hz sim, input edges captured in event handlers, act-on-press, 150 ms buffer, per-entity hit-stop, trauma shake, rumble |
| AI that makes you think | stage-manager (slot/attack budgets) + senses + one question per archetype; duelists use the player's own controller |
| progression worthwhile, no grind | kindling from discovered waylamps + wax, hand-placed lenses/wicks/uniques, capped kill power, pity counter |
| pick up and play; novice + expert | three difficulties any time, aim assist, Pip second wind; depth via parry, cancels, oils, builds |
| genre-bending | soulslike bonfires/wax, roguelite Undertow, twin-stick aiming, tower-defence sieges, co-op verbs |
| succinct, enjoyable characters | ≤2-sentence lines; eleven voiced-in-text characters; Pip speaks only in chirps |
| diegetic + simulationist | every convention has an in-world reason (bible §2); fog/fire/light/noise are simulated |
| mature with hints of cute | grief and the price of safety; Pip, critters, Tam |
| non-linear, not fetch quests | three leads in any order, each opens with a question and ends in a choice; finale after any two; three endings |
| nice-to-haves (only if done well) | pets, card game "Vigil", farming + base defence, PvP Pit — each gated by a quality check before it ships |
| controller, PWA, mobile/ultrawide/TV | gamepads ×4 with glyph switching + rumble; manifest + service worker (relative scope); integer scaling by device pixels; touch twin-stick |
| agent-playable, no cheating | `window.gloamwick` observe/act/step-lock, `dist/AGENTS.md`, loud story-complete signal, no mutation hooks in prod |
| hosting rules | `dist/` static, relative paths, `gloamwick:` namespace for storage/caches/rooms, `game.json`, saves < 500 kB in localStorage, exit → `/` |

## Process
1. **Research** (done: `docs/research/*.md`, 9 topics, parallel web research) → folded into the bible and architecture.
2. **Contract first**: `src/core/types.ts` so many engineers can build in parallel with strict file ownership.
3. **Waves** (multi-agent workflows, best model for everything that matters):
   - Wave 1 foundation: baker, tiles, props, fx/icons, renderer, sim+feel, input, audio, UI, build/PWA/save/agent API.
   - Wave 1.5 content that only needs the contract: story script, world generation, dungeons, card game.
   - Wave 2 game: AI + bestiary, bosses, items/progression/economy, journal UI, netcode, remaining art, integration of world + story.
   - Wave 3 breadth: homestead/defence, pets, the Pit (PvP + duelists), Undertow endgame, fishing/cooking, bot playthrough.
4. **Iteration loop until the clock runs out** (each cycle ≈ 20–30 min): build → automated smoke + full-story bot → human-style
   playtest agents (screenshots + agent API) → **blind judge panel** → triage → fix/redo in parallel → commit + push.
5. **Hardening**: performance pass, every menu/screen/interaction checked, mobile/ultrawide/TV screenshots, PWA audit, save-size audit.

## Quality gates (see GOALS.md for the scorecard)
- G0 boots with zero console errors on the production build; `bun install && bun run build` reproduces `dist/` from a clean clone.
- G1 the full story is completable by the no-cheat bot through the agent API in < 60 min of game time.
- G2 blind judge average ≥ 8/10 with no dimension < 7.
- G3 dist < 20 MB, save < 500 kB, 60 fps with 150 active entities at 4× CPU throttle.

## Risk register
| Risk | Mitigation |
|---|---|
| Parallel modules do not fit together | contract file, declaration merging, an integration pass after every wave, typecheck gate |
| Art reads as programmer art | baked 3D→pixel pipeline with one palette, contact-sheet self-review by every artist, judge on screenshots |
| Scope explosion | nice-to-haves are separate modules behind quality gates; story spine first |
| Online co-op flaky on public relays | BroadcastChannel transport for tests, host-owned design that tolerates latency, couch co-op is the primary mode |
| Usage/context limits | sub-agents carry the bulk; main thread keeps only reports; docs are the memory |
