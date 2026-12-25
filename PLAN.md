# BAD PENNY — build plan & design bible

Game id / branch / storage prefix: `bad-penny` (all localStorage keys, caches, channels start `bad-penny:`).
Tagline: *Every wreck in the Hollow has your ship's name on it.*

Top-down twin-stick space shooter + living home-ship hub. One complete demo chapter (~1 h) then endgame.
Stack: three.js r180 (`three/webgpu` WebGPURenderer + TSL, automatic WebGL2 fallback), Rapier2D WASM, trystero (WebRTC), bun bundler. Plain JS ES modules in `src/`, static shell in `static/`, `bun run build` → `dist/`.

## 1. Pillars (what the judge scores)
| # | Pillar | Weight | Target |
|---|--------|--------|--------|
| 1 | Game feel & controls (pad / KB+M / touch, latency, juice) | 20 | 9/10 |
| 2 | Combat depth: heat + tether physics + smart enemies | 15 | 9/10 |
| 3 | Graphics & audio (HDR bloom, particles, lighting, contrast of quiet/insane) | 15 | 9/10 |
| 4 | Story & characters (hook, humour, payoff) | 15 | 9/10 |
| 5 | Base hub: fitting engineering, real-time jobs, dice minigame, crew | 10 | 8/10 |
| 6 | Progression (rustbucket → god ship, not grindy) + endgame | 10 | 8/10 |
| 7 | Multiplayer: couch co-op, online co-op, duels | 5 | 7/10 |
| 8 | Platform: PWA, fullscreen, mobile/ultrawide/TV, perf scaling, agent play | 10 | 9/10 |
Goal score: weighted ≥ 85/100 from a blind judge comparing against acclaimed indie twin-stick games. Loop: build → automated playthrough → blind judge → fix top 3 issues → repeat until the clock runs out.

## 2. Fiction
**The Hollow**: debris ring of a moon shattered decades ago by an experimental jump gate, **the Lantern**. Anything that falls into the Lantern is spat back out somewhere in the Hollow *weeks earlier*, wrecked.
**The Bad Penny**: a clapped-out salvage carrier, three payments behind to the **Meridian Combine**. "A bad penny always turns up."
**Hook (end of mission 1)**: the wreck you were hired to strip has your own ship's name on the hull, and its black box holds your captain's voice, dated 19 days from now: "…if you're hearing this we're already dead, and you're us. Don't trust the—" (static).
**Engine of the plot**: each mission recovers a black-box fragment; decrypting it (real time) plays a log from a previous doomed loop that warns about the next mission. Mid-point twist (M4): the Hollow holds *dozens* of Bad Penny wrecks, and the cut-off sentence completes: "Don't trust the new pilot." — that's you. In prior loops the pilot took the Combine's deal and sold the crew.
**Climax**: M5 the Combine's adjuster offers you that same deal (player chooses how to refuse; no real betrayal path — the refusal *is* the break in the loop). M6 at the Lantern you fight **Echo** — the Rook who took the deal, flying a maxed-out version of your ship, who has been culling loops to "balance the ledger".
**Ending**: the crew drops their own black box into the Lantern with a better message: "This is Odalys Vane of the Bad Penny. If you're hearing this — we made it. So can you. Trust the pilot." Then the endgame opens (the Hollow is yours to work).
Tone: gritty working-class salvage noir, gallows humour, mature (debt, drink, grief, flirting), with pockets of cute (the cat, Pip, Kettle).

