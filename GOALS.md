# WRECKLIGHT — Scored goals

Score each 0–10 against "what an acclaimed indie / AAA studio would ship as a vertical-slice demo".
Target: every line ≥ 8, weighted total ≥ 85/100. When reached, raise the bar (stretch list) — never stop before the deadline.
Self scores are mine; judge scores come from the blind judge sub-agent (dist/ only).

| # | Goal | Weight | How it is measured | Self | Judge (R1 08:15 = 64/100) |
|---|------|--------|--------------------|------|-------|
| 1 | Game feel & controls (latency, buffer, cancels, hitstop, juice) | 14 | input→motion same frame; JS p99 0.9 ms/frame in 4-player surge (wrecklight.perf()); buffer, dodge-cancel, hitstop, shake, rumble, slash arcs | 7.5 | 6.5 (R1) |
| 2 | Combat depth (reaction + thinking, weapons, skills, statuses) | 12 | 4 movesets, 13 skills, 30 knacks, 12 relics; wet/shock, oil spill/fire, lures, flank/flip, stagger, parry, stealth crit | 7.5 | 6.5 (R1) |
| 3 | Enemy AI (non-beeline, roles, senses, ecology) | 8 | tools/test/ai_obs.ts: 15% circling, 12% telegraph, flee, 9 ambushes, 36 faction kills, ≥2 simultaneous attackers only 4.6% | 7.5 | 6.5 (R1) |
| 4 | Progression (worthwhile, no grind) | 9 | L10–11 at story end with 0 farming; 30 knacks drafted 1-of-3; weapon rack; relics; tempering; pity timer | 7.5 | 6 (R1) |
| 5 | Story & world (complete in ~1 h, not fetch quests, choice, diegetic) | 10 | bot completes at 3 skill levels; 3 leads any order; 3 endings with consequences; intro + epilogue; completion announced 4 ways | 7.5 | 6 (R1) |
| 6 | Visuals (pixel art quality, cohesion, lighting, animation) | 12 | 172 baked models, procedural tide/ground shader, banded lighting, lighthouse beam; reviewed in ~30 sheets | 8 | 7.5 (R1) |
| 7 | Audio (SFX layering, music moods, ambience) | 5 | 72 synth SFX + 8 generative moods + ambience, measured not heard (tools/test/audio_check.ts) | 6 (unverified by ear) | 5 (R1) |
| 8 | Co-op: couch + online | 10 | mocked 2-pad drop-in (pad.ts), 3–4 local bots, leash; online over BroadcastChannel + real WebRTC (net_rtc.ts) | 7.5 | 7 (R1) |
| 9 | Calm content & side systems (fishing, cards, pet, farm, defence) | 6 | fishing, cooking, farm (3 crops), pet (3 kinds, levels), wall defences (4 kinds), Ring; cards pending | 6.5 | 4.5 (R1) |
| 10 | Platform (controller, touch, ultrawide, TV, PWA, saves, agent API) | 8 | misc.ts (save/continue, SW, manifest, touch), pad.ts, 844×390 / 3440×1440 / 4K layouts, AGENTS.md + bot API | 8 | 6 (R1) |
| 11 | Stability & performance | 6 | 0 errors in full browser story run; dist 7.7 MB; save 6 kB; clean-clone build byte-identical atlases | 8 | 7.5 (R1) |

## Hard requirements checklist (must all be ✔ at the end)
- [x] dist/index.html entry, relative paths only, exit option → "/"
- [x] dist/ < 20 MB; `bun install && bun run build` reproduces dist/ from clean clone; lockfile committed
- [x] dist/game.json {id,title,tagline}; dist/AGENTS.md; screen1/2/3.jpg 1280×720
- [x] manifest + service worker in dist/, relative scope; installable; fullscreen
- [x] all storage keys/caches/channels prefixed `wrecklight:`; save only in localStorage < 500 kB, read on start
- [x] controller support; mobile touch; ultrawide; TV
- [x] WebRTC online multiplayer
- [x] story completion is announced (screen, title, console, API)
- [x] committed + pushed to `wrecklight` (never pull / force-push)

## Stretch list (after targets met)
- Twin hatchets weapon; second pet evolutions; more uniques; more Deeps modifiers; photo mode; accessibility options (shake/flash sliders, remap, colour-blind status icons); attract-mode autoplay on title.

## Status at 19:17 on 2026-12-18 (session 3) — additions since judge round 1
- Story: dialogue strip with 10 staged scenes, in-engine intro and per-ending epilogue vignettes, all three leads required, the Reeve duel, three optional character threads (bury Odd, the Net-Mender escort, the chapel bell trade-off), Wearer last words, Wearers staring at the beam.
- Combat: fifth weapon class (Boarding Axes), heavy/light stamina rebalance (tools/test/dps.ts), Captain's charge, boss HP scaling by level, brass left at death marker (persists), co-op Tandem bonus, pet whistle tricks.
- World: seeded weather (rain = wet, fog = short sight), shore critters, strolling townsfolk, SDF-derived prop footprints.
- Side content: Tidelines card game (24 cards, 4 opponents), Pip's scrap ring (pet bouts), fishing species/weights/catch log, Deeds board (16 goals).
- Platform/QA: QA round 1 list fixed (touch menus, saves, forge, journal scroll, online panel + controller code pad, rotate prompt, ultrawide HUD); QA round 2 and blind judge round 2 in progress.
Self-scores now: feel 7.5 · combat 8 · AI 7.5 · progression 8 · story 7.5 · visuals 8 · audio 6 (unheard) · co-op 8 · side 8 · platform 8 · stability 8.

