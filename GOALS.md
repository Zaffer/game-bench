# GLOAMWICK — scored goals

Scored 0–10 by blind judges (fresh agents who see only the running build + AGENTS.md, never the source, plan or my opinions),
calibrated against shipped, critically acclaimed games (10 = Hades / Hyper Light Drifter class in that dimension; 5 = competent
jam game; 3 = tech demo). A dimension only counts when the judge has evidence (screenshots / play logs); otherwise "unknown" = 0.

| # | Dimension | Weight | What a 9 looks like | Target | Latest |
|---|---|---|---|---|---|
| 1 | Game feel & controls | 15 | actions on the press frame, readable hits, cancels, zero stickiness, great on pad/KBM/touch | 9 | – |
| 2 | Combat depth & enemy AI | 14 | every enemy asks a different question; reflex and planning both win; bosses memorable | 8.5 | – |
| 3 | Visual quality & coherence | 12 | one palette, lighting and fog sell the mood, animation reads, nothing looks placeholder | 8.5 | – |
| 4 | Story, characters, non-linearity | 10 | three leads any order, choices with visible consequences, three endings, lines worth reading | 8.5 | – |
| 5 | World & exploration | 8 | landmarks pull you, secrets reward curiosity, regions feel different | 8 | – |
| 6 | Progression & rewards | 8 | each reward changes how you play; no chores; reasons to come back | 8 | – |
| 7 | Co-op (couch + online) | 8 | drop-in, shared screen works, online stable, co-op verbs | 8 | – |
| 8 | Calm content & side systems | 6 | farming/cooking/fishing/cards/pets are worth an evening on their own | 7.5 | – |
| 9 | Audio | 5 | hits feel physical, music adapts, Pip has a voice | 8 | – |
| 10 | UX, onboarding, accessibility | 6 | no manual needed; menus fully pad/touch navigable; settings that matter | 8.5 | – |
| 11 | Platform (PWA, mobile, ultrawide, TV, perf) | 4 | installable, integer-scaled everywhere, 60 fps | 9 | – |
| 12 | Agent playability & completion signal | 4 | an agent finishes the story from AGENTS.md alone, no cheats possible | 9 | – |

**Weighted goal: ≥ 8.3.** Stretch after reaching it: ≥ 9.0, then add goals (below).

## Hard gates (pass/fail, checked every cycle)
- [ ] production build boots with zero console errors; clean-clone build reproduces dist
- [ ] no-cheat bot completes the main story through `window.gloamwick`; all three endings reachable
- [ ] dist < 20 MB; save < 500 kB; only `gloamwick:` keys/caches; relative URLs only; exit → `/`
- [ ] manifest + service worker valid with relative scope; fullscreen works
- [ ] gamepad, keyboard+mouse and touch can each finish the tutorial and navigate every menu
- [ ] 2-player couch co-op and 2-peer online session both verified by test

## Iteration log
(appended each cycle: time, judge scores, top issues, what changed)

## Iteration log

### Build history (2026-12-20)
- 01:48–02:30 — plan, research, contracts; first build wave launched too wide and the 5-hour usage window ran out with
  every agent mid-file. ~4 h lost waiting for the reset. Lesson recorded: measure usage from session logs before each wave.
- 08:23 — resumed. Finishing wave (11 agents, ~10 min): sim core, view, audio, UI css, vale + chapel + beacon + undertow
  builders, story scripts, all sprite sets. First bootable `dist/`.
- 08:47 — gameplay wave (8 agents, ~11 min): world runtime, mob AI + stage manager, bosses, story runtime + endings,
  items/progression, journal + map, calm activities, Pip.
- 09:05–09:45 — integration in the main thread, driven by scripted play (`tests/play/*.ts`).

### Cycle 1 — blind judge (production build, agent API only) + menu QA sweep
Judge scores: art 7 · feel 5 · enemies 4 · writing 6 · UI/onboarding 4 · agent-playability 3 · overall **4.5 / 10**.
Fixed from its findings and from scripted playthroughs:
- story scripts aborted on `{Button}` glyphs (hearth scene never finished → objective stuck) — fixed
- Pip's prompt stole Interact from NPCs — fixed (companion never outranks the world)
- NPCs answered with silence before the hearth scene / unnamed villagers never spoke — everyone now points you to Sabine
- entering the village by a side gate skipped the gate scene — second trigger at the inn
- agent API: `prompts` alias, choices hidden until selectable (`typing`), camera locked under step-lock, guide corrected
- lore stone blocked the straight line from spawn to the first waylamp — moved; game now starts late afternoon so the
  "Dusk" opening is true; hero renamed Wick (was colliding with the NPC Wren)