### Cast (ids are code ids)
- `rook` **Rook** — the player, new-hire tug pilot. Speaks only through short dialogue choices (dry, capable).
- `oda` **Capt. Odalys Vane** — ex-navy, charming, tired, flask in the chart drawer. Loyal to crew above law. Warm but lethal sarcasm.
- `tam` **Tamsin "Tam" Okoro** — engineer. Built her own prosthetic arm. Swears creatively, loves the ship more than people, secretly sentimental. Runs Hangar + Fabricator.
- `laz` **Lazlo "Laz" Brandt** — quartermaster, barman, ex-card-sharp. Silky, flirtatious with everyone, owes money to worse people than the Combine. Runs the Mess + the dice table.
- `kettle` **KETTLE** — ship's AI. The mainframe was repossessed, so it runs on the galley's smart kettle. Passive-aggressive, precise, secretly adores the crew. Mission control voice. Boils when anxious.
- `biscuit` **Admiral Biscuit** — ship's cat. Outranks everyone. Appears in the last seconds of every black box (purring). Petting gives a small real buff.
- `pip` **Pip** — toaster-sized salvage drone that follows the player, hoovers scrap, speaks in beeps Kettle translates.
- `voss` **Adjuster Kell Voss** — Meridian Combine recovery agent. Relentlessly polite HR-email voice while trying to kill you. "Per my last broadside."
- `echo` **Echo** — the other Rook. Calm, exhausted, certain. Thinks they're the hero.

### Missions (story chapter "A Bad Penny")
1. **First Day** — tutorial. Fly, shoot rivet gun, clear feral **Gleaner** mites off a wreck, tether the black box and tow it home. Tam reads the hull plate.
2. **Paper Trail** — log 1 gives coordinates. Second wreck. Voss arrives with a repossession notice; Combine Bailiffs + shield-linking Notaries. Teaches sling/yank with the tether.
3. **Standing Order** — log 2: "they hit us while we were refuelling at the Anvil." So the crew baits the ambush: tow 3 power cells to pylons to arm an arc-fence, then hold the Penny through waves (kamikaze Lien drones, Auditor snipers).
4. **The Boneyard** — deep field full of Bad Penny wrecks. Gleaner Haulers throw rocks, Welders latch on. Mini-boss: the **Matriarch**. Log 3 completes the sentence: "Don't trust the new pilot."
5. **Terms & Conditions** — Voss offers Rook the deal. Refuse. Boss: Combine frigate **Fine Print** (shield generators, turrets, missile salvos, repossession tractor beam).
6. **Bad Penny** — the Lantern. Boss: **Echo** (dash, tether-slung asteroids, vent nova, rail). Ending + credits → endgame.
Endgame: procedural **Contracts** with rising Threat, **Echo Hunts**, sim-pod **Duels** (couch + online), dice ladder, fabricate T3 gear.

## 3. Core mechanics
- **Flight**: velocity-target arcade Newtonian (snappy accel, short drift). Ship faces aim. **Kick** = short dash with i-frames.
- **Heat** is the only combat resource. Firing/abilities add heat; radiators shed it. 100% = forced vent lockout. **Vent** (manual) dumps heat as a damaging nova scaled by current heat → risk/reward rhythm.
- **Tether**: harpoon cable (Rapier rope joint) latches rocks, wrecks, cargo, mines, enemies, your co-op partner. Swing, tow, sling; **Yank** (kick while tethered) reels by mass ratio — light things come to you, you zip to heavy things. Collision damage scales with impact speed. Upgrades make the cable itself a weapon (Livewire).
- **Co-op work**: tow heavy cargo together, revive downed partner, Livewire between two ships, shared camera. Solo gets **Pip**.
- **Enemies** read the fight: slot-based encirclement, shield linkers that flee, snipers that need line of sight (rocks are cover — bring your own), haulers that throw rocks, kamikazes you can tether and return to sender, bailiffs that push when you overheat.
- **Ship engineering**: frames (Runt → Mongrel → Dreadful) with slots; every module has mass / power / heat; per-module tuning −1…+2; derived stats sheet. Power over budget = Tam won't sign the launch.
- **Real-time jobs** (keep running while away): Fabricator builds, black-box decryption, Kettle's probe expeditions.
- **Minigame — Scram**: push-your-luck reactor dice vs crew, with collectible special dice and an opponent ladder.
- Diegetic UI: hull/shield/heat are rings on the ship itself; comms are a ship panel; menus are the ship's rooms.

