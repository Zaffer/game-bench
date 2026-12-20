# Module reports (finishers) — exported names, ids, deviations, gaps

## v2:70c6a9610e2a9c81044ee38941f12277297f4538a71a37d8574fef5c57f10665

Render module is complete: typecheck is clean for `src/render/**`, and the headless check ran with no page errors.

**Exports** (`/home/james/CODE/game-bench-f52-v07/src/render/index.ts`): `createRenderer(): RendererX`, `createFx(): FxX`, `createView(): View`, plus types `RendererX`, `FxX`.

**New: `src/render/view.ts`**
- Camera follows the centroid of local, non-hidden players with velocity look-ahead on a critically damped spring; `snap()` and area changes snap it.
- `render()` calls `renderer.setArea()` itself when `G.area` changes identity, so sim only needs to assign `G.area`.
- Per entity: frame from `e.frame` or the cached `sprite/anim/dir8/frame` lookup, with flash, tint, alpha, scale, accent, outline, emissive and shake jitter.
- Also drawn: blob shadows, flickering entity lights, mob health arcs, player accent rings, downed ring with `HELP!` and revive arc, and `P1`–`P4` labels when more than one player.
- Ends with `G.fx.draw`, `renderer.end`, `G.audio.setListener`. Tiles, fringes, decos, fog and weather are drawn by the renderer from `G.env`.

**Deviations**
- `view.camera` is the smooth camera; Fx shake is applied only to the internal draw camera.
- `e.tint === 0` is treated as no tint.
- Decos carry no light; lamps need an entity with `light`.
- I edited `renderer.ts` `measureDevice` to fall back to css×dpr when the observed device-pixel box disagrees.

**Check** (`tests/scratch/render/`, 256x256 area, 4000 decos, atlas baked into scratch): 1576 sprites average 0.25 ms CPU per frame; 1920x1080 gives 480x270 at x4, 844x390@3 gives 633x293 at x4.

**Gaps**
- `dist/assets/atlas.json` is still an empty placeholder.
- No character anim sets existed, so the anim path was tested with aliased frames.
- 3440x1440 was not screenshotted.
- No interact prompts are drawn by the view.

## v2:087eba91112f814fb99473124d38a001e557354d91982795095ea0693d5aeb22

Baker module finished. `art/characters.ts` (BakeSource `characters`) bakes 3174 frames in ~0.75 s; my paths are tsc-clean (rig.ts:79 fixed, rig exports unchanged).

Not verified end to end: the last full bake aborted after `characters`, in another artist's source (most likely icons): `ascii: character "C" has no colour (row 5, col 6)`. The atlas only packed before that source changed (2048x2048, 60% full, with mobs/npcs/bosses still empty).

Files: `/home/james/CODE/game-bench-f52-v07/art/characters.ts`, `/home/james/CODE/game-bench-f52-v07/art/models/creatures.ts` (new: `bakePip`, `bakeDimling`, `bakeThornwolf`, `bakeMourner`, `bakeDummy`), `/home/james/CODE/game-bench-f52-v07/art/models/hero.ts` (unchanged).

Frames are `${set}/${anim}/${dir}/${i}`, 8 dirs except `dummy`.
- `hero_pole|hero_blade|hero_bow|hero_maul|hero_knives`: idle 4, walk 8, attack1/2/3 6 (hit 2, recover 4), heavy_charge 2, heavy 7 (hit 3, recover 5), dodge 6, hit 2, block 2, cast 5 (hit 2), down 2, interact 4.
- `pip`: idle 4, fly 4, attack 5 (hit 2, recover 3), sit 2, perch 2 (same as sit), happy 4, sad 2.
- `dimling`, `thornwolf`, `mourner`: idle 4, walk 6, windup 2, attack 5 (hit 2, recover 3), hit 2, die 5; `mourner` adds stone 1.
- `dummy` (1 dir): idle 1, hit 2, die 3.

