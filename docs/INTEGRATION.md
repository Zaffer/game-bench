# Integration notes (v2) — read after your brief; these OVERRIDE the brief and docs/DESIGN.md where they differ

## Situation
The first build wave was cut off half-way (budget ran out). Good partial code exists in most modules. Everyone is now a
FINISHER: keep what exists and works, complete what is missing, do not rewrite for taste.

## Budget discipline (hard constraint)
- The project has a hard, small token budget. Spend it on shipping code, not on deliberation or re-reading.
- Read only what you need: the contract (src/core/types.ts), your brief, your own files. Use `grep -n "^export"` on other
  modules instead of reading them. Skim research notes only when stuck.
- Write each file in ONE pass (Write), then fix with small Edits. No throwaway prototypes, no long scratch tests.
- Verify with: `bun x tsc --noEmit -p tsconfig.json 2>&1 | grep <your paths>` + ONE focused runtime check from your brief.
- Target: done in 15–20 minutes. A complete, slightly plain module beats a brilliant unfinished one.
- Never run git. Never edit files you do not own (report needed contract changes in your final message instead).

## Scope decisions (cuts)
- Areas that ship: `vale` (overworld), `chapel` (Flame lead dungeon + Choirmaster), `beacon` (finale: Keeper Maren, then the
  Undertow), `undertow` (endgame roguelite floors, generated). 
- CUT: the `mine` sub-area. The Glass lead resolves on the overworld at the Quarry: clear the pickers' siege at the kiln
  (defend-the-kiln waves, traps/barricades = the tower-defence bend), then the **Hollow Maw** boss in an open arena at the
  mine mouth ("the Hollow", around tile (38,114)). CUT: a separate `pit` area (Pit duels, if they ship, use the graveyard ring).
- Bosses that ship: Choirmaster, Glimmerhart (or the Brannoch duel if you side with the hart), Hollow Maw, Keeper Maren → the Undertow.
- Mobs that ship (ids, see docs/DESIGN.md §7 for behaviour): `dimling`, `mourner`, `snuffer`, `wailer`, `pallbearer`, `lurker`,
  `thornwolf`, `tusker`, `poacher_blade`, `poacher_bow`, `husk`. CUT: `grubmaw`, `slagcrawler`. Companion: `pip` (mothling).
  Sprite sets use exactly these ids; boss sets: `choirmaster`, `glimmerhart`, `brannoch`, `hollow_maw`, `maren`, `undertow`.
  Art ownership: art/characters.ts = hero + pip + dimling + thornwolf + mourner; art/mobs.ts = the other mobs; art/bosses.ts; art/npcs.ts.
- Online co-op, cards, pets-battling, farming are stretch goals decided later by the integrator. Local couch co-op is in.

## Wiring facts
- `src/main.ts` boots services then `src/game/boot.ts` → initProgress, initAI, initBosses, initWorld, initStoryRuntime, initHome,
  initPets, initPit, initEndgame, initCalm, initJournal, initNet (each `src/<mod>/index.ts`, stubs until written).
- World areas are produced as `AreaBuild` (src/world/types.ts) by generators and instantiated by the world runtime
  (`G.world`, src/world/api.ts). Until the runtime exists `G.world` is undefined: guard for it.
- Dev-only hooks must be behind `G.dev`. Storage keys/caches/channels start with `gloamwick:`. Relative URLs only.

## State after the finishing wave (read docs/REPORTS.md for exact exported names/ids — trust it over your brief)
The game now builds and boots: title → New Game → a sandbox area with the hero, dimlings, props, HUD. Foundation modules are
complete (sim, render/view, audio, input, ui + css, meta/save/agent API, vale + chapel + beacon + undertow builders, story
scripts + runner, all art sets). Build: `bun run build` (prod → dist/), `bun run tools/build.ts --dev` (→ .cache/dev, G.dev=true).
Headless play helper: tests/harness.ts (`openGame`, `Session.observe/tap/hold/screenshot`), example tests/play/boot.ts.

## Second-wave conventions (gameplay modules written in parallel — code to these, do not wait for each other)
- Use `grep -n "^export" src/<module>/*.ts` to learn finished APIs (src/sim/index.ts, interact.ts, mob.ts, defs.ts, combat.ts,
  party.ts, env.ts; src/story/index.ts; src/world/vale.ts, dungeons/index.ts). Each new module attaches its API to `G.<name>`
  via declaration merging in its own index.ts and registers its own save section with G.save.
- Mob defs + brains for the 11 shipped mobs: src/ai (registerMob/registerBrain from src/sim; re-registering overrides the sim's
  stand-ins). Boss mob def ids: `boss_choirmaster`, `boss_glimmerhart`, `boss_brannoch`, `boss_hollow_maw`, `boss_maren`,
  `boss_undertow` (src/bosses registers defs + brains; sprite sets `choirmaster`, `glimmerhart`, `brannoch`, `hollow_maw`,
  `maren`, `undertow` from art/bosses.ts). Area objects of type 'boss' carry `bossId` (e.g. 'glimmerhart') → def `boss_<bossId>`.
  src/bosses emits `bossStart` / `bossDead` ({bossId, def}) on G.events and drives G.ui.bossBar + boss music.
- World runtime (src/world/runtime.ts) owns: instantiating AreaBuilds into Areas + sim props (use the sim's spawnProp /
  registerInteraction / setLit), doors + travel, triggers (`trigger` event), `objectUse` events, spawn zones (respecting lit
  lamps), NPC entities (posted at their spots; idle/talk facing; walking only via moveNpc), regions (banner + music), waylamps
  (rest, respawn, fast travel, kindle screen entry), explored bitmap, day/night. It does NOT run dialogue or story logic.
- Story runtime (src/story/runtime) owns: initStory(), running scripts on NPC use / triggers / boss + siege outcomes, all hooks
  listed in the story report (spawn_boss, start_siege, spawn_wave, open_gate, move_npc, world_change, epilogue, credits …),
  objectives, the endings + credits flow, and marking the main story COMPLETE (src/meta/story.ts `story` object + flag `ending`)
  with an unmissable on-screen "Chapter complete" banner, then unlocking endgame (flag `endgame=1`).
- Pip's sprite set is `pip` (story data says `pet_pip`: alias in code). Pip's entity + behaviour: src/pets.
- Items/progression: src/progress + src/content/items.ts own inventory (`G.progress`), wax (currency/xp) spending, kindling
  (level-up) and equipment; item ids used by the story are listed in the story report — define every one of them.
- Everything must work with 1–4 local players and with keyboard+mouse, gamepad and touch (UI via G.ui widgets/nav only).
- Target: finish in ≤15 minutes. If something in your brief is not essential to the main story being playable start-to-finish
  and fun, do the simplest good version of it.