- duplicate boss spawn after a kill; boss lookup matched the Maren NPC — fixed
- story engine ran on wall-clock timers, so under agent step-lock scripts and triggers lagged or never fired (the judge's
  "talking failed" and stuck objective) — now pumped from game time as well; one free kindling per new waylamp (was two)
- real (no god mode) bot fight vs the Choirmaster: 850 hp, toll / slam / melee telegraphs, naive bot dies at ~55 s and
  wakes at the last waylamp with its wax dropped — the death loop works; couch co-op join (P2 "Tamsin") verified
- QA sweep: Play Together copy (local couch co-op only), status icon fallbacks, toasts over open screens, touch close button

Verified by script on the dev build (teleports between beats, real triggers / dialogue / boss deaths): opening → Flame
(Choirmaster) → Oil (hunt) → Glass (kiln siege, Hollow Maw) → Beacon (Maren, the Undertow) → ending `long_burn` →
`story.completed`, credits, return to village with `endgame=1`. Verified on the production build: agent-API combat
(5 mobs, 30 s, no errors), save → reload → Continue, phone / ultrawide / TV layouts.

### Honest status against the brief
- **In:** real-time iso pixel-art open world, 11 enemy types with a slot-based stage manager, 5 boss encounters, three
  leads in any order + finale after two, three endings, kindling progression, waylamps, journal + map, Pip companion,
  fishing / cooking / lamp rounds, kiln siege (tower-defence beat), local couch co-op for 2–4, keyboard+mouse / gamepad /
  touch, PWA + offline, agent API with step-lock, saves in local storage under `gloamwick:`.
- **Not in:** online co-op over WebRTC (trystero is a dependency but `src/net` is a stub), the card game UI (rules + AI
  exist in `src/cards`, unreachable in play), farming / base building, PvP, pet battles, the Undertow endgame beyond the
  floor generator + wardens (entry flow untested).
- **Not verified by a human-style end-to-end playthrough without teleports:** boss fights at real difficulty, the
  "stand with the hart" branch, the `quiet_tide` and `vigil` endings in the live game (covered by the headless story test),
  couch co-op with real controllers, audio by ear.
- Next goals if work continues: second judge cycle after a full no-teleport agent playthrough; boss tuning; hit-feedback
  pass; online co-op; cards table in the inn.

### Cycle 2 — second blind judge (production build, after the cycle-1 fixes)
Scores: art 7 · feel 5 · enemies 5 · writing **8** · UI/onboarding 5 · agent-playability **6** (was 3) · overall **5.5 / 10** (was 4.5).
It reached the village, the elders' council and three open leads unaided. Fixed from its findings: `phase: "downed"` now
reported (and the solo "Pip's spark" revive explained in AGENTS.md), Pip's own prompt only when you step right onto her,
pause label "&" glyph. Still open (next cycle): backing plates behind objective / bark text and bark font size, tutorial
toast pacing in the first minute, portrait quality, night combat readability, Pallbearer placement near the village.

### Cycle 3 (work-time 2h25m → ; wall 14:13 EST onward, third usage window)
Measured before the wave on the cycle-2 build: 60 fps locked (p99 16.8 ms) at 1080p, ultrawide and phone-DPR3 with 4x CPU
throttle; heap 23 MB; offline reload boots from the `gloamwick:` cache; audio output present but quiet (peak 0.24) → +7 dB.
Wave 3 (6 owners, 21 min, ≈3.8M weighted tokens):
- **Online co-op** — "remote couch" over WebRTC (trystero signalling): host streams canvas + audio, mirrors the DOM UI, guests
  send input frames. Two-browser test over public relays passes 11/11 (join by code < 1 s, 5 taps → 5 presses, 54–61 fps).
- **Feel** — hit-stop 42/75 ms (+crit/kill), white flash, stronger knockback, parry feedback, red edge pulse on hurt, night rim
  outlines + eye glints, windup flashes (magenta = unblockable), float text de-duplicated.
- **UI** — text plates, DOM speech bubbles for barks, one-at-a-time contextual hint queue (first-minute toasts 11 → hints),
  framed portraits + numbered choices, text-size setting, controls reference.
- **Encounters** — road gradient (lone dimling → pair → one snuffer at the gate lamps), pallbearer moved to the Rise and
  softened; bosses retuned with an honest dodge bot (Glimmerhart 57 s, Brannoch 47 s, Maw 81 s, Maren 71 s wins;
  Choirmaster phase 2 and the Undertow not yet won by the bot → next pass).
- **Endgame** — the Undertow is now reachable after the ending (stair in the Hollow), 3 floors + warden, haul banked on
  climbing out, half lost on death. Brannoch-duel branch verified live.
- **Cards** — "Vigil" at the inn's card table: 4 opponents, collection earned from first wins / bosses / lore stones, deck
  editor, 22/22 checks on desktop and phone.