Deviations and gaps:
- Pip's set id is `pip`, but `src/story/npcs.ts` references sprite `pet_pip`.
- Pip's hover (~8 px) is baked into idle/fly/attack/happy; sit/perch/sad rest on the anchor.
- `npc_sabine` and `tusker` not built.
- Thornwolf is narrow in the straight front/back views.
- Only the wolf got a second look after the fix pass.
- `anims()` re-renders even on a cache hit (~0.7 s).

## v2:60242e70e746f52574e33944f6b5713acd28c6801718f3554adfa67456cea2ba

Dungeons module finished. tsc is clean for my paths; `bun tools/dungeondump.ts` passes verifyBuild on chapel, beacon and 40/40 generated undertow floors (depths 1-20). I read the chapel and one undertow PNG; the beacon PNG was not viewed.

**Exports** (`/home/james/CODE/game-bench-f52-v07/src/world/dungeons/index.ts`)
- `DUNGEON_BUILDERS = { chapel: buildChapel, beacon: buildBeacon }`
- `buildUndertowFloor(depth, seed)` — 40x40, area id `undertow`; every 4th depth is a warden arena
- `UNDERTOW_WARDENS`, `UNDERTOW_SIZE`, `verifyBuild`

**Chapel ids**
- Arrivals: `entry`, `from_vale`, `chapel_crypt`
- Door `chapel_exit` (to vale, arrival `from_chapel`, tx/ty hardcoded 80.5,212.5 by the previous engineer — check against vale)
- Gate/lever: `chapel_gate` / `chapel_lever`
- Braziers: `chapel_brazier_1..4`, `crypt_brazier_1..4`, `nave_brazier_1..2`
- Waylamp `chapel_crypt`; bell `chapel_bell` (wakes group `choir`, mobs `choir_1..6`)
- Triggers: `choirmaster_arena`, `flame_altar`
- Boss def `boss_choirmaster`; lore `chapel_plaque_founders|odile|flame`; POIs `chapel_crypt`, `first_flame`

**Beacon ids**
- Arrivals: `entry`, `from_vale`, `floor2`, `floor3`, `lamp_room`, `floor1_stair`, `floor2_stair`, `lamp_room_stair`
- Door `beacon_exit` (arrival `from_beacon`, no tx/ty); same-area stair doors carry tx/ty
- Braziers: `beacon_brazier_1..4`, `beacon_loft_brazier_1..3`
- Waylamp `lamp_room_stair`; npc `maren`; triggers `lamp_room`, `beacon_hearth`
- Bosses `boss_maren`, `boss_undertow` (`dormant: true`)

**Undertow ids**
- Exit door `{to:'undertow', next:true, needsClear:true}`
- Triggers `ember_choice`, `warden_arena`
- Warden boss def `boss_<choirmaster|glimmerhart|hollow_maw|brannoch|maren>`, `warden: true`

**Deviations**
- Maps are painted with a `Sketch` helper, not literal ASCII rows.
- Argument order is `(depth, seed)`.
- Gallery uses husk + lurker (slagcrawler cut).
- Boss def names other than `boss_choirmaster` are my guesses.

**Gaps**
- No mine or pit.
- Lore text id `beacon_log_maren` needs content.
- Combat rooms have less than 9x9 clear floor.

## v2:20238a2c268b911e4a91019a9119a4dc2dabb7c1133e588340567ebc9c957508

Audio module is complete: typecheck is clean for src/audio, and an offline Chrome render of all 100 SFX ids and all 11 music states showed no NaNs, no missing ids, and peaks under 0.86. Nothing was auditioned by ear.

**Exists (src/audio/)**
- `index.ts` exports `createAudio(ctxOverride?: BaseAudioContext): AudioService & AudioDebug`. `main.ts`'s existing `createAudio()` + `init()` + `update(dt)` wiring works unchanged.
- `trim.ts` is a generated per-id gain table (`TRIM`). Regenerate with `bun tests/scratch/audio/test.ts calib` after any edit to `sfx.ts`; `bun tests/scratch/audio/test.ts` runs the check.
- `engine.ts` and `sfx.ts` are kept as they were.

