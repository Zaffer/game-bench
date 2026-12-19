# WORKLOG (newest at bottom). Times EST. Start 2026-12-17 23:26, deadline 2026-12-18 11:26.

- 23:26 Start. Tooling: bun 1.4.3, python 3.14, chrome + playwright chromium cache, blender, aseprite, ffmpeg. No node.
- 23:30 Branch `wrecklight` claimed + pushed. Research sub-agents launched (design + tech).
- 23:38 PLAN.md, GOALS.md written.
- 23:40 Research digests saved to RESEARCH.md. Next: bake pipeline (tools/bake), renderer.
- 00:15 Creature art agent done (8 models). 00:25 bosses/pets, town props (70), wild props (61) done. Audio agent still running (src/audio/).
- 00:45 Sim written: src/sim/{world,player,enemies,bosses,objs,skills,story,interiors,items,actions,save,map,props}.ts. Headless smoke test OK (tools/test/smoke.ts).
- 00:55 Renderer + view + input + UI + main written. First frame renders (tools/test/shot.ts with GPU=gl real GPU headless). Stubs remaining: src/net/net.ts, src/ui/cards.ts, src/bot.ts.
  Build: `bun run tools/build.ts [--dev]`. Screenshot: `bun tools/test/shot.ts out.png --wait ms --js "code" --js2 "code"`.
- 00:47 Bot + agent API; story completes headless end-to-end (bun tools/test/bot.ts [min] --skill 0..1). Browser tour harness tools/test/tour.ts.
- 00:52 **PAUSED** — hit the 5-hour usage limit (last file write 00:52). Cards agent (Tidelines, src/ui/cards.ts) was cut off mid-task.

## TIME ACCOUNTING (working time, not elapsed)
- Session 1: 23:26 → 00:52 = 1 h 26 min worked.
- Pause: 00:52 → 07:59 (usage limit; not counted).
- Session 2: 07:59 → 09:28 = 1 h 29 min worked (stopped by the 5-hour usage limit at ~09:28; last file write 09:27:31).
- Pause: 09:28 → 18:50 on 2026-12-18 (usage limit; not counted).
- Session 3: 18:50 → 20:34 on 2026-12-18 = 1 h 44 min worked (stopped by the usage limit at ~20:34).
- Pause: 20:34 → 21:08 (usage limit; not counted).
- LIMIT PROTOCOL (user instruction 21:15): between work batches run `tools/usage.sh` (5-hour session %, week %, Fable week %, reset times). Near a limit: write the state hand-off here, then arm a one-shot CronCreate ~3 min after the reset. Timers armed as safety nets: 02:13 Dec 19 (5-hour reset 02:10) and 06:06 Dec 23 (Fable weekly reset). Sub-agents run on opus/sonnet to spare the Fable budget. On any wake-up: record the pause here and recompute the deadline.
- Session 4: resumed 21:08 on 2026-12-18. Worked so far 4 h 39 min; remaining budget 7 h 21 min → **work until 04:29 on 2026-12-19** (adjust again if another pause happens).

