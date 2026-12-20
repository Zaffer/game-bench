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