**Behaviour other modules rely on**
- `init()` installs its own first-gesture unlock (pointerdown/keydown/touchend/mousedown) and suspends on tab hide. Calling `unlock()` manually is also fine.
- `music()`, `ambience()`, `intensity()` and `setVolumes()` called before unlock are remembered and applied.
- `intensity(v)` is audible only over village/explore/night/dungeon/calm/finale. `combat` and `boss` are full tracks of their own.
- Default volumes are 0.8 / 0.6 / 0.8. Ambience follows the sfx slider at 0.8x.
- `play()` is silent beyond 22 tiles and caps at 24 voices (200 rapid calls held at 24).

**Deviations**
- Extra non-contract debug methods `_engine()`, `_tick(lookahead)`, `_voices()`, plus the optional ctx argument.
- No contract changes needed.

**Known gaps**
- `cards` music is the thinnest track (-23.7 dB RMS after one gain bump).
- `fire_loop` is a one-shot, so the caller must retrigger it.
- Music stalls in throttled background tabs.
- Volume settings are not persisted here.

## v2:effba2b6e8d74e59b2eb026d62934e8bfeefdfd9be1c81518810bf5dbdbf5bf6

`/home/james/CODE/game-bench-f52-v07/art/mobs.ts` is complete: `source: BakeSource` (name `mobs`), 8 sets, 1768 frames, 8 directions each, named `${set}/${anim}/${dir}/${i}`. Typecheck is clean for my paths. I baked each set and viewed key-frame sheets with one fix pass; I did not run the full `tools/bake/main.ts` atlas pack, to avoid colliding with parallel bakes.

**Exports:** `source`, `MOB_BAKERS` (per-set bakers), `MOB_SETS`.

**Standard anims on every set:** idle 4 loop, walk 6 loop, windup 2 loop, attack 5 (hitFrame 2, recoverFrame 3), hit 2, die 5.

**Extras and max trimmed size:**
- `snuffer` (37x42): `snuff` 4 loop
- `wailer` (38x37): `cast` 5 (hit 2, recover 3)
- `pallbearer` (52x60, about 36 px tall): `guard` 2 loop
- `lurker` (44x37): `hidden` 2 loop, `emerge` 4, `grab` 4 loop
- `tusker` (46x44): `charge` 4 loop, `stunned` 2 loop
- `poacher_blade` (38x44): `block` 2
- `poacher_bow` (42x38): attack is draw/loose
- `husk` (35x39): attack is a left-hand rock throw

