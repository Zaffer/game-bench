# STATE (read first after any context reset)
- Build window started 2026-12-22 00:02 local (epoch 1797915730). 12 h of *working* time. Log waits for usage resets here and extend.
- Check usage: `claude -p "/usage"`. Clock: `echo $(( ($(date +%s)-1797915730)/60 )) min`.
- Branch `coalbearers`, push normally. NEVER pull, force-push, fetch, list branches, or look in sibling ~/CODE/game-bench-* folders.
- MEMO.md / GENRE.md are the user's own uncommitted files: leave them alone.
- Plan: docs/PLAN.md. Goals: docs/GOALS.json.

## Waits
(none)

## Log
- min 131 Mere-mother fight fixed and rebalanced; hole edges teeter; judge round 1 addressed.
- min 139 regional ground/air/landmarks, hero figures, portrait layouts.
- min 145 pets (Dumpling, Splinter).
- min 154 the crossing (`seek`/`kin` in boss.ts, `flags.trust`, hum = strike while carrying), ferry (`src/sim/ferry.ts`, "Wave to her"), siege posts really work (`s:` ids), Long Night harder, dialogue holds the world still, spring scenes, Pip's keepsake memories, no-repeat banter.
- min 159 swing arcs follow the weapon tip, animation leads the hit (`leadOf`), wider body separation, automatic detail easing (`easeOff`), `tools/perf.ts`, `tools/cross.ts`.
- Judges: agent playthrough (v1) done and addressed. Pending: solo feel (port 7730), couch co-op (port 7731), both on the min-139 build.
- min ~175 players show through what hides them (veil), Dagny duel has a ring of onlookers who keep out of it (`ringside`), cold braves a lit post after 5.5 s, fire gnawing capped by crowd.
- min ~178 ice fishing (`src/sim/fish.ts`, `tools/fish.ts`, `tools/netfish.ts`): three stools, any melted hole works too, ten fish, two boots, pair conversations, Bettany's stew, Pip's list.
- min ~188 judge round 2 answered in part, see docs/JUDGES.md: join/resume fixed (`ui.sit`), arm-wrestle (`src/ui/arms.ts`, `story.wrestle`), egg and coal can be thrown to a friend (`tossEgg`, `catcher`), pair tempers, per-side book, winters on the hero page, boss bar on top, great hearth goes dark (`everember` model). `tools/couch.ts` drives two pads through all of it.

### min ~225
- Shipped: Old Hunger as a stalking boss with a spare/finish scene (pack stands in front of him, then they limp off), buried Hearthless, wind-up outlines, villagers that react (egg taken, spring, kill ending), Sootcoat allies in the Long Night, economy pass, bout ring cleared of strangers, barks kept off toasts and bars.
- Judge round 3 launched on this build (copy in scratchpad `jdist`): solo 7740, couch 7741, touch 7742.

### min ~245
- The bath (`src/sim/soak.ts`). Phone overhaul (`src/ui/touch.ts`): use/stoke share one button that lights up, hints pulse the real button, tap anywhere to advance talk, X on every page, hero select with Back/Set out, arrows with their own targets, left-handed, button size, 30 fps cap. Sootcoats drop a target that has become a friend.
- The Relief of the North Watch (`src/sim/relief.ts`, `tools/relief.ts`): five posts, a roster, names matched to looks; wrong name wakes one; relieved ones sit at the table, give the Watch greatcoat and turn out in Long Nights from wave 2. Barks no longer overlap each other.

