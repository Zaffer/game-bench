# Brinewake · The Last Crossing

**Play promise**  A friend can take a second cloak mid-swing. Together you read the surf, turn an enemy charge into a counter and save the last ferry before morning. A first-time player can hold one button to fight and follow the lit trails. An expert can aim through packs, punish windups and experiment with builds. A quiet evening can be spent on a pier, in the forge or charting hidden coves. Original adventure, one continuous landscape.

## Direction and chapter beats
* The sea has swallowed the causeway. The lighthouse keeper's sibling is piloting the last evacuation boat. Start at home in Gullhaven. A red scarf, brass lanterns, plank piers and smoke in the salt wind give each safe return a sense of place.
* Shore bells on opposite sides of the bay carry the ferry signal. Let players take either route first. A stand at the west bell and a sequence of resounding crystals in the east ask different things of the player. Each signal also pulls the water back. Show the change in the world, change the chart and provide a new move modifier. Short lines and physical evidence tell what happened.
* Descend the revealed road. The enormous anchor that once held the ferry is caught in a drowned diver's grip. Learn the diver's patterns and break the curse. Give the voyage a visible ending, explicitly announce completion and save it before offering free play. Let the player seek harder fights, lost caches and fishing records.
* Optional detours grant permanent power without repeating kills. Aim for 15–40 minutes including exploration, less for focused runs. Avoid timers forcing frantic play across a long session. Scope optional features only after core feel and endgame are tested.
* Paint an old nautical adventure in ink blue, copper and lantern gold. Clear silhouettes, warm refuge against cold surf, hand-authored focal points. Layer readable type and iconography over real pixel art. Fit tall and wide screens. Sound should tell the player what connected even with eyes on a friend's character.

## Implementation milestones
1. Claim branch, plan, establish illustration and sprite language, controls and transport contracts. Ship direct modules in dist, no bundle or install. Keep testing tools outside.
2. Walking slice in Chrome. Cached terrain at an isometric 2 to 1 projection, water animation, occlusion, collisions, fallback for stranded players. Eight directions plus analog and independent aim, immediate start and stop, fixed steps. Inspect screenshots and profile.
3. Complete the encounter loop with readable preparation and recovery, flanking, retreat, ranged prediction, guarding, invulnerable dash and short buffering, recoil, sound, optional shake. Revive, solo recovery, shared rewards. Check novice hold-to-fight, expert timing and kiting.
4. Wire the chapter, interactions, incentives, party progression and post-story. Test every route in simulation and through actual browser input. Persist compact data locally and recover from bad saves. No required server.
5. Test couch drop-in, mixed devices, online WebRTC host authority and guest feedback. Test menus by controller, touch and mouse, visibility loss and fullscreen. Add relative PWA assets, cache isolation, instructions and screenshots. Verify from a nested URL offline and repeat on a clean save.
6. Repeat blind critique, measured changes, regression checks and releases. Start 2026-12-16 19:26 UTC, requested finish 2026-12-17 07:26 UTC. Check each iteration into the log. Never fetch other refs. Update service worker with every release.

## Scorecard and blind review protocol
Give a fresh reviewer the served game URL, controls available in the browser and rubric only. No source, intended solutions, progress log, previous scores or leading examples. Judge the shipped experience against acclaimed indie/AAA standards. Require observable failures, repros, score per category and a prioritized recommendation. Record untested areas. Independent AI reviews supplement, never stand in for human play.
* 20 combat and physical response
* 18 art, motion and sound
* 15 co-op and input accessibility
* 13 exploration and readable world
* 12 encounter design and AI
* 10 authored story and payoff
* 7 progression and return value
* 5 reliability, persistence and performance

Target 90/100, no release blockers. Check frame times at 720p, controls by next rendered frame, no console errors, no unwinnable saves, no repeated mandatory resource farming. Loop through play, record friction, pick highest-impact issue, revise, test and rescore. Above target, stress new combinations and improve weakest area.