## 4. Architecture (src/)
`main.js` boot + scene state machine · `core/` input, save, audio, events · `gfx/` renderer, post, particles, background, models, fx · `game/` world sim (fixed 120 Hz, Rapier2D), player, enemies/AI, weapons, tether, missions, data · `ui/` hud, base hub, menus, dice · `story/script.js` all text · `net/` trystero co-op/duel · `agent.js` agent API (`?agent=1`).
Conventions: always `import * as THREE from 'three/webgpu'` (never bare `'three'`), TSL from `'three/tsl'`. World is the XY plane, +Z toward camera, ships' nose = +X at rotation 0. 1 unit ≈ 1 m; player ship radius ≈ 1.
Save: single JSON in `localStorage['bad-penny:save']` (<500 kB).

## 5. Process
Timeline (5 h): 0:00 plan+skeleton → 0:30 parallel agents (story, audio, models, portraits, hub, dice) while core combat is built → 1:45 integrate, all 6 missions playable → 2:30 automated full playthrough + blind judge #1 → fix → 3:15 co-op/online/duel → 3:45 judge #2 → polish/perf/bug sweep of every menu → 4:45 final build, commit, push.
Commit + push after every milestone. dist/ rebuilt each push.

## 6. Build log (wall clock from 11:22)
- 0:10 plan, branch claimed, toolchain verified (three r180 WebGPU/WebGL2, Rapier2D, headless Chrome on the 4090).
- 0:15–0:35 six parallel specialists: story script, procedural audio, procedural ship models, SVG portraits/icons, hub UI, hangar UI, Scram dice. Core engine written in parallel (renderer/post chain, sprite batch, sim, enemies, missions, HUD, agent API).
- 0:55 first end-to-end run: title → M1 → debrief → hub. Bot (`tools/scn/bot.js`) drives the public agent API.
- 1:15 full story completed by the bot; fixes from those runs: tether re-cast while held, tow marker follows the box, frigate hit shapes (capsule + parts-first bullets), boss camera, sim-time respawn, heal-on-death decay, heat rebalanced so venting is a rhythm (6–8 s sustained fire), mission toughness tiers.
- 1:20 online co-op + duels over WebRTC (trystero, nostr + torrent signalling) with BroadcastChannel test transport; verified two-page.
- 1:30 blind judge #1 + QA sweep of every menu launched; depth layer, off-screen threat chevrons, arcade callouts, engine/tether loops added meanwhile.
- 1:35 **Blind judge #1: 73.5/100** (feel 7, combat 7, gfx/audio 7, story 8.5, hub 8, progression 6.5, multiplayer 6.5, platform 8). Verdict: "a writer's shooter" — story/hub/polish strong; fights small, too easy, radio mistimed, bosses fold, nothing makes you lose.
- 1:40–2:10 response to judge #1 (all 12 recommendations actioned): radio queue tagging (tutorial lines dropped when stale, backlog talks faster, objective from second one); staged letterboxed beats with world-hold for M1 plate reveal / Voss / Boneyard / Matriarch / the offer / Lantern / Echo / ending; radio log in pause; limited Pip rescues + checkpoints + retry-from-checkpoint + Story-difficulty safety valve; boss HP and mechanics (Matriarch spore ring + faster turn, Fine Print backup generators, Echo HP); per-mission damage scaling; swarm density from M3; kill-feel (second faction-coloured beat, knockback on every hit, crit rings, soft flash on big hulls so nothing whites out); dynamic camera (tight when quiet, wide in a fight); stricter ratings; contracts with modifiers, elite finales, Echo hunts, steeper threat scaling, rod drops; crew reacts to debrief stats on return; first-arrival hub tour.
- 1:45 QA agent swept every menu at 5 viewport sizes with keys/pad/touch: 12 fixes (settings slider trap, double-activation dupes, focus restoration, touch targets, raw ids).
- 1:55 UI agent: Scram pacing (AI turn 7–10 s → ~3 s), scoring breakdown, rod abilities visible in play; hub job toasts, blueprint nudge, breathing/blinking portraits, system drawer fix.
- 2:00 WebGPU could not be visually verified headless (software adapter loses its instance), so the game self-checks its own presented canvas on WebGPU during the first two seconds and falls back to the WebGL2 backend automatically if it reads back black.
- 2:05–2:13 **Blind judge #2 (fresh, unanchored): 74/100** (feel 7, combat 6.5, gfx/audio 7, story 8.5, hub 8, progression 7, multiplayer 6.5, platform 8.5). "A real game with a real voice… not yet the game the brief asks for at the stick": the brain layer was optional, bosses could be idled against, the camera lost the opponent, two beats framed empty space, grain/aberration/damage flash overcooked, the pivotal choice had no "yes".
- 2:13–2:35 response to judge #2: Notary links now make allies ~88 % gunfire-proof (kill / drag / vent / slam); Matriarch front fully immune, slam = 4 s stun at double damage; Auditor lances go through shields; later missions hit 25–60 % harder; frigate pursues and launches at runners, backup generators, 4200 hp; bosses are camera subjects (fight a ship, not a chevron) and nav-marked; beats re-staged (Penny hangar, the wreck's plate, Voss looming over you with the choices to the side); post stack halved by default + Film effects setting, damage flash proportional; bloom threshold above lit-white hulls; **the fourth answer** to Voss ("…Send the paperwork across.") pays off Tam's cut-out; Echo mirrors your primary (stream / scatter / lance), reads a charging rail, 3000 hp; redline rule (hot guns hit up to +45 %); sling kills drop repair and bleed heat; A/S ratings need style kills; economy flattened; sim duel scales to your build; contracts steeper with elite finales; hero-shot launch camera; online guests now see mission visuals, beats and callouts.
- 2:25 hub-life agent (crew wander the ship, overheard exchanges, touch targets) and a read-only gameplay bug-review agent launched.
- 2:31–2:40 **Blind judge #3: 76.5/100** (feel 7.5, combat 7, gfx/audio 7, story 8.5, hub 8, progression 7.5, multiplayer 7.5, platform 8.5). "A strong 7.5, not an 8.5": the sling was unreliable against the boss it was prescribed for, dragging a Notary did not cut the link, radio still lagged, chapter ~35 min, rustbucket only in numbers.
- 2:32 code-review agent: 13 confirmed/high-confidence bugs, all fixed (first-clear paid as replay — a regression from the M5 note; stale HUD timer across missions; frigate parts stacked at the hull centre during the offer beat; contract retry re-rolled the contract; presses made while down fired on revive; rail/beam loops leaking; pad-only soft-lock at the M5 choice after auto-pause; stuck inputs on pad disconnect; P2 could never leave; duel aim-assist/seekers ignoring the sim Echo; bailiff strafe never re-rolled; dangling tether refs; net guests missing hold/link/lance state).
- 2:40–3:05 response to judge #3: sling release assist (bends onto a hostile within ~20° and floors speed) + on-screen aim line and lock ring; boss slams always count (Matriarch stun, Echo stagger); Notary link really cut by dragging ("LINK CUT"); radio lines time-stamped and flushed on objective change; mission 2 fragment pinned in the wreck (YANK required); mission 4 brood pods welded to hulls (tether + YANK required); optional side salvage in every story mission; mission 5 picket line and mission 6 third wave (chapter length); rustbucket tug (slower, sputtering, long kick cooldown) vs 26 u/s late engines; Mites back off when you run hot; co-op camera margins; agent observation gains rock velocities and enemy telegraphs; hints time out.
- 3:00 spectacle pass: GPU burst particles (20 simultaneous bursts × up to 760 sparks, stateless in the vertex shader), the Lantern's 8000-mote accretion vortex, anamorphic lens streaks on high/ultra, dynamic lights ×4, staged ending (the new recorder falls into the Lantern), M3 fence finale.
- 3:00–3:07 **Blind judge #4: 74.5/100** (feel 7, combat 7.5, gfx/audio 6.5, story 8.5, hub 8, progression 7, multiplayer 7.5, platform 8). Confirmed the verb-gated objectives work first time (pinned fragment, brood pods, Notary link cut). New complaints: the M1 reveal showed "a brown blob", wrecks murky, vent/sling flashes whiting out the action, popups overprinting, Matriarch rear not reachable solo on tier-1, fail-screen label vs docs, M1 too short to teach vent/kick, late bosses soft for geared players.
- 3:07–3:15 response to judge #4: every wreck now carries a stencilled registry plate (BAD PENNY · MC-7714) that the story lights — the M1 hook is legible and the Boneyard reveal lights sixteen of them in sequence while Kettle recites; wreck albedo/emissive lifted; nova/explosion flash clamped; callouts stagger; Matriarch leads with the sling (stun 5.5 s, −7 % armour crack, winded after a lunge, slower turn); M1 gates one beat on a vent and one on a kick; bosses scale with the build you bring (big guns buy speed, not a skip); Story-difficulty offer on the first M5/M6 fail; undergunned warning from Tam at launch; phone banner moved clear; co-op tether hint on join.
- 3:15 blind judge #5 launched; per-frame JS cost measured at 0.7–1.6 ms in swarm fights (sim step 0.05–0.13 ms).
- 3:15–3:24 **Blind judge #5: 74/100** (feel 7, combat 7.5, gfx/audio 7, story 8, hub 8, progression 7, multiplayer 7, platform 8). "A real game, not a tech demo with a menu… the first ten minutes are its best argument." Bugs: the kick lesson fired while towing (where the button yanks), tether re-latching wrecks after a pod tear, agent `act()` ignoring `moveTo` when `move` was also sent, vent lesson passing on an empty nova, spurious sling kills from a towed box, ultrawide burst white-out hiding the ship.
- 3:24–3:30 response to judge #5: kick lesson counts a yank and says so; pods get a wider grab cone, release the cable on tear and can be chewed through by gunfire as a fallback; silent releases wait before re-casting; vent lesson needs two nova kills (60 s escape); tutorial capped at A; only real slings count as sling kills; agent `moveTo` wins over `move`; callouts stack in screen space; GPU bursts toned so ships stay readable; distant bosses stay in frame; cat tribute label.
- 3:33–3:41 **Blind judge #6: 77/100** (feel 7.5, combat 7.5, gfx/audio 7, story 8.5, hub 8, progression 7.5, multiplayer 7.5, platform 8.5): "a rare browser demo with a voice… every verb I tried by hand did what the fiction promised." Remaining: chained novas whiting out the ship, sling lesson spiky on the stock ship, tutorial vent lesson rough on hull, Enter after a fast arrow press hitting the old focus.
- 3:41–3:47 response to judge #6: flash budget (first blast bright, the rest of a chain adds sparks), slung rocks always hit for ≥34+, Runt hull 85, vent lesson at 45 % incoming damage with a hull top-up, pods spawn defenders and bite back when torn, Voss beat framed wider. Confirmed and fixed a real keyboard bug behind the judge's report: Enter fired both the browser's native button activation and the nav handler (toggles flipped twice, i.e. not at all); menu keys now act synchronously.
- 3:40 hardening: boot failure, repeated render-loop exceptions and non-teardown device loss on WebGPU all take the one-time WebGL2 exit; kick input buffer (0.22 s).
- 3:47–3:52 keyboard Enter double-activation in menus found and fixed (native click plus nav 'ok' flipped toggles twice); menu keys now dispatch synchronously.
- 3:43–3:51 **Blind judge #7: 75/100** (feel 7.5, combat 7.5, gfx/audio 7, story 8, hub 8, progression 7, multiplayer 7, platform 8): "one resource that is both threat and weapon, one tool that is both verb and puzzle key, and a ship full of people worth going home to… a strong 2026 web demo; not yet the one people send to friends for the feel alone." Main miss: scripted slings released on the cue mostly sailed past moving targets.
- 3:51–3:58 response to judge #7: a released sling now curves onto the target it was let go at until it connects or passes (plus a wider cone and a faster speed floor) — scripted hit rate went from ~2 in 8 to ~4 in 6; brood nests tire after a 75 s siege (no stalemate for weak ships); mission title card 3.6 s → 2.8 s (2 s on checkpoint retries); two M1 tutorial lines trimmed.
- 3:58–4:10 explosions gained a rolling fireball body (colour under the bloom threshold, behind the flash); second code-review agent over everything since the first review: no crash or soft-lock found, five smaller defects fixed (M5 intro lines were being cut by the objective change; the Fine Print phase-2 line only ever played once per session; slamming an enemy into a wreck did not count as a slam kill; side-salvage crates re-paid after a checkpoint retry; the co-op camera's bottom margin never applied). WebGPU validation-error watchdog added (three validation errors → one-time WebGL2 exit). One more attempt at a hardware WebGPU adapter in headless Chrome failed (SwiftShader only, device lost).
- 4:10–4:15 proofreading agent over all player-facing text: no typos; four small consistency fixes (a down-line that spoiled the hull count before M4, Pip's capital, two agent-doc numbers).
- 4:15–4:21 **Blind judge #8: 73.5/100** (feel 7.5, combat 7.5, gfx/audio 6.5, story 8, hub 7.5, progression 7, multiplayer 6 — it did not run the net tests —, platform 8). Its instrumented sling test: 13 of 21 throws dealt damage, 0 of 5 against a retreating Notary.
- (usage limit reached at 4:21 of working time; work resumed 18:52 wall clock — only working time is counted.)
- 4:21–4:35 response to judge #8: the sling assist now leads a moving target, holds the release speed, tightens in the last few metres and lets go on contact — my trajectory trace went from 3 kills in 6 throws to 4 in 4 (same scenario, small sample); RUNNING HOT callout moved below the ship so it never stacks under NOVA; the re-attach hint in M1 is debounced; the camera target is clamped to a safe box around a solo pilot (never off-frame during a boss lean, never under the radio panel — checked on the Echo and Fine Print fights); title footer contrast.
- Scores (eight independent blind judges, none anchored): 73.5 → 74 → 76.5 → 74.5 → 74 → 77 → 75 → 73.5. The goal of ≥85 was **not** reached. The scores sit in a 73–77 band: every judge named the same ceiling — combat feel and spectacle that cannot be proven without hands, ears and a real GPU — and the same strengths (story voice, hub, verbs that matter, platform, agent interface).

### Final state (end of the 5-hour working window)
- Last regression on the shipped build: bot story runs (new game → M1–M3 on a stock ship; mid kit → M3, M4; late kit → M5, M6, credits, `storyComplete`), 10 QA scenarios (hub tour, keyboard/mouse, gamepad, dice, jobs, mission flow, hangar, PWA offline, menu keys, first run), couch co-op, duel, touch 844×390, ultrawide 3440×1440, online co-op and online duel (BroadcastChannel) and a real-WebRTC duel on one machine — all without page errors. Clean clone `bun install && bun run build` reproduces dist/ (only the service-worker cache stamp differs). dist/ is 3.3 MB; the save is ~2 kB.
- A stock-ship bot that never shops still fails M4 on Standard: intended (Tam's undergunned warning, the hub's blueprint nudge and the fail-screen Story offer cover it), but untested with a human.

## 6b. Known limits (honest list)
- **Never played by a human hand.** Feel was tuned from measurements (0→top speed in ~150 ms, stop in ~200 ms, 120 Hz fixed step, input polled at frame top) and from five-plus blind reviews driving the game through its own agent API. Nobody has held a pad.
- **Audio has never been heard.** The procedural synth was level-checked with a meter only.
- **WebGPU output was never seen.** Headless Chrome here only offers a software adapter that loses its instance; all screenshots are the WebGL2 backend of the same WebGPURenderer. Shipped mitigations: on WebGPU the game samples its own presented canvas for the first two seconds and reloads on WebGL2 if it reads back black; boot failures, repeated render-loop exceptions and device loss take the same one-time exit; Settings → Renderer can force either.
- **Online play** passed scripted two-page tests (BroadcastChannel and real WebRTC on one machine). Different networks / NAT without TURN, and a third pilot, are untested; guests have no client-side prediction.
- **Balance** was tuned against a bot that aims perfectly, dodges badly and never shops. Human difficulty is an estimate; Story / Standard / Brutal, Pip rescues, checkpoints and the fail-screen offer exist to absorb the error.

## 7. Test tooling
`bun tools/pt.js tools/scn/<name>.js` — headless playtests (serves a frozen copy of dist/). `full.js` plays the whole story through `window.badPenny`; `mksave.js` makes sealed saves for any stage; `net-test.js` runs host+guest pages.
