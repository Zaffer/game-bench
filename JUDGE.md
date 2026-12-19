# Blind judge log

## Round 1 — 08:15 snapshot — **64 / 100**
Scores: feel 6.5 · combat 6.5 · AI 6.5 · progression 6 · story 6 · visuals 7.5 · audio 5 (unverified) · co-op 7 · side content 4.5 · platform 6 · stability 7.5.

Top problems (judge's ranking) and status:
1. Touch controls never appear on phone → FIXED 08:24 (coarse-pointer seat + touchstart activates), re-verify.
2. Story too fast and thinly told (one-line barks; Captain dies in 30 s) → TODO: scene system, mandatory 3rd lead, Hale/Reeve confrontation.
3. Combat has no stakes (bot face-tanks bosses on flasks; death costs nothing) → TODO: boss damage up, phases, brass dropped on death.
4. Opening fight is a slog (oar does 4 to a 49-HP crab from the front; every hit stuns; heavy charge interrupted) → TODO: softer tutorial crabs, stun threshold, poise while charging.
5. Tidelines card table cannot be opened → cards agent still working (placeholder in snapshot).
6. E = next tab AND select (unslots skills) → FIXED 08:27.
7. "New voyage" wipes the save with no confirm → TODO.
8. Bosses mechanically thin apart from the Undertow (boss state bug was already fixed 08:02; Captain needs authored patterns) → TODO.
9. Fishing is a text panel with raw markup, no float, spot on dry sand → markup FIXED; TODO bobber + water gating.
10. Loot/economy sparse (coat + hat empty at credits; 643 brass unspent) → TODO smart loot, story gear gifts, shop icons.
11. Overlapping on-screen text (boss messages vs banners) → TODO single slot.
12. No body collision / player overlaps wreck props → TODO hull footprints.
13. Tutorial hints replay on every Continue → TODO persist.
14. Title-screen z-order (focused button over dialogs), clipped settings row → TODO.
15. Endgame is a list, not a pull; Ring menu stays open (Enter re-triggers interact) → TODO clear input edges on menu close; relic rewards added 08:36.
Other bugs: host panel "crew aboard · crew aboard: 2"; clipped skill labels (now icons); stale prompt after epilogue; relay console noise; journal playtime is wall-clock.
Best things to protect: the tide, art direction, co-op plumbing, premise + endings, technical polish/agent API.

### Status after the 09:00–09:40 batch
2 story → DONE: dialogue strip (`Story.say`) with staged scenes at the gate, dawn, name-boards, ledger, log, nursery, Ansel/Hale, choice; all three leads now required; Hale's Reeve duel gates the lamp.
3/8 stakes → DONE: boss HP scales harder with level (later bosses were dying in 10–20 s), boss damage +~10–20 %, Captain's telegraphed charge (wall-stick punish window), 25 % brass left at the death marker. Bot: skill 0.5 → 0–2 deaths, bosses 40–80 s; skill 0 → ~5 deaths, completes.
4 opening → DONE (crabs 55 % HP, stun threshold, poise while charging).  5 cards → DONE (Tidelines live; results go through `cardResult`).
7 confirm → DONE.  9 fishing → DONE (line, float, bite splash, water gating).  10 loot → smart drops to empty slots, +60 % gear pity, coat at dawn, hat from the Reeve.
11 → DONE.  12 → DONE: footprints generated from the SDF models (tools/footprint.ts → src/sim/footprints.ts).  13/14/15 → DONE.

## Round 2 — snapshot ≈18:53 (before axes/tandem/vignettes/deeds/fishing depth) — **72.8 / 100**
Scores: feel 7.5 · combat 7.0 · AI 7.0 · progression 6.5 · story 7.5 · visuals 8.0 · audio 6.0 (unheard) · co-op 7.5 · side 7.0 · platform 8.0 · stability 7.0.
Ranked problems → plan:
1. Bosses die before mechanics matter (bot) → phase gates 66/33 %, more HP, per-player scaling, bigger Captain/Reeve, intro push-in.
2. Climax/ending under-staged (strip over combat; text on black) → blocking scene mode (letterbox, sim frozen, camera on speaker); Reeve attacks only after the last line; ending vignettes (done 19:07).
3. SOFTLOCK: reload at stage `choice` → choice props missing in the Trench; `command('objective')` stalls there → fix.
4. Digits ambiguous in the body font (5/S, 2, 8) → Silk numerals everywhere.
5. First cairn mobbed (6 scuttlers + roller); beacon lighting interrupted by hits → thin the pack, resumable hold.
6. Progression is a shower (12 level-ups, % knacks) → fewer picks, verb-changing knacks.
7. Lose yourself in a scrum (Wearer heads = player hat colour; dark Trench) → player rings, retint Bloom, lift Trench light.
8. Captain/Reeve/Glim mob-sized, stern arena half void → bigger sprites, intro card.
9. Side systems shallow (defence = ballista only; surge 1 trivial at Salt 12; pets) → socket choices, surge scaling (pets/fishing deepened after snapshot).
10. Scuttler packs samey → pack roles.
11. Hints fire with no trigger; WRECKED banner overlaps prompt → contextual hints.
12. Prompt/dialogue collisions (strip over cards; folk "Talk" steals table prompt; stacked co-op prompts).
13. Online join: field not focused; no pad entry (pad done 19:11); add ?join=CODE link.
14. Continue drops at last beacon with a knack modal → restore position, defer knack.
15. Damage-number clutter, "+0" popups → merge per target, drop zeros.
Bugs: C3 zero-length Q tap dropped; C8 folk Talk prompt; C10 scuttlers "chasing" but frozen at cairn edge.
Keep: tide clock + diegetic framing, input response, art/lighting, Tidelines, co-op plumbing + writing economy.

### Status after the 19:17–19:36 batches (all shipped)
1 bosses → DONE: phase gates (Captain/Matron/Glim 66/33 %, duellists 50 %) with roar, knock-back and phase changes; Captain 1.55× tall, the Reeve has his own 1.34× model; intro beats; Reeve HP ×4.4. Bot (skill 0.5): bosses 37–61 s, lowest HP 11–37 %; skill 0–0.2: 1–3 deaths.
2 staging → DONE: `Story.say` scenes hold the world (letterbox, HUD away, camera on speaker, skip with E/attack); Reeve arrives after the last line; intro + per-ending epilogue vignettes.
3 softlock → FIXED (choice props respawn on Trench load; bot travels there; headless reload test passes).
4 digits → FIXED (Silkscreen numerals via unicode-range).
5 first cairn → thinner packs on the path; held interactions resume after a hit.
6 progression → knack every second level (5–6 picks), seven knacks rewritten as verbs (thorns hide, perfect-roll stamina, oil-slick roll, reflecting parry, Riptide pull, Thunderclap burst, Bloodbrine stoke).
7 scrum → verdigris Wearer helmets, player ground rings, merged damage numbers (no zeros), brighter Trench/stern.
9 sides → any defence on any socket, storm surges 1.5× and a third target the crew; (pets/fishing/deeds done earlier).
10 packs → scuttlers tunnel behind the player while mates engage.
11/12/13/14 → contextual hints, banner moved, folk prompt priority, co-op prompt offsets, strip hidden behind cards, online autofocus + invite link + pad letter pad, Continue restores position, knack prompt deferred.
C3 → flask press is buffered.
Open: Old Glim sprite size; stern arena void; farming/cooking depth.

### QA round 2 (scratchpad/qa2, on the ≈18:57 build) → fixed 19:53–20:00
Blocker (choice-stage softlock) already fixed. Then: Reeve duel moved onto the open jetty (+ gate props reveal), knack draft never opens over scenes/banners/bosses or in agent mode, late joiners get knacks auto-picked but one, Ring names consistent, ending-1 boards stay down after reload, portrait overlay pauses, autosave on zone change/level-up/scenes, touch: slider halves, PET button moved, taller rows, tap anywhere to advance staged scenes; epilogue reveals on a press; tutorial crabs keep their distance; bossId cleared; curated signalling relays (no console noise; net_rtc.ts connects).
Left as designed: couch menus pause everyone.

## Round 3 — snapshot ≈19:40 build (report 21:21, scratchpad/judge3/REPORT.md) — **72.2 / 100**
Scores: feel 7.3, combat 6.8, AI 7.5, progression 6.8, story 7.3, visuals 7.6, audio 5.0 (unheard), co-op 7.3, side 7.6, platform 8.0, stability 7.5.
Ranked problems → status:
1. Adventure between town and bosses too thin/short (leads need a mechanic space each) — OPEN
2. Rigid couch camera — FIXED 21:28 (integer zoom-out with crew spread)
3. Bosses lack staying power/presence — OPEN (more attacks per phase)
4. Guests second-class — FIXED 21:28 (coat/hat/brass share + own rack pick at crew tier; chars already persist in host save)
5. Defence too cheap — FIXED 21:28 (block drain 11+1.05×dmg, 12 % regen while guarding, roll locked 0.7 s when spent)
6. No hold-to-attack — FIXED 21:28
7. Traversal empty — OPEN
8. Characters under-presented (portraits, epilogue) — OPEN
9. Walls hide the player indoors — OPEN
10. Chart weak — OPEN
11. Pet bouts a stub — OPEN
12. Enemy/animation variety — OPEN (expensive)
13. HUD numerals clipped / banner under strip — FIXED 21:28
14. Endgame bugs (No way out vs bounty, Ring menu mid-bout; name mismatch already fixed) — FIXED 21:28
15. Checkpointing (wake at nearest lit beacon; penalty written at the fall) — FIXED 21:28
C10 bot stall on the Undertow — FIXED 21:28 (tendril cap, roots wither when the maw sags, bot priorities); seeds 3/7/11 finish in 11–14 min.

## Round 4 — different judge model (opus), snapshot 21:46 build (scratchpad/judge4/REPORT.md) — **65.4 / 100** (first draft 67.2; final lowered platform to 6.5 and stability to 7 for the agent hang below)
Scores: feel 7, combat 7, AI 6, progression 6, story 7, visuals 7, audio 5 (unheard), co-op 5.5, side 7, platform 6.5, stability 7. (Harsher scale than rounds 1–3; not directly comparable.)
Ranked problems → status (22:25):
1. Story consumed too fast (each lead = one dungeon + boss) — PARTLY (flooding escape, swell; no new lead beats yet)
2. Combat beatable by mashing — FIXED: an enemy knocked off its swing once (or getting up from a stagger) steels itself, the next swing cannot be interrupted
3. Boss readability (white-out, stacked numbers, player lost under the Undertow) — FIXED: boss flash 0.06 s at most every 0.24 s, numbers spread, dither window on bosses/arms over a player behind them
4. Co-op leash yanks players — FIXED: distance pull removed; only a player stuck off-screen for 2 s is brought back
5. Late joiner's rack freezes the world — FIXED: not offered to bots or mid-fight, closes itself after 14 s, Tally keeps the offer
6. Phone HUD overlap — FIXED (objective below HUD on touch; BLOCK/USE spread)
7. Loot/levels too fast — PARTLY (gear drops −30 %; knack is already every 2nd level)
8. Onboarding wall of toasts — FIXED (one hint per 15 s, held during combat up to 9 s)
9. Bosses do not demand their gimmick — OPEN (anti-mash helps; Captain lane dmg already heavy)
10. Small world — OPEN (finds added; map size unchanged)
11. Reload mid-boss → far beacon — FIXED (wake at the dungeon mouth; Undertow wipes return to the Trench mouth)
12. Undertow does not read — FIXED (boss bar says how many arms guard the maw / when it is open; clearer first message)
13. Chart label collision — FIXED (marker label below marker)
14. Keyboard cannot hurry the intro — FIXED (any key after 1.2 s)
15. PvP not found — exists (friendly bout at the Ring for couch players) but undiscoverable → TODO label
Bugs: API close for card table FIXED; debug.time names FIXED; stale prompt after debug.tp (agent-pause artefact) left; ferry to unlit beacon returns false (by design).
0. (final report) Documented agent loop hung at the ending: the epilogue (or a level-up modal outside agent mode) held the world while a command was pending, so its timer never ran — FIXED 22:40 (Bot.blockedTick: pending commands tick in real time and dismiss blockers; tools/test/agent_choice.ts, agent_loop.ts).

### QA round 3 (opus, scratchpad/qa3, snapshot 22:08) — 2 major, 8 minor, 4 polish, no blockers, 0 console errors
Major: agent API hangs while a menu is open — FIXED (blockedTick, before the report landed); finds reappear after reload — FIXED (taken list saved per day).
Minor/polish fixed 22:57: scrap forfeits when the owner walks off; no pet level-up heal mid-bout; stamina floor −10 on guard break; interact beats a held strike; rest prompt no longer outranks a person beside it; chart fills the panel, YOU label dropped; deed progress counts; AGENTS.md says 40 % health after the flood.
Not bugs: debug bot companion leads the party out of the flooding hold (it follows the objective); rack offer is skipped for bot devices by design; phantom controller unconfirmed (pads need a button press to join).

## Round 5 — opus, snapshot 22:50 build (scratchpad/judge5/REPORT.md) — **67.5 / 100**
Scores: feel 7, combat 5, AI 6, progression 6, story 8, visuals 8, audio 5 (unheard), co-op 6, side 7, platform 8, stability 8. (Same judge model as round 4: 65.4 → 67.5; story and visuals up, combat down after a proper mash test.)
Note from the judge: this machine has a physical Xbox controller attached that something keeps moving; headless Chrome sees it (explains the "phantom" second player in QA 3 and in my own captures).
Ranked problems → status (23:40):
1. Attack-mashing dominant — FIXED: common enemies now sit two levels under the saltiest sailor (were 1–4 against player 4–11), a third attacker is allowed from level 7, enemies steel after one interruption. tools/test/mash.ts: mash dies 2/4 at L5, 3/4 at L8, 4/4 at L11; roll-on-tell wins 11/12 losing 25–50 %.
2. Enemy level lags — FIXED (same change; bosses keep story levels)
3. Passive enemies / next room idle — PARTLY (third token; Deeps sight ×1.6)
4. Any menu freezes couch co-op — FIXED 23:05 (side panels, world runs; system menus still pause)
5. Agent stall in the Deeps — FIXED (objective walks to remaining enemies, takes the chest, descends twice, climbs out)
6. No wall-sliding — FIXED 23:45: reproduced as concave pockets in hull footprints (14 of 36 fixed-direction walks around the opening wreck went nowhere); a corner assist now slips the player along the one free side (8 of 36 remain, all straight pushes into a flat hull side)
7. Level-up prompts stack/interrupt — FIXED (never with the card table or epilogue up, never with an enemy within 15 units; side panel in co-op)
8. Huge damage numbers — FIXED (crit scale 2 → 1.5)
9. Thin ending payoff — exists since 21:55 (morning-after scene) but agent mode skips scenes; now also an extra epilogue line from the ship event
10. Short story — PARTLY (optional "A Sail" event, town reaction scenes)
11. Phone portrait refused — by design (rotate prompt)
12. Toast clipping — not reproduced in CSS (slide-in animation)
13. Dark caves — FIXED (cave ambient raised)
14. Late joiner a level behind with a basic weapon — FIXED (same level, crew tier, one temper below the host's)
15. Cluttered opening — FIXED (no finds within 17 units of the wreck)
Bugs: debug.give overshoot FIXED; ending title now in state(); reload mid-boss heals (left).

## Round 6 — opus, snapshot 23:26 build (scratchpad/judge6/REPORT.md) — **67.8 / 100**
Scores: feel 7, combat 6, AI 6, progression 6, story 7.5, visuals 7.5, audio 5 (unheard), co-op 6.5, side 6.5, platform 8, stability 8. (Same judge model: 65.4 → 67.5 → 67.8.)
Ranked problems → status (00:10 Dec 19):
1. Mashing still wins in its measurements (first night at Salt 2 by design; pack of 6 at Salt 6 cost 249 HP + 2 flasks either way) — PARTLY: tools/test/mash.ts shows mash losing to roll-on-tell at L5/8/11; elite traits and reward words (PARRY!/RIPOSTE!) added after its snapshot
2. Boss HP "sponges" (Captain 3430 at Salt 4 for its crude bot; earlier judges said bosses die too fast) — LEFT (built-in bot: 30–60 s)
3. Readability (white flash blobs, numbers on the player, level-up banner mid-screen) — FIXED: no flash blob on players, smaller on enemies; level-up is a toast
4. Knack modal pops up mid-travel — FIXED: only after standing still 2 s with no enemy within 15 units
5. "A Sail" never fired for it (debug.time('dusk') jumped past the window) — FIXED: window 0.44–0.60, 'dusk' = 0.5, debug.sail(), state().sail
6. Stern flood not visible at first — FIXED: flatter decks so the cabin is wet within ~5 s, ripples at the start
7. Co-op camera clips players at the edge — FIXED: wider leash margins
8. Sea-cave very dark — FIXED again (ambient 0.37/0.43/0.56)
9. Ring/storm-bell rank 1 trivial at Salt 12 — LEFT (ranks escalate)
10. Post-story objective idles 30 s — FIXED (returns within 2 s when nothing story-bound remains)
11. Deeps state/descent for agents — FIXED (state().deepsFathom/deepsBest; verified 1 → 2 → 3 → out)
12. Tidelines has no agent API — PARTLY: wait/step no longer close menus or the table; key flow documented
13. cook returns false silently — FIXED (returns what is missing)
14. Story thin between beats — see rounds 4–5
15. Epilogue not kept for agents — FIXED (state().epilogue)

### QA round 4 (opus, scratchpad/qa4, snapshot 00:04 Dec 19) — 4 major, 6 minor, 2 polish, no blockers, 0 console errors
Fixed 00:50: side panels close when a cinematic beat starts and now dock at the top so they never cover their owner's health bar; a second player asking for a menu while one is open gets a toast and a sound (one panel at a time is kept) and a pad can join while a side panel is open; the Captain's log cannot be read while she is alive (the flood could start mid-fight); trait labels come back for 4 s whenever the leader is hit; knack tab says "every second level".
Not reproduced: the Petrel share (+60 brass) and Hale's warned-branch scene both fire in a headless repro (scratchpad/sailpay.ts); QA's mash-vs-roll table used four-enemy packs that died in 3–6 s (tools/test/mash.ts covers larger packs).
Verified by QA: side panels, both ship outcomes with wreck/crew/epilogue line, traits, novice opening (0 deaths), knack timing, Deeps loop, cook errors, new state() fields, the documented loop on a fresh game (16 game-minutes, 0 deaths).

## Round 7 — opus, snapshot 00:40 Dec 19 build (scratchpad/judge7/REPORT.md) — **71.5 / 100**
Scores: feel 7, combat 7, AI 6, progression 6, story 8, visuals 8, audio 5 (unheard), co-op 7, side 8, platform 8, stability 8. (Same judge model: 65.4 → 67.5 → 67.8 → 71.5.)
Measured by the judge: rolling on the red flash now loses 5–8 % of health on a led four-pack where mashing loses 47 % (cutlass, axes); full hands of Tidelines played; both A Sail outcomes; all three endings; side panels in co-op; post-story loop cannot hang.
Ranked problems → status (01:35):
1. Mashing still survivable — accepted (reacting pays 6–9×; big packs kill a masher in tools/test/mash.ts)
2. Boss health sponges — FIXED: Captain 2450→2050, Matron 2600→2200, Old Glim 2150→1800, Undertow 1300→1150 (bot: 30–68 s per boss)
3. Damage numbers cover the boss — FIXED: three-digit numbers are never enlarged and float higher
4. Enemy level-matching flattens growth — LEFT (round 5 asked for the opposite; enemies stay two levels under)
5. Story path ignores side systems — LEFT
6. Reload mid-defence returns to the walk-in — by design (the night restarts)
7. Possible stall of chasing enemies — not reproduced
8. Agent coordinates: beacon places now give a standing point beside the beacon; goto returns arrived/distanceLeft; describe() names the ending; card table and fishing have agent APIs (shipped just after this snapshot)
Others: Undertow boss title shortened so it no longer wraps.

## Round 8 — opus, snapshot 01:45 Dec 19 build (scratchpad/judge8/REPORT.md) — **66.5 / 100**
Scores: feel 6.5, combat 6, AI 6, progression 6.5, story 7.5, visuals 7, audio 5 (unheard), co-op 6.5, side 7, platform 7, stability 8. (Same judge model as rounds 4–7: 65.4, 67.5, 67.8, 71.5, 66.5 — about ±3 between runs on similar builds.)
Ranked problems → status (02:50):
1. Defending not reliably better than mashing in its lab — FIXED further: a blow slipped by rolling opens a 1.4 s COUNTER (+60 %, triple stagger power); a parry's RIPOSTE is a crit with +50 %
2. Hullback burst through its phases — not a gated boss (a large roaming enemy); left
3. Reeve duel a sponge (6591 HP) — FIXED: ×4.4 → ×3.2 (bot: 24–35 s)
4. Readability (numbers clump, heavy effects, tiny weapons) — PARTLY (earlier passes)
5. Matron "does not read as a boss" — not reproduced (she is a large serpent; see scratchpad/lash.jpg)
6. Co-op camera "never zooms out" — it already was at its widest step (render scale 2 at 1080p)
7. TANDEM never triggered in its fight — left
8. A player with the bag open keeps taking damage — FIXED: their panel closes the moment they are hit
9. Completion flag/title lost on reload — FIXED (restored from the save; checked in a browser)
10. Duplicate objective line — FIXED (de-duplicated)
11. Text overlaps — left
12. Saves lag milestones — FIXED (every stage change is saved)
13. Endings are text — see the post-ending ship added just after this snapshot
14. Card table Leave reachable mid-hand — left
15. Portrait refused — by design
C7 resting during A Sail left it unresolved — FIXED (sleeping through it means she strikes)
Also since round 7: two side panels at once in couch co-op (tools/test/pad2.ts).

### QA round 5 (opus, scratchpad/qa5, snapshot 02:27 Dec 19) — no blockers, 1 major (balance, self-flagged as possibly its own script), 6 minor, 3 polish
Fixed 02:50: a pause no longer discards a crewmate's open panel (a newcomer's weapon rack); the chart tab keeps a side panel narrow.
Left: mouse can click a crewmate's panel; resting at ebb during A Sail does nothing (rest only skips the flood; sleeping through the night now resolves the event); kelp can hide the Matron's body; long co-op tip.
Its major: a script making light attacks and rolling died to the Matron and the Reeve in ~24 s having dealt 5–12 % — its rolls caught no boss tells; the built-in bot kills both in 32–34 s taking ~60 damage. Not changed.
Verified by QA: two panels each driven by its own device, world running, pause for all, third player joining; SLIPPED → COUNTER!, PARRY!, THE PACK BREAKS!; Matron lash and Reeve phase; completion signals after reload; no repeated objectives; A SHIP PASSES after ending 1; first-attack slow-motion once only; goto/places/fish/cards APIs; both A Sail outcomes; cutlass frames clean.

## Round 9 — opus, snapshot 02:35 Dec 19 build (scratchpad/judge9/REPORT.md) — **70.1 / 100**
Scores: feel 7, combat 7, AI 7, progression 6, story 7, visuals 8, audio 5 (unheard), co-op 7, side 6, platform 8, stability 8. Judge model's rounds: 65.4, 67.5, 67.8, 71.5, 66.5, 70.1.
Measured by the judge: at level 6 a mashing script was downed in ~15 s while rolling and parrying scripts survived; TOGETHER!/TANDEM! fired in a two-player fight; camera zooms to fit both players; two side panels at once; story from a fresh save in 926 game-seconds; completion survives reload.
Ranked problems → status (03:05):
1. Counter rarely triggers for a sideways roll — FIXED: a roll begun while a nearby enemy winds up or strikes at you counts as SLIPPED (ring, chime, brief hitstop) and opens a 1.6 s COUNTER
2. Opening throws a pack at you before teaching — FIXED: one lone crab by the wreck, a pair further on, then the packs (first-flash slow-motion lesson already in)
3. Mashing walls novices — Gentle difficulty (title screen) softens health and damage; left otherwise
4. Chapter short (926 game-seconds for the bot) — left
5. Co-op: an NPC scene near town froze both players — FIXED for the town reaction scenes (said in passing when a crew is aboard); story scenes still hold
6. Late joiner forced into the rack — FIXED: B closes it (they keep the cutlass; Tally still offers)
7. Reeve's telegraphs short — FIXED: his wind-ups 25 % longer, other bosses 8 %
8. Approach to the Matron is a hazard soup — left
9. No findable Deeps entrance for agents — FIXED: state().places.deepsEntrance + AGENTS.md
10. Cooking gives no pointer to ingredients — FIXED: the pot says where each comes from
11. Hero hidden behind props — partly (reveal on big props and walls)
12. Phone buttons crowded — spread again
13. Endings thin — first-dusk ship exists; left
14. Every rack weapon named "Heavy …" — FIXED ("Tally's …")
15. Weapon balance uneven — left
Bugs: #chapter-complete documented as present only while the epilogue shows.

## Round 10 — opus, snapshot 02:56 Dec 19 build (scratchpad/judge10/REPORT.md) — **67.7 / 100**
Scores: feel 7, combat 6, AI 6, progression 6, story 7, visuals 8, audio 5 (unheard), co-op 6, side 7, platform 8, stability 8. Judge model's rounds: 65.4, 67.5, 67.8, 71.5, 66.5, 70.1, 67.7 (mean 68.1).
Ranked problems → status (03:45):
1–2. Mashing vs rolling in its lab; counter rarely earned (it rolled at 3–6 m, outside the 4.2 m rule) — FIXED: rule widened to 6.5 m, the roll returns 14 stamina, COUNTER is now a double-damage critical with triple stagger, a steeled enemy hits 20 % harder. tools/test/mash.ts: masher dies 10/12 vs big packs, roller wins 12/12.
3. Leads short — left
4. Opening rushed by the tide — FIXED a little: 50 s more ebb after the first cairn; lone-crab opening already in
5. Town marker pointed at the cook pot, not the wall of names — FIXED (marker and wording)
6. Reeve duel hidden behind town buildings — left (buildings already reveal a player behind them)
7. UI layers collide — FIXED: hints hidden while a dialogue strip shows; objectives hidden under modal panels
8. Reeve a sponge for human play — FIXED again: ×3.2 → ×2.6
9. Weapon balance (anchor best, gun worst) — left
10. Deeps unreachable via the API — not reproduced at ebb (goto arrives, prompt shows, interact enters); goto now says why it stopped (tide in) and the entrance note says to go at the ebb
11. TOGETHER/TANDEM not seen — window widened to 1.1 s
12. Camera does not zoom out — it was at its widest step
13. Reload at the choice put you outside with the tide turning — FIXED: you come to in the Trench
14. Boot splash over the title — FIXED (fades in 0.22 s, removed at 0.26 s)
15. "Feed the beacon" at the town gate — FIXED (only beacons out on the flats)

## Round 11 — opus, snapshot 03:40 Dec 19 build (scratchpad/judge11/REPORT.md) — **70.7 / 100**
Scores: feel 7, combat 7, AI 7, progression 6, story 8, visuals 8, audio 5 (unheard), co-op 6, side 7, platform 8, stability 8. Judge model's rounds: 65.4, 67.5, 67.8, 71.5, 66.5, 70.1, 67.7, 70.7.
Ranked problems → status (04:10):
1. Harpoon Gun kiting outclasses melee (6.6 s, no damage) — FIXED: base damage 1.1 → 0.95, reload 1.0 → 1.25 s and slow on the move, anything shot from out of reach rushes the shooter (×1.45 speed for 2.2 s). Sim (scratchpad/kite.ts): kiting now takes hits and is no faster than melee against Wearers.
2. Guard is a trap — FIXED: a blocked blow costs 8 + 0.8×damage stamina (was 11 + 1.05×), 20 % chip (was 25 %), stamina returns at 30 % while guarding (was 12 %), parry window 0.15 → 0.21 s
3. Counters almost never fire — ROOT CAUSE FOUND AND FIXED: the counter's cooldown decayed to a tiny negative number and the check `!cooldown` read that as still running, so only the first roll of a session could ever earn SLIPPED/COUNTER. Sim (scratchpad/ctr.ts): rolls on a tell that earn SLIPPED went from 1/24 and 1/29 to 14/20 and 26/26. This explains problems 1–2 of rounds 8–10 as well.
4. Prompts overlap in co-op — FIXED: each player's prompt stacks by its real height
5. Newcomer mashing into shells — left (hint exists; the first-flash lesson exists)
6. Chapter short for the bot — two optional rooms, first-walk finds and the carpenter added this round and the last
7. TANDEM never seen — staggers last 30 % longer with a crew; TOGETHER word every 2.4 s with a sound
8. Second player has more health — left (joiners are given a coat and hat)
9. Interiors dark — ambient raised in the stern and the Trench
10. Loot icons alike — left
11. Cook pot loses the prompt to the card table — FIXED (card table yields)
12. No warning the tide will turn before a long walk — left (tide clock, banner, goto `why`)
13. Phone health numerals small — FIXED (9.5 px floor on touch)
14. Banner over busy art — left
15. Bell room gives no text — bells now say the ship and how many winters gone
Bugs: chart caption reworded; flask is buffered already (not reproduced); debug.sail in town left.

## QA round 6 — opus, snapshot 04:09 Dec 19 build (scratchpad/qa6/REPORT.md) — no blockers, 2 major
- M1 hired hand kept fighting while the skipper lay down — FIXED: a fallen skipper overrides everything (walks over, hauls up; 2.5–5 s in the middle of a five-enemy fight, scratchpad/resc.ts); a level-up no longer heals someone who is down
- M2 the carpenter stood still after turning hostile — FIXED: he marches on the gate like the rest of the wave (scratchpad/omen5.ts); his name now sits above the alert mark
- m1 swapping weapons mid-reload refilled the gun — FIXED (a half-spent gun comes back unloaded)
- m3 hand dropped on Save & quit → Continue — FIXED earlier in the hour (the hired hand is a remembered setting, also on the title screen)
- m5 hand 18 units from the skipper inside the stern — FIXED: it will not chase anything more than 9 units from its skipper
- c2 hand's HUD corner showed keyboard hints — FIXED
- m2 pad joining with Start takes over player one (the "changing hands" rule after 15 idle seconds) — left as designed; hireHand() by script with two humans — left
- Verified working by QA: SLIPPED/COUNTER (17 and 6 in one fight) with its first-time hint, both optional rooms and their deeds, the tide banner naming the nearest fire, the Deeps at the ebb, endgame objectives, the hand through cave, menus, the Trench choice and the ending; no console errors in any run.

## Round 12 — opus, snapshot 04:35 Dec 19 build (scratchpad/judge12/REPORT.md) — **68.0 / 100**
Scores: feel 7, combat 6, AI 6, progression 6, story 7, visuals 7, audio 5 (unheard), co-op 6.5, side 7, platform 8.5, stability 9. This judge model's twelve-hour series: 65.4, 67.5, 67.8, 71.5, 66.5, 70.1, 67.7, 70.7, 68.0 (mean 68.4, spread ±3).
Its lab this time (real mouse aim): Cutlass mash 64 HP lost vs counter 38 vs parry 36; Anchor mash 94 vs counter 66; counters and parries now pay (round 11's fix confirmed from outside). The hired hand "makes solo play trigger TOGETHER!/TANDEM!" and hauled the judge up in 1.7 s.
Ranked problems → status (05:10):
1. Harpoon Gun clears a wildlife pack in 5.8 s whatever you do — PARTLY: base 0.95 → 0.85, a charged heavy spends two bolts, shot-at enemies rush faster (×1.6) and no longer wait for a turn (that last change landed minutes after this snapshot)
2. Chapter and bosses short when a bot plays at 3× — left
3. Damage numbers pile into four-digit totals — FIXED: a running number takes three blows at most
4. Dark interiors, dither silhouettes, black frames in transitions — left (stern and Trench were lightened before this round)
5. Overlapping prompts in co-op — FIXED: prompts stack by actual overlap, wherever the two sailors stand; speech bubbles yield to banners (after this snapshot)
6. Flask hint at full health — left (it is dropped if nobody is under 60 % when its turn comes; a level-up can still heal between)
7. Cairn prompt out of reach at the marker — FIXED: unlit beacons can be lit from 2.2 units (and the hold no longer cancels at that range, a bug the bots caught)
8. Enter falls through the rack into Tally's shop — FIXED: 0.9 s input lockout after the rack
9. Knack picker during a Ring bout — FIXED
10. Second player named like the hired hand — FIXED: a hand on a fresh berth is Ned
11. Surge dead air — left
12. Cooking gives no sources — the pot screen lists them; left
Bugs: duel index 5 clamps to the last opponent (documented range is the five ranks); debug.tp with two players reported at the gate (flood at that spot; debug only); losing a Ring bout with a crewmate alive leaves you down to be hauled up (crew rule; left).

## QA round 7 — opus, snapshot 05:41 Dec 19 build (scratchpad/qa7/REPORT.md), 18 tool calls — all seven checks passed, no errors
Verified from outside: title at 1280×720 and as a two-column grid on a phone; a new voyage with the hired hand (two sailors, the second named Ned); the cairn lights from its marker; Enter twice at the rack does not fall into the shop; Harpoon Gun (four bolts, a heavy spends two, a mid-reload swap restarts the reload); crew bout via `menu('duel', 5)` ends with both standing; co-op prompts stack, weapon classes differ; the bag renders; the documented agent loop finished the story in 37 iterations (151 s). Cosmetic: the hired-hand title label wrapped — FIXED (now "AI crewmate: none/aboard").