## Research decisions
* [Game feel](https://gamedesignskills.com/game-design/game-feel/) led to testing acceleration, reach and hit response before adding camera effects.
* [GDC on environmental narrative](https://www.gdcvault.com/play/1012712/Environmental-Narrative-Your-World-is) and [environmental reaction](https://www.gdcvault.com/play/1012647) informed the vanishing water, ferry and scattered maritime objects.
* [Fixed step](https://gafferongames.com/post/fix_your_timestep/) and [canvas performance](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) inform bounded simulation steps, integer rendering and pre-rendered scenery.
* [Gamepads](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API) and [installation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) guide frame polling and the scoped PWA.
* [OpenAI on coding workflows](https://cdn.openai.com/pdf/6a2631dc-783e-479b-b1a4-af0cfbd38630/how-openai-uses-codex.pdf) informed separate work areas, executable checks, concrete outcomes and small feedback loops.

## Iteration log

**19:43 UTC · First playable**  Tested title and village in Chrome. A 4.6 MB static game runs from dist with no build tooling. Panel and animation checks at 390×844, 360×640, 844×390, 1024×768, 1280×720 and 2560×1080.

**19:51 UTC · Controls and balance**  The first reviewer could beat Edda stationary by holding two buttons. A 24-case simulation matrix reproduced the failure. Reworked the timing of counters, enemy strength with nearby party size, dive and area attacks, perfect dodges and enemy starting positions. The same baseline solo bot with no forge gear now loses by holding both buttons and wins with timed counters. Four full-route simulation runs passed. Holding upper diagonals now follows the roads. The updated chart separates labels, couch players spawn apart and get individual prompts. WebRTC test with four local Chrome windows checked matching guest coordinates and no guest save writes. Network conditions beyond localhost, physical controls, hardware audio latency and human judgment still require separate verification.

**First blind review of 7302114 · 63/100.** Combat 11/20, art 14/18, co-op 11/15, exploration 10/13, encounters 5/12, story 4/10, progression 4/7 and reliability 4/5. Reviewer finished the story plus two echoes, starting in two-keyboard mode and continuing solo after a reload. Main problems were stationary attack farming, the missing introduction on crew join, co-op prompts, overlapping labels and occlusion. No audio or physical hardware check.

**19:59 UTC · Story and encounters**  Integrated illustrated crossing, chain and reunion, a log accessible through Pause and a non-blocking prologue for local and online crews. Staged west trial now uses pack, separate fires and siren phases. Added diving heron, moving siren and musical crystal hints. Two emulated gamepads including disconnect and three multi-touch display profiles passed. Normal Chrome temporary profile reported no installability errors. Offline continuation and fullscreen toggling passed in isolated context. Rerun the tests in tests/ with dist served on 127.0.0.1:8761 and Playwright plus Google Chrome available. Simulation checks use Bun directly, with no packages.

**20:08 UTC · Browser pilot and networking**  Through normal keyboard events, the browser pilot fished, upgraded, won the main story at 94 s of active play and won a second echo at 114 s. It used route knowledge and skipped optional islands. This run identifies a short critical path, not a typical playtime. During a longer detour, a strict keyboard diagonal stuck in the bank at (171,204). Rounded the road joins, added angled boundary sliding, moved the shipwreck. Four 15-second performance samples reached 60 fps in headless Chrome, median 0.2 to 0.4 ms of JS draw work and peak 13.1 ms. Hardware performance is unknown.

Guest movement now uses [client prediction and replay](https://www.gabrielgambetta.com/client-side-prediction-server-reconciliation.html), remote rendering uses [interpolation](https://www.gabrielgambetta.com/entity-interpolation.html). In tests/net.js a seeded loss and jitter matrix delivered 19 dashes and converged at rest for each profile, including the 150 ms one-way 30% loss case. Four-tab Chrome test passed again. Add independent reasons to explore each island, following [GDC exploration guidance](https://media.gdcvault.com/gdc2017/Presentations/Hendersen_Deborah_HowDesignCan.pdf).

**20:12 UTC · A companion who learns through play**  Pip tracks herbs, learns battle follow-ups from watching a finisher, and learns to carry a flask after a shared catch. Unit tests verified all three skills, rest and reload. Three browser layouts verified the fishing-to-rescue path, including desktop couch mode. Compact landscape panels use two-column navigation. Corrected a controls panel style collision and aligned guest menu-opening events with host snapshots.

**20:20 UTC · Coastal details**  Four distinct fish, an illustrated record book, the visible cast, bite and splash, a longest-catch incentive and a crew reward for visiting all piers. In Chrome, caught fish at four sites, retried an early reel and verified records and health after reload. Added new settlement buildings, coastal ruins, sea cave, memorial statue and maritime details. Reviewed screenshots across the islands and landings.

**20:28 UTC · Sea cave**  After the shoreline fix, three CPU-throttled real-time browser pilots visited all six outlying caches and finished at 187.1, 183.1, and 183.6 simulated seconds. The new optional cave has a separate map, two routes to a lens circuit, two permanent side rewards, a seal, and the Hollow Angler. One keyboard pilot has finished the cave and story at 152.4 seconds with the new lens reward. A separate unit test verifies gate blocking, opening, save/restore after each lens, exit and triple flare. The large enemies now leave a physical gap, except for rolls and charges, with transparency on overlap.

**Second blind review · 74/100.** Response 14/20, visuals and motion 15/18, co-op 12/15, exploration 10/13, encounters 8/12, story 7/10, progression 4/7 and persistence 4/5. Completed solo, also tried shared keyboard and Pip. Biggest issues were the ability to win standing still with maximum gear, excess brass, missing P2 reminders, the lost defense waves and a quiet pier after the reunion. No hardware, audio, network or frame-rate assessment.

**20:33 UTC · Two ways to free Edda**  Two pins bind Edda to the court. Players can now cut a pin directly or snap the chain by timing a counter against the warden. Corrected the stationary test, which formerly used pursuit. Across 36 simulated duels with 1, 2 or 4 keepers and gear tiers 0, 2 or 3, stationary and simple pursuit lost 9/9 each. Timed counters and pin pursuit with evasion won 9/9 each. All four simulated full routes passed. A checkpoint regression exercises a death after the first wave and reloads between braziers and at the siren. Two pre-chain browser campaigns completed the cave and main story.

**20:35 UTC · Shared screen**  A tap on Enter no longer creates a keyboard player. Hold it for just over half a second to join, or use Play Together. Each local input type gets a row of bindings. The camera pulls back first, then splits into independently tracked panels instead of moving a keeper to someone else’s position. Keepers reunite in a shared shot. Verified a natural keyboard split in Chrome, portrait resize, four-view layout and removal on the title screen. Reviewed panel screenshots and moved player stats and prompts into their own views. Device tests passed with two emulated controllers, three touch layouts and three companion training runs.