## Status at 22:10 on 2026-12-18 (session 4) — after blind judge round 3 (72.2)
- Judge trend: 64 → 72.8 → 72.2 (round 3 was scored almost entirely on the 19:40 build). Round 4 (different model, fresh snapshot) in progress.
- Answered from round 3: hold-to-strike; guard/roll stamina economy; couch camera zoom-out; guest kit + rack pick; Undertow stall; exit/Ring bugs; nearest-beacon waking; death toll written at the fall; HUD numerals; chart; wall reveal; portraits; Wearer silhouettes; pet scrap depth; morning-after scene; install entry.
- New systems: water inside interiors (flooding hold escape, sea-cave swell, Trench fills), finds on the flats (dig spots, letters, nameboards, nets; 3 deeds → 19), Captain's burning deck.
- Still open (by judged impact): overall length of the chapter; boss fight length for skilled play; audio cannot be judged blind; enemy animation frame counts.

## Status at 23:40 on 2026-12-18 (session 4, 7 h 10 min worked)
- Blind judges so far: 64 → 72.8 → 72.2 (first judge model) and 65.4 → 67.5 (second, harsher judge model; round 6 running). Every ranked problem from rounds 3–5 has a status line in JUDGE.md.
- Since round 5: enemies keep pace with the crew (mash test in tools/test/mash.ts), couch menus are side panels that do not hold the tide, the optional dusk event "A Sail" with two outcomes and town consequences, Deeps objective for agents, agent commands can no longer hang on any screen.
- Hard requirements re-verified tonight: clean-clone `bun install && bun run build` reproduces dist byte-for-byte (22:05), dist 9.5 MB, agent loop completes with all completion signals, 0 console errors in three QA/judge passes.

## Status at 04:15 on 2026-12-19 (session 4, 9 h 35 min worked)
- Blind judges on the second, harsher judge model: 65.4 → 67.5 → 67.8 → 71.5 → 66.5 → 70.1 → 67.7 → 70.7 (round 11). Story and visuals now score 8; the weakest categories are progression and co-op at 6.
- The largest single finding of the night came from round 11's lab: the roll counter (SLIPPED → COUNTER!) only ever fired once per session because its cooldown decayed below zero and was read as still running. With that fixed, rolling on a tell earns the counter every time, and every weapon now wins clearly by reading tells and loses most of its health by mashing (tools/test/mash.ts `judge`).
- New since the last status: per-player side panels, the optional dusk event "A Sail" and its after-effects, elite pack leaders with traits, level-scaled enemies, water indoors, finds on the flats, two rooms off the story path (the purser's cuddy and its manifest; the bell room under the Candle), a first walk with things to find and a drowned shipmate who walks to the town's light, a hired hand (AI crewmate) for skippers sailing alone, the town bell's tide warning that names the nearest lit fire, endgame objectives with progress.
- Still open by judged impact: the chapter is short when a bot runs it (12–14 game-minutes); loot is told apart mostly by numbers; audio has never been heard by a judge; online play is covered only by the automated WebRTC tests.

## Status at 05:31 on 2026-12-19 (session 4, 10 h 53 min worked; closing checks passed, iteration continues to the 12-hour mark)
- Blind judge series on the harsher judge model ended at 68.0 (round 12; nine rounds between 65.4 and 71.5, mean 68.4). What moved in the judges' own measurements over the night: counters and parries now cut damage taken by about 40 % against mashing with every melee weapon; story 7–8; visuals 7–8; platform 8–8.5; stability 8–9; zero console errors in every judge and QA session.
- Every hard requirement of the brief was re-verified in the last hour: dist 9.55 MB, clean-clone build identical, relative paths and scope, prefixed keys and caches, save 6.5 kB in localStorage, exit option, game.json with a story tagline, three 1280×720 screenshots, AGENTS.md with four completion signals, controller + touch + ultrawide layouts, real WebRTC connection, service worker with offline start.
- Left on the table, by judged impact: a longer chapter (a bot finishes in 12–14 game-minutes; each lead is one place and one boss, plus one optional room in two of them); richer loot identity; darker interiors still read as murky to some judges; the Harpoon Gun remains the safest weapon against wildlife; audio and online play have never been judged by a listener or a second machine.

## Final status at 06:38 on 2026-12-19 — 12 h 00 min worked
- Last blind judge 68.0 (round 12 of this judge model: 65.4–71.5 across nine rounds); last QA pass (round 7) found no bugs. Final regression, clean-clone build and remote head all verified on build ca28e7a6a7.
- Added in the final hour after the closing checks: weapon variety for joiners and the hired hand, dyed coats and hats in the bag, lighter nights, crew bout by script, a guard against taking a hired hand into someone else's crossing.
- The open list above (chapter length, loot identity, dark interiors, gun against wildlife, unheard audio, online play on a second machine) is what a thirteenth hour would go to.