- 07:59 RESUMED. State at resume: balance pass in progress (attack cadence too fast: cutlass 4.5 hits/s; bosses die in <30 s to the bot; bot@skill 0.5 finishes story in ~9 min → target 15–18 min bot time ≈ 55 min human). Cave stall: Old Glim hidden + bot can't find it. Uncommitted: shader foam/shingle fix, enemy glow, HP rebalance, stern dungeon expansion, bloom-heart nests, icons.ts.
- 08:02 Balance + boss-state bug fixed (bosses' data init was clobbered → mechanics inert). Bot matrix: story completes at skill 1/0.5/0.25 in ~10 min bot time, 0–1 deaths.
- 08:06 Online co-op done: src/net/net.ts (host-authoritative snapshots 20 Hz, input streaming, client movement prediction, char sync, RPC actions via g.act). Verified over BroadcastChannel (tools/test/net2.ts, net3.ts) AND real WebRTC via trystero/nostr (tools/test/net_rtc.ts → "WEBRTC CONNECTED").
- 08:10 PWA icons baked (tools/icons.ts), AGENTS.md (static/), Ring duellist + PvP bouts, item icons.
- 08:15 Blind judge #1 launched on snapshot /tmp/.../scratchpad/judge1 (results pending). Cards agent resumed (src/ui/cards.ts pending).
- 08:20–08:30 Endgame verified headless (tools/test/endgame.ts: bounty, Deeps 3 fathoms w/ modifiers, storm surge, duel). Couch co-op verified with test bots (wrecklight.debug.addBot()). Save/continue, SW, manifest, fishing, farm, touch verified (tools/test/misc.ts). Intro cards, hints, oil spills, flinch frames, slow-mo on boss kill, DAY_LEN 840 + interiors at 35% time.
  Test tools: bot.ts (headless story), endgame.ts, tour.ts (browser autoplay sheet), shot.ts, burst.ts, keys.ts, misc.ts, net2/net3/net_rtc.ts, promo.ts.
  TODO next: judge feedback triage; cards integration; promo screens (static/screen1-3.jpg); chart polish; perf numbers; clean-clone build check; final GOALS scores.
- 08:42 All hard requirements ticked in GOALS.md (dist 7.7 MB incl. screen1-3.jpg from tools/test/promo.ts → static/). Self-scores filled; judge #1 still running. Beam, chart, skill icons, difficulty, controls page, relic sources, leash fix done. `tools/ship.sh "msg"` = prod build + commit + push.
- 08:47–09:00 (session 2) Judge-1 triage batch shipped (2 pushes): dialogue strip + 8 staged scenes (`Story.say`), three leads mandatory, the Reeve duel gates the lamp, Captain's charge, boss HP/damage rebalance by level (bot: 0–2 deaths at skill 0.5, ~5 at skill 0), 25 % brass left at death marker, Tidelines card game integrated (cards agent finished; `cardResult` act), smart loot, SDF-derived prop footprints (tools/footprint.ts), fishing line + float. QA agent (report-only, scratchpad/qa1) and blind judge #2 (scratchpad/judge2) launched 09:00.

- 09:00–09:28 (session 2) Shipped: title backdrop = lighthouse + beam; side threads (bury Odd; walk the Net-Mender home); weather (seeded rain/fog, synced); shore critters; shop row icons; pet whistle tricks. In progress when the limit hit (uncommitted): pet scrap ring at Pip's (tools/test/spar.ts), QA-report fix batch (scratchpad/p/qa1.py applied to ui.ts; remaining: touch menuopen CSS, death-marker persistence via char.lost, hold prompts, net join fixes, rotate overlay, ultrawide HUD inset, phone UI scale). QA report = scratchpad/qa1 (21 issues + polish list). Judge #2 (scratchpad/judge2) was cut off by the limit → resumed at 18:50.
- 18:50 RESUMED (session 3).
- 18:50–19:10 (session 3) Shipped: QA-1 fix batch (touch menus usable, death marker persists via char.lost, forge selection, journal key-scroll, stable panels, online panel fixes + pause→crossing, rotate prompt, hold prompts, ultrawide HUD inset, phone UI scale); Pip's scrap ring (tools/test/spar.ts); in-engine intro + epilogue vignettes (view.introScene); co-op Tandem; Boarding Axes (5th weapon; tools/test/dps.ts; heavy/light stamina rebalance); fishing species/catch log; Wearer last words; Wearers stare at the lighthouse beam (World.beamAngle). Judge #2 resumed on a refreshed snapshot; QA #2 (scratchpad/qa2) running.
- 19:17 Judge #2 = 72.8/100 (JUDGE.md). 19:17–19:42 shipped five judge-2 batches: choice-stage softlock fix; Silk numerals; Continue restores position; blocking scene mode (World.cine, Story.say/beat, letterbox UI, camera focus) + boss intro beats; boss phase gates (EnemyDef.gates/onGate); bigger Captain, new `reeve` model, giant Old Glim (bake `zoom`); calmer first cairn + resumable holds; verdigris helmets, player rings, merged damage numbers; contextual hints, buffered flask, prompt priority, online autofocus/invite link/letter pad; knack every 2nd level + 7 verb knacks; any defence on any socket; storm surges target the crew; tunnelling scuttlers; fishing reel-in phase; ending consequences in town; agent API: scenes auto-skip under command(), state().lastScene. Judge #3 (scratchpad/judge3) launched 19:40 on that build; QA #2 still running.
- 19:50–20:15 QA #2 fixes shipped (Reeve duel staged in the open, knack draft never interrupts, endings persist, portrait pause, milestone autosaves, touch fixes, curated relays, online scene sync + tools/test/net5.ts), gull brass theft, more meals, rain grows crops, promo screenshots refreshed, interiors get dark water instead of void, agent state (lastScene/deeds/weather). Soak: 70 s of 7× endgame autoplay → heap stable ~83 MB, ents/DOM steady, JS p99 1 ms. Waiting on judge #3.

- 20:15–20:34 Shipped: phone multi-crew HUD, drop-in hint / drop-out / hand-over of devices, snappier light chains, boss checkpoints (flags bossck_*), bot steps off tendrils. Judge #3 cut off by the usage limit at ~20:34.
- 21:08 RESUMED (session 4). Judge #3 resumed on a refreshed snapshot.
- 21:10 Judge #3 killed by the weekly Fable limit; user reset usage at ~21:15 (no meaningful pause; session 4 continues). Limit protocol set up (tools/usage.sh, wake-up timers).