- Things to put up round Hob (`src/sim/works.ts`, flags k0..k7, kh0..kh7): stakes, slag trough, old stove on eight places. `WORKS=12331213 bun tools/night.ts 1 0.7 1`: a bot that loses at grade 1 without them wins with any of the three.
- Things that happen on the road (`src/sim/strays.ts`, `tools/strays.ts [1..6]`): dog's scent, Wen Harrow's chimney (then lamps along every road), Duchess the ox (walks to Nessa's lodge and stays), a pair of Hearthless, a coal cart under attack, the procession in the storm. One about every 90 s of walking; state in flags st_k/st_x/st_z/st_s, seen in sy1..sy6. Fixed: random wardens crashed the renderer (look >= 100 meant a named one; now 1000+).

### min ~315
- The crossing is a song (`VERSE`, `Tune` in boss.ts; `tools/cross.ts`), endings are staged over the vale (`src/sim/staging.ts`), real summer after the ending, short first night (`Siege.of`), boss checkpoints (`ck_*`), arm wrestling on a beat, travel asks a friend first, a leaver's pad can come back in.
- Talk between heroes is `src/sim/company.ts` (in order, once each, reactions to what happened). Bigger mixed packs (`tools/fights.ts`).
- Rewards: nine tempers that change what a button does (`verb`), one always on offer, nothing repeats until all are seen (`pl.seen`); rank belongs to the smith (`rank(pl)`); Una and Dagny restock per testimony (`shelf`), Una rakes a temper back out for 6 scrip; Pip's marble. `bun tools/tempers.ts` checks each one does what it says.
- "People who came back in" (`src/sim/account.ts`, `ui.list`): Pip's list of the evening on leaving, after the ending, and on asking. Counted from events in `App.onEvents`.

### min ~345
- Winters that come back (`src/sim/winter.ts`, `tools/winter.ts`, `tools/late.json`): ask Marrow, choose a year, four fires, the last night, the Pallbearer, a keepsake temper.
- Phone round 4 (6.5) answered: corner menu, buttons appear as they are taught, `pl.both` (tap takes, hold heals, also on a pad), edge marks for unseen attackers (`ui.threats`), chip for a waiting temper, aim arc with cancel, stronger danger shapes.
- Waiting on three judges of round 4 (7750 solo, 7751 couch, 7753 after the ending).

### min ~390
- Round 4 couch (7.5) and solo (8.3) lists answered. New: `src/sim/gifts.ts` (bench = seats 4,5 of soak.ts, act `perch`; swing, bunting, oven), reunion scene, Mags' lid lesson (`startDuel("lesson")`), duet, song kept in `flags.song`, `S.put(..., tilt)`, arrow uses `findPath` (`tools/arrow.ts`), `tools/cart.ts`.
- Next: "The last round" (Corrie Sedge, `src/sim/round.ts`), the after-the-ending judge's list, then another blind round.

### min ~430
- The ones who remember (`src/sim/named.ts`, `tools/named.ts`): seven named dead with a trick, a nameplate and an epitaph each. Looks 5000+index.
- Endgame overhaul: `src/sim/board.ts` (sixteen jobs, flags `gift_*`, `tools/board.ts`), numbered Long Nights with twists and chiefs (`night.ts`, `tools/night.ts`), bout ladder (`ring.ts`), the Hollow lends its tempers and has a rope (`hollow.ts`, `tools/hollow.ts`).
- The midsummer dance (`src/sim/dance.ts`, `src/ui/dance.ts`, `src/band.ts`, `tools/dance.ts`, `tools/band.ts out.wav`): capstone of the board. `Ball.on` holds it; `dancing()` places everybody; the band is synthesised from `band` events sent 0.24 s early.

- min 455: round 5 answered in part. Touch pad rebuilt (heal and Use apart, one button at a time with names, thin over foes, camera leads away from thumbs). Conversations: a mark each, solo talks, secret vote. Shops: shelf stays still, "yours", one purse, two taps on glass. Second chair at NPC cards (`src/sim/second.ts`: point at a card, hold to lean over, get caught). Leash 36 m, partner arrow, downed banner, light-the-near-hearth-first lead, egg set down by all hands, portraits on the notes, own sleeves under every coat. New test `tools/pair.ts`.
- ~495: raid arrows clear of bars; 150 % panels; keepsake PNG of Pip's list; title dare note; defences on the map, told by the bell, one-line building, mend everything, bracing (kb flags), kill counts (kt flags); cards say why, deck screen shows kinds/rivals; Pip and Una know you after the ending; anglers budge up; lane markers sit further out.
- ~523: round 6 answered (docs/JUDGES.md). New: `story.unveil(x,z,f,r)`, `view.look`, `view.side`, `pl.choosing`, Wren (`chalk` in hollow.ts), `AGAIN` card lines, `duel.b === -1` means both players are in the same corner.

- ~585: round 7 answered (docs/JUDGES.md). New: `story.aloud(s)` (centre caption, event `aloud`), `story.waiting(p,u)`, `OWN` hints per seat (`seen["1.strike"]`), `heat.bank` (shore cells take their neighbour's ice), `warp()` in shaders, clearings in map.ts after the spawns, flag `more_first`, lead `thaw`, thing `coatdown` at `flags.joss_x/z`. Round 8 out: phone, late game, art.
- ~638: round 8 answered. New: `src/sim/town.ts` (neighbours, role `town`), `story.beat(t,f)`, choice `bye`, worst winter (`WINTERS` in ui.ts, `press()` in ai.ts, `g.worst`), `night.lostCard`, `ck_mohp` (the Mere-mother's wounds), `hollow.from` (rope lends), floor materials `MADE`/`DRESS`/`PIT` (words underground), `PITS` (air) in view.ts, rock blocks in shaders.ts, arm wrestling forgives the last loser (`flags.sore`). Keeper `ganger` is spawned as Cold, or the peace with Dagny makes him untouchable.

- ~657: the couple's list answered (docs/JUDGES.md, round 9). `g.ev("lookat",x,z)` holds the camera until the dialogue closes; the perk page opens by itself only when all stand still and no panel is open (`stillT`).

- ~702: rounds 10 and 11 answered. `Choice.dim` shows what you cannot afford yet; `place` events with `q:1` show at once; `updateFades(pts, dt, more, thin)` thins whole roofs on siege nights; `saved()` in main.ts checks the shape of a save.

- ~713, final: 24 full stories (1 to 4 players, both endings) all end; shipped build checked offline, through `window.coalbearers`, and for leaving to `/`; clean clone rebuilds identically (14.05 MB). Open, small: crowds in the thick forest at the North Watch; the right arrow stays lit at the last winter in settings; both can stand on the rim of the pond.

- After the window, a free fix the user asked for (2026-12-23): Settings, "Pixel look" on/off (`set.smooth`, `Renderer.look`, `S.HD`). Off draws the same 3D scene at screen resolution (2x if there is room, less at lower Detail) with no camera snapping, no screen-space dither, no colour steps, soft shadows and an edge-smoothing pass. `lw`/`lh`/`scale` still count art pixels in both looks. `uHD` is 0 in the pixel look, which renders byte for byte as before: `bun tools/shimmer.ts [old .devdist]` checks that and measures how much the picture boils in a pan (about 5 % of pixels per step in the pixel look, 0.02 % in the smooth one).
