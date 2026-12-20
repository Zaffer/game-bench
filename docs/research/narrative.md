# Narrative research: short-form non-linear quest design for Gloamwick

Numbers marked (ours) are design targets derived from the sources, not quoted from them.

## Recommendations

### Structure (1-hour chapter)
1. **Hub + 3 spokes + bottleneck finale** (Ashwell's "loop and grow / spoke-and-hub" nested in "branch and bottleneck"). Hub = the lamplit village; 3 leads open simultaneously after a <=5 min intro, any order, ~12-15 min each (ours); finale unlocks at **2 of 3** leads so nobody is blocked and the skipped lead changes the finale (ours).
2. **Branch-and-bottleneck only works with state tracking** (Ashwell); otherwise it is a gauntlet. Keep a tiny flag set: ~8-12 booleans/enums (ours), e.g. `lead_order[]`, `spared_X`, `lamp_lit_Y`, `mothling_fed`. Every flag must be read at least twice: once in a bark, once in the finale.
3. **Order matters cheaply**: each lead has 1-2 lines and 1 world change conditional on which leads were done first (enemy type, a lit/unlit lamp, an NPC who moved). This is the cheapest way to make a short game feel non-linear.
4. **Finale choice = a dilemma, not a morality meter** (Sasko): ambiguous situation, stakes set up before the choice, the player's natural instinct anticipated and complicated. Each lead should deliver one fact that argues for a *different* finale option.
5. **Delayed, telegraphed consequences** (Sasko): callbacks at unexpected moments land hardest, but subtle consequences go unnoticed and are "not worth the investment". Rule: every consequence gets a visible world change + an explicit NPC line naming the cause. Place one early choice (minute ~10) that pays off in the finale and again in the endgame hub.

### Quests that are not fetch quests
6. Per-quest checklist: (a) a person wants something for a reason that is partly wrong or hidden; (b) a mid-quest reversal re-frames the goal; (c) a decision with no clean option; (d) a visible aftermath in the world. If a quest is "go to X, bring back N of Y" with none of a-d, cut it.
7. **Withhold information to create pull** (Sasko: "we want the players to want the story"). Each lead opens with a question the world poses (a lamp that burns the wrong colour), not a task an NPC assigns.
8. **Signal vs noise** (Sasko): crucial info in a focused, stationary moment; secondary colour delivered while walking/fighting as barks. Never repeat a recap across multiple NPCs.

### Morrowind-style directions
9. No floating markers. NPC directions use **landmark + cardinal + distance-in-lamps** ("north past the drowned mill, third lamp, then follow the stream"). Lamps are our diegetic breadcrumb: lit lamps = explored/safe, which also builds the map.
10. Directions are only fair if **recoverable and written for it**: journal stores the NPC's exact words verbatim; removing markers from marker-designed quests fails. Add opt-in precision: ask any villager again, or the mothling drifts toward the objective when idle >20 s (ours). Every destination must be visible from a landmark named in the directions.

### Environmental storytelling (Smith & Worch, "What Happened Here?")
11. Stage scenes the player *interprets*: cause-and-effect props (dragged lamp oil trail -> snuffed lamp -> boots facing the fog). Target one vignette per screen-and-a-half of traversal in spokes (ours), each readable in <5 s at 480x270: max 3 props, strong silhouettes.
12. Every vignette must **echo the premise** (light vs Gloam, what people trade for light). Use systems as narrative: fog density, lamp state and enemy behaviour should change with story flags.

### Dialogue and barks
13. Hard cap: **<=2 sentences, <=90 characters per line** (ours; fits ~2 lines of pixel font at 480 px). Display time = min + chars x per-char (a 40-char line ~2.4 s). Max 3 exchanges before the player gets control back; all dialogue skippable per line; never pause co-op partners.
14. Barks: fire on **state change only**; per-category cooldowns (combat urgent ~4 s, ambient ~30 s (ours)); one speaker per event (two enemies spotting you = one bark); shuffle-bag so no line repeats until the pool is exhausted; >=5 variants per trigger, overwrite and cull.
15. Characterise by **small gestures** (Sasko): one verbal tic and one animation per NPC beats a paragraph.

### Diegetic UI
16. Dead Space rule: status lives on the character and keeps eyes at screen centre. Health = lantern flame size/colour on the Wick; resource = oil level sprite; quest log = a physical journal; map = hand-drawn sheet inked as lamps are lit (Far Cry 2/Firewatch held-map lineage). Shared-screen co-op: per-player state must be on the avatar, not in corners.
17. Keep non-diegetic DOM for menus, remapping, accessibility text size.

### Mature + cute
18. One cute element only (the mothling), played straight: it reacts to grief, hides in the lantern near horror, is never the joke. Contrast ratio ~1 warm beat per 10 min (ours). Establish tonal rules before breaking them (Sasko, MAYA).

## Pitfalls
- Invisible consequences; choices that only change an ending slide.
- Branch-and-bottleneck in a short game makes first playthroughs look identical: surface differences early.
- Vague directions with no recoverable journal text; marker-less play bolted onto marker-designed quests.
- Diegetic UI that is unreadable at low res or in 4-player chaos; always provide a fallback.
- Overdesign ("a game is not a life simulation"): cut detail that carries no meaning.
- Edginess instead of impact; cute used as comic relief that undercuts stakes.
- Repeating barks; multiple NPCs summarising the same events.

## Sources
- Sasko, GDC 2023 write-up: https://www.gamedeveloper.com/marketing/10-key-takeaways-from-the-quest-design-of-cyberpunk-2077-and-the-witcher-3
- Ashwell, Standard Patterns in Choice-Based Games: https://www.ifwiki.org/Standard_Patterns_in_Choice-Based_Games
- Emily Short, Small-Scale Structures in CYOA: https://emshort.blog/2016/11/05/small-scale-structures-in-cyoa/
- Smith & Worch, What Happened Here? (GDC 2010): https://www.gdcvault.com/play/1012647
- Ignacio, Crafting Destruction: Dead Space UI (GDC 2013): https://gdcvault.com/play/1018819/Crafting-Destruction-The-Evolution-of
- Morrowind-style directions analysis: https://consolepulse.com/multiplatform/the-elder-scrolls/guides/elder-scrolls-navigation-directions-to-markers
- Bark timing/cooldowns (lower-authority): https://pulsegeek.com/articles/dialogue-barks-timing-and-cooldown-best-practices/ ; https://www.strayspark.studio/docs/godot-dialog-system/barks
- Bark variants: https://gamedeveloper.com/design/adding-life-to-worlds-with-dialogue-barks