**Deviations:**
- `lurker` bakes its own dark bog pool and ripple ring into every frame.
- `snuffer` and `husk` walk at 7 fps (the rig's shamble gait), not 10.

**Known gaps:**
- `husk` facing the camera: the helmet brim hides the face and lamp.
- `snuffer` attack facing the camera: the cone foreshortens to a disc.
- No thrown-rock or arrow projectile sprites; those would need to come from fx.

Review scripts: `tests/scratch/artmobs/sheet.ts` and `combo.ts`; sheets are in `.cache/bake-artmobs/`.

## v2:169af44ba5d9099f392512f488bc8a2a2abeca2c6983f0d2a9d2650dfe3f8287

**artbosses: done in one file, `/home/james/CODE/game-bench-f52-v07/art/bosses.ts`.** Typecheck is clean and it bakes 2080 frames in about 1.4 s, but no atlas was written: the full bake crashes afterwards in `icons` (`ascii: character "C" has no colour`, not my file).

Exports: `source: BakeSource` (name `'bosses'`) and `BOSS_SETS`. Frames are `<set>/<anim>/<dir 0-7>/<i>`, all 8 directions.

Sets and anims (frame counts; hitFrame 3 / recoverFrame 4 on the 6-frame attacks):
- **`choirmaster`**: idle4 walk6 windup2 attack6 slam6 cast6 toll4 hit2 stagger2 die7
- **`glimmerhart`**: idle4 walk6 windup2 attack5 hit2 die5 charge6 flare6 stagger2
- **`brannoch`**: idle4 walk6 windup2 attack5 windup_lunge2 lunge5 hit2 die5 parry3 roll5 whistle4 stagger2 yield3
- **`hollow_maw`**: idle4 windup2 attack6 spit6 burrow5 erupt5 dust2 stagger2 hit2 die7
- **`maren`**: idle4 walk6 windup2 attack5 windup_thrust2 thrust5 hit2 die5 cast6 roll5 stagger2 kneel2
- **`undertow`**: idle6 windup2 attack6 reach6 cast6 pull4 hit2 stagger2 die8

Deviations:
- Set ids follow INTEGRATION.md, not the brief's `boss_*` / `hart` names.
- The 5-frame library attacks (hart `attack`; Brannoch/Maren `attack`, `lunge`/`thrust`) use the rig's mob timings, hitFrame 2 / recoverFrame 3.
- Brannoch and Maren are about 1.3x hero size, not 1.5x.
- The brief's deco props (`beacon_lens_*`, `first_flame`, `kiln_lit`, `ember_altar`) are not built.

Known gaps:
- Choirmaster and Undertow were enlarged in the fix pass and their sheets not re-read.
- The Brannoch sheet was never viewed.
- Brannoch has no bow-shot anim.
- Maren's roll frames look rough.
- Trimmed frame sizes were not measured.

Sheets are in `tests/out/sheets/bosses.<set>.png`.

## v2:f430abb444a0c9211037c61120a0abd2a813849c234d415ce4a322fa96e21381

Story module complete. tsc is clean for src/story/** (excluding runtime); `bun tests/scratch/story/walk.ts` prints OK: 88 scripts, 61 playthroughs, every call/lead/speaker/hook-`then` id resolves, all lines <=95 chars, three endings reachable and correctly gated.

**New files** in /home/james/CODE/game-bench-f52-v07/src/story: dialogue/{flame,oil,glass,finale}.ts, lore.ts, scripts.ts, runner.ts, index.ts.

**index.ts exports:** SCRIPTS, LEADS, LEAD_BY_ID, MAIN_LEADS, DIR, NPCS, NPC_BY_ID, PLACES, SPEAKERS, MAREN_AFTER, ENDINGS, ENDING_BY_ID, CREDITS, RELIGHT_WAX, LORE, LORE_BY_ID, TIPS, BESTIARY, BARKS, dsl, initStory, storyApi, runScript, registerHook, advanceLead, resetStory, testCond.

**Runtime must:**
- Call `initStory()` (sets G.story, registers save section 'story').
- Run the script named in a hook's `then`/`fail` arg when that fight ends (spawn_boss, start_siege, spawn_wave).
- Trigger: flame_nave, flame_plaque, flame_altar, oil_spoor, oil_glade, oil_hunt_start (first hit on hart), oil_calm (honeythistle, lantern shuttered), glass_hollow, beacon_causeway, beacon_tower (night) / beacon_tower_locked (day), beacon_hearth.
- Mid-fight barks, optional: `*_p2`/`*_p3`, glass_siege_wave1-3, beacon_ally_*.

The runner sets lead_<id>, order_<id>, leads_done and auto-runs beacon_unlock at two.

**Hooks used:** fade, music, pip, spawn_wave, spawn_boss, reveal_boss, start_siege, open_gate, move_npc, camera_pan, unlock, save, sfx, set_time, world_change{id}, choir, ally, epilogue, credits, rest, feed_pip, open_shop/cards/pets/craft/pit/noticeboard; optional emote, bark, wait, give_item, take_item.

**Deviations:** Glass stage id `mine` kept, now meaning the overworld Hollow (38,114). Item ids are invented (lens_requiem, wick_choir, bow_harthorn, charm_harts_favour, hammer_kiln, lens_ward, sunstone, lens_shards, glimmer_fat, honeythistle, lamp_oil, barricade_kit, lamp_post_kit).

**Gaps:** no docs/STORY.md; `fenwick_saved` is set at the choice, not on siege success.

## v2:ac64f35d2d4f74f08ef3d3b201d727ad2e6381ae901c8db20757cde40aaa1c0b

art/npcs.ts, art/fx.ts and art/icons.ts are written and bake into the full atlas (4096², 80.4% full, no problems reported); typecheck is clean on my paths. Sheets read once, one fix pass on portraits. Nothing was tested in-game.

**npcs** (`source`, `NPC_SETS`, `PORTRAIT_IDS`, `NPC_FRAME`; rigs in /home/james/CODE/game-bench-f52-v07/art/models/npcs/cast.ts)
- 8-dir sets with idle4/walk6/talk2/work4: `npc_sabine`, `npc_odile`, `npc_brannoch`, `npc_wren`, `npc_marta`, `npc_finch`, `npc_hob`, `npc_greaves`, `npc_fenwick`.
- `npc_maren` has idle/walk/talk/kneel2; `villager_a|b|c` have idle/walk/talk; `npc_tam` (alias `child_tam`) adds pet4.
- `hound`: idle, walk, windup, attack5 (hitFrame 2), hit, die.
- `boss_brannoch`: idle, walk, windup, attack, attack2, shoot (hitFrame 3), dodge6, block2, hit, die (ends kneeling).
- `boss_maren`: idle, walk, windup, attack, attack2, attack3 (6f, hitFrame 3), cast (hitFrame 2), dodge, hit, kneel, die.
- Portraits `portrait/<id>`, 40x40, noTrim: pip, sabine, odile, brannoch, wren, marta, finch, hob, greaves, maren, tam, fenwick, villager.

**fx** (`source`, `FX_SETS`): every set and static frame in the fxicons brief, plus particle sprites `fx/<ParticleKind>` for all 16 kinds, and aliases `pickup/wax` and `fx/fog/0/0`.

**icons** (`source`, `ICON_IDS`, `ICON_ALIASES`): 133 `icon/<id>` at 16x16, noTrim, plus aliases gloamwax, candle, moth, pip, gloam, low_fog, sword, hp, gold.

**Deviations**
- Walk is 6 frames, not 8, to save atlas space.
- The story uses `npc_tam`, so that is the primary set name.
- Two icon legends fixed in art/px (`bandage`, `dusk`).

**Gaps**
- No `portrait/choirmaster` or `icon/card_*` (the story and cards reference them).
- Boss anims and most NPC work poses were only spot-checked on one frame each.

## v2:3324ee7395866e0006ec4534cbc949d90935b2adf48788bf817a50400b862244

Sim module is complete: `tsc` is clean for src/sim, and the headless test (`bun tests/scratch/sim/logic.ts`) passes all 23 checks. Not run in a browser.

**New files** (src/sim/)
- `index.ts`: `createSim()`, `setWorldBuilder(fn)`; save sections `sim` and `flags`; sets `G.input.onJoinRequest`; `window.__dbg` behind `G.dev`.
- `interact.ts`: `registerInteraction(kind,{use,prompt?})`, `setLit(e,lit,by,quiet?)`, `spawnProp`, `restoreProps`, `restAt`, `propByTag`, `isLit`.
- `env.ts`: `igniteTile`, `setTod`, `isNight`, `phaseOf`, `clearFires`.
- `content.ts`: registry data, which was missing entirely.

**Ids**
- Weapons: `lamp_glaive`, `wick_blade`, `quarry_maul`, `moth_knives`, `reed_bow`.
- Arts: `flare`, `bolt`.
- Mobs: `dimling`, `thornwolf`, `dummy`, plus plain stand-ins for the other nine roster ids (re-registering overrides).
- Brains: `skirmisher`, `archer`.
- `G.sim.spawn` defs: any mob id, `waylamp`, `lamp_post`, `brazier`, `campfire`, `candles`, `chest`, `chest_rare`, `wax`, `pickup`, else a generic prop. Opts: `id`, `area`, `lit`, `interact`.
- Flags: `lamp:last` ("area|x|y|tag"), `lamp:<tag>`, `lit:<tag>`, `open:<tag>`.

**Deviations**
- `newGame()` calls `G.world.load()` then `G.world.build('vale')` for the entry point (assumes `build` is cached), else builds the sandbox.
- `setLit` emits both `lampLit` and the world's `lit`; `G.world.setLit` should delegate to it.
- Edited `player.ts`: the input buffer no longer runs down during hit-stop.

**Gaps**
- No oil tiles.
- Only player 0 is saved.
- Icon and projectile frame names are guesses.
- NPC/pet entities are not moved by the sim.

## v2:aa3ba5b1c020de5897247b0beee689a784a5c94132e78c5390711925659d012b

VALE module finished. tsc clean for my paths; `bun run tools/mapdump.ts` passes: build ~45 ms, 11.9k decos, 154 objects, 32 spawn zones, 36 POIs; flood fill from entry reaches every POI/object/zone; no zone within 14 tiles of a waylamp/lit post. Map PNG read once (tests/out/vale_map.png); elevation checked numerically only.

Exports
- src/world/vale.ts: `buildVale(): AreaBuild`, `valeReport(b)`, `VALE_REGIONS`, `VALE_ENTRY`. Set `globalThis.GLOAMWICK_VALE_DEBUG` to throw on unreachables.
- src/world/mapcolors.ts: `tileColor(id)`, `decoColor(frame)` (0 = don't draw).
- Arrivals: start, from_chapel, from_beacon, village, homestead, kiln, hollow.
- POIs: every vale id in story PLACES at its exact coords, plus `kiln` (60,119), `hollow` (38,114), slag_flats, beach, poacher_camp_2.

Deviations
- Doors only to `chapel` and `beacon` (`{to, label, arrival:'from_vale'}`, no tx/ty). No mine/pit doors; Pit is a flagstone ring + trigger `pit_ring`.
- Bosses: `{def/bossId:'glimmerhart'}` (188,45), `'hollow_maw'` (36,114); barrels `hollow_barrel_1..4`.
- Siege: new object types `barricade_spot` (`barricade:<east|west|south>_<a|b>`) and `marker` (`siege_lane_<lane>`, `marta_kiln_post`); braziers `brazier:kiln_<lane>`.
- Story NPCs emitted as `npc` objects with `story:true` (marta at the inn) — dedupe if story runtime also spawns them. Critters are `critter` objects, not zones.
- Third (west) village gate added; marsh_edge lamp at (119,172), rise_foot (121,102).
- Quarry zones use husk/dimling/snuffer only.
- Multi-tile decos anchor at footprint centre (`DECO_ANCHOR` in valegen/core.ts).

Gaps: no bridge/detail decos; gate/kiln/lamp objects don't set collision; visual polish had one pass.

## v2:3c0d0f92a1285f8ef58ae9678b1fc0e6f9b3451866c8e32aa8c2bb9246926fd4

UI module: `/home/james/CODE/game-bench-f52-v07/static/ui.css` now exists and styles every `gw-*` class in `src/ui`. Typecheck is clean for `src/ui`. Screenshots checked at 1280x720, 390x844, 844x390, 3440x1440, 5120x1440; one fix pass applied. Final portrait banner move and 3440 inset not re-shot.

- **CSS variables:** `--ink`, `--slate-0..4`, `--bone-0..4`, `--flame-0..4`, `--gloam-0..4`, `--blood-0..4`, `--leather-0..3`, `--brass-0..4`, `--amber`, `--f-label`, `--f-body`, `--f-mono`, `--px`, `--hud-l/r/t/b`. JS sets `--ui-scale` and `--hud-inset`.
- **DOM ids:** `#ui`, `#game`, `#boot`.
- **Z-order:** `.gw-ui` creates no stacking context, so the touch layer (z 40) sits between HUD (10) and dialogue/screens (45/50).
- **TS change:** `src/ui/dom.ts` HUD safe zone is now 2:1 (was 2.4:1), so 21:9 gets an inset.
- **Harness:** `bun tests/scratch/ui/page.ts [name]` writes to `tests/out/ui/`.

Known gaps:
- Portraits and atlas icons untested (stub atlas was empty).
- Help, co-op, confirm and 4-player HUD not inspected.
- Portrait phone is a cramped fallback.