### Cycle 3 — third blind judge (on the build after wave 3, before wave 4) and an honest agent playthrough
Judge scores: art 7 · feel **6** (was 5) · enemies 5 · bosses 3 (provisional: the hart went missing on it) · writing 8 ·
world 7 · progression 6 · calm activities 6 · UI/onboarding **7** (was 5) · technical 6 · agent-playability 6 · overall **6 / 10**
(was 5.5). Its top problems: the Glimmerhart missing after leaving mid-fight + Continue (Oil lead dead-end), combat that
never demands a plan, tree canopies hiding the player, dark enemies on dark ground, noisy cliff tiles, mourners stalling at
deep water, vague compass hints, rest dropping straight into the kindle list, no opening framing, blob portraits.
**Agent playthrough:** `tests/play/human.ts` completed the main story on the production build through `window.gloamwick`
only (no dev hooks, no teleports): Flame (Choirmaster) → Oil (hunt) → Beacon (Maren, the Undertow) → `long_burn`; all
completion signals fired; 2 deaths, 9 waylamps. Caveats: it path-finds on layouts read from source (observe() has no
terrain) and resumed 7 times through the game's own save.
Wave 4 (7 owners + judge + playthrough, 23 min): all six bosses now beatable by an honest dodge bot in 48–102 s and a
never-dodge bot loses to Choirmaster / Glimmerhart / Undertow (the Choirmaster's phase-2 braziers were unreachable — fixed);
every mob has a stated question/answer with max 2 attackers at once and no off-screen attacks; hand-painted 48 px portraits,
status icons and dungeon props; UI screen zones (0 overlaps at 4 sizes × 1/2/4 players), 48 px touch targets; online stream
852x480 @ 57 fps with a guest-side menu, 24/24 net checks incl. a touch guest; night grade, see-through silhouettes behind
trees and walls, co-op rings. Integrator fixes: the passive hart no longer auto-starts its boss intro and is restored when
missing; the scripted walkthrough passes again to `long_burn`.

### Cycle 4 — fix round from the third judge and the playthrough (no fourth judge: usage budget)
- Navigation: objective plate shows a screen-space arrow + paces to the current objective; journal bearings are computed
  from where you stand, in screen terms. `observe()` gained `objectiveMarker`, `blocked` (8 directions) and per-entity `los`;
  AGENTS.md documents them, the overlay/kindle screens and neutral creatures.
- Story: fights in progress are remembered (`boss_due:<id>`) and offered again after Continue / wipe / leaving; the passive
  hart returns to its glade; NPC talk now outranks furniture (Odile and Marta lost Interact to the card table, Marta to the
  kiln lamp — this was also why the third lead could not be started after the ending).
- Enemies/world: mobs that cannot reach you stop running in place and drop aggro; dimlings lighter with a daylight rim;
  every tall tree fades when it covers a player.
- UI: resting returns to the lamp menu and wax purchases need a second press; screens hide the dialogue beneath them;
  portraits framed at integer scale; one-line objective; title legends per device.
Verified on the final code: walkthrough to `long_burn` (hunt) incl. the third lead after the ending (siege + Hollow Maw);
`quiet_tide` live; the stand-with-the-hart branch live (Wren's honeythistle → shuttered lantern → Brannoch duel → finale);
60 fps locked in all four perf configs; offline boot; production agent-API road test + save/Continue; nav test.
**Still not verified:** the `vigil` ending in the live game (needs all three leads with the hearth lens — its choice showed
disabled with two leads, as designed, but the unlocked path was never played); Continue in the middle of a boss fight;
online co-op across a real internet connection, with a gamepad guest or with 3+ players; anything by ear.
**Not done from the judge's list:** cliff block props still noisy; no death fade (the opening letter was added after this round); map labels overlap
at zoom; Sabine's round can list a lamp twice; wailer lantern-dim scream. Not built at all: farming/base building, PvP, pet battles.

### Cycle 4 — fourth blind judge (final build, short 9-minute review, no boss reached)
Scores: art **8** · feel 6 · enemies 5 · bosses not reached · writing 8 · world 6 · progression 5 · calm activities **7** ·
UI/onboarding 6 · technical **7** · agent-playability 6 · overall **6.5 / 10** (4.5 → 5.5 → 6 → 6.5 across the four judges).
Its top problems, all still open: overworld combat never pressures a mash-and-dodge bot; night and the clock have no
consequences; the pixel font's C and G misread ("Ohoose", "Bloamwick"); the objective arrow points straight through fences
(needs road/gate waypoints); the map opens tiny and unlabeled; too many touch buttons on a phone; early rewards are slow
(shop gear 130–180 wax); stacked lore plates over the first fight and a lamp listed twice in Sabine's round.
