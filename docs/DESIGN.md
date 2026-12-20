# GLOAMWICK — Game Bible (chapter one: "The Dark Beacon")

> The Beacon is dark and the fog remembers the dead; one lamplighter must decide what the valley's light is worth.

## 1. Pillars (in priority order)
1. **Hands first.** The Wick is an extension of your hands: instant response, readable hits, generous cancels.
2. **Light is the verb.** Lamps push back the Gloam, reveal, lure, frighten, kindle, save. Every system touches light.
3. **Enemies ask questions.** Each creature poses one clear question; reflexes OR planning can answer it.
4. **A valley that holds together.** Diegetic and simulationist: things work the way the world says they work.
5. **Friday night.** Drop-in couch co-op and online co-op; loud moments, quiet moments, always something useful to do.
6. **Earned, not ground.** Power comes from discoveries, choices and craft — never from repeating a chore.

## 2. Premise & tone
The valley of **Gloamwick** lives by lamplight. Each dusk the **Gloam** — a violet fog that *remembers* — rises from the low
ground. Where a lamp burns the Gloam cannot settle. The great **Beacon** on Keeper's Rise kept the whole valley clear; three
nights ago it went dark and **Keeper Maren Halloway** vanished. The Chandlers' Guild sent one journeyman lamplighter — a **Wick**
(the players) — with a lantern, a hooked pole and **Pip**, a mothling who lives in the lantern.
Tone: melancholy, dry-humoured, grown-up (grief, the cost of safety, bodies in the marsh) — with a few sincerely cute things
(Pip, Wren's critters, a child who wants to pet the moth). Never grimdark, never twee. The cute things are never the joke.

### Why game conventions exist in this world (self-consistency)
- **Wicks are bound to flames they kindle.** Fall, and the last waylamp you kindled re-lights you ("guttered" → wake at the lamp).
  The lamp pays: the wax you carried stays where you fell as a guttering flame. Fast travel = stepping between waylamps you kindled.
- **Gloamwax** is what shades leave behind. It burns clean, so it is money, crafting stock, and — fed to a waylamp — it *kindles*
  you (a level). Beasts drop hides/meat, people carry things people carry. Nothing drops swords it could not hold.
- **Pip** is the waypoint (drifts toward the pinned lead), the loot-finder (chirps near secrets) and the solo second-wind.
- **No floating UI by default**: health is your lantern flame; enemies show wounds as a ring on the ground. Damage numbers optional.
- **The journal** is the menu: leads keep NPC wording verbatim, the map is drawn as you walk, the bestiary fills as you fight.
- Time passes (12-minute day). Night raises the Gloam from the lowlands first; night wax is doubled. Sleep to choose your hour.

## 3. Cast (voice notes — every line ≤ 2 sentences, ≤ ~90 characters)
| id | Who | Voice |
|---|---|---|
| pip | Pip, mothling | No words. Chirps + emotes (♥ ! ? ♪). Brave, greedy for honey, afraid of water. |
| sabine | Elder Sabine Orrell, keeps the Guttered Candle inn | Dry, unhurried, counts everything. "You're late. And young. Sit." |
| odile | Odile Marsh, the Keeper's apprentice | Sharp, guilty, gallows humour. Calls you "Guild". |
| brannoch | Brannoch Vane, huntmaster | Warm, practical, ruthless arithmetic. Keeps a ledger of the dead. |
| wren | Wren, beast-keeper of the Thornwood | Bright, odd, talks to moths first and people second. |
| marta | Marta Kettle, quarry forewoman & glassmaker | Loud, delighted by fire, swears by "slag and cinders". |
| finch | Tobias Finch, chandler | Nervous, obsequious, a shark at cards. |
| hob | Hob, smith | Enormous, gentle, knits between hammer blows. Few words. |
| greaves | Old Greaves, gravedigger and master of the Pit | Morbid cheer. "Everyone comes to me in the end. Some walk." |
| maren | Keeper Maren Halloway | Exhausted clarity. She is not mad; she listened. |
| tam | Tam, a village child | Wants to pet Pip. Trades a card for the privilege. |

## 4. World (overworld area `vale`, 256×256 tiles; screen-north = low x+y, screen-east = high x−y)
| Place | Tile (x,y) | Notes |
|---|---|---|
| Tallow Road start | (182,168) | Opening at dusk; dead waylamp #1 at (176,162); overturned cart + oil barrels at (166,154) |
| Gloamwick village | centre (131,131), ~34×34 | cobbles, inn (Sabine, hearth, cards), chandlery (Finch), smithy (Hob), well, noticeboard, lamp posts, waylamp "Hearth Lamp" |
| Graveyard & the Pit | (108,133) | Greaves; arena pit (area `pit`); pet bouts and duels |
| Fallow Rise (homestead) | (150,112) | the players' plot: ruined lamphouse, 14×14 build grid, dusk bell, scarecrow |
| Mill pond | (140,150) | fishing; calm |
| Saltmarsh | centre (86,196), radius ~45 | lowest ground: floods with Gloam first. Boardwalks, reeds, sunken graves, Fenwick's stilt-farm (89,176), waylamps ×2 |
| Drowned Chapel | (80,210) | entrance to area `chapel`; half-sunken; bell tower |
| Thornwood | centre (170,80), radius ~48 | dense forest, game trails, bramble mazes, poacher camp (188,96), waylamps ×2 |
| Wren's grove | (155,80) | kennel, moth shrine, glimmercap beds |
| Hart's glade | (188,46) | clearing with standing stones; the Glimmerhart |
| Cinder Quarry | centre (62,118), radius ~36 | terraces, slag heaps, kiln camp (60,120) with Marta, rails; mine mouth (38,114) → area `mine` |
| Keeper's Rise | causeway from (120,100) to (92,34) | sea-cliff moor (heather); wind; the Beacon tower (90,30) → area `beacon` |
| Old Toll Bridge | (131,160) | river crossing on the Tallow Road; ambush spot |
| Secrets | scattered | 12 waylamps total, 6 moth shrines (Pip tricks), 8 buried caches (Pip chirps), lore stones |
Rivers: the Tallow runs from the quarry hills past the village west side into the marsh. Sea cliffs along the screen-north-east edge.
Impassable borders: cliffs (NW), sea (NE), deep marsh water (SW), thick forest wall (E/SE).
Regional danger is FIXED (no level scaling): village 0, road 1, marsh 2, thornwood 2, quarry 3, rise 4. Night adds +1.

Sub-areas: `chapel` (56×56 crypt, light puzzles), `mine` (64×64, the Hollow), `beacon` (48×48 tower climb + lamp room), `pit` (28×28 arena),
`undertow` (endgame, generated floors 40×40).

## 5. Story — hub, three leads in any order, finale after any TWO
**Opening (≈6 min).** Dusk on the Tallow Road. Pip wakes. Kindle the dead waylamp (teaches Interact, saving, respawn). Dimlings come
with the fog (attack, dodge, the lantern shutter). An overturned oil cart (fire). The village gate; Sabine. At the inn hearth Sabine,
Odile, Brannoch and Marta argue — one line each — and the journal gains three leads. Sabine hands over the deed to Fallow Rise.
The Beacon needs three things, and each of the three knows where one is. Nobody asks you to fetch: each lead opens with a QUESTION.

**Lead A — "The Flame" (Saltmarsh → Drowned Chapel). Question: where did the First Flame go?**
Odile says the Beacon was lit from the First Flame kept in the chapel crypt; she tried to reach it and lost her nerve at the door.
Cross the marsh by boardwalk (fog pools here even by day; kindle braziers to hold paths open; Lurkers under the water; Fenwick's
farm shows what a dark week costs). In `chapel`: Mourners that turn to salt-stone in strong light, Snuffers that put your braziers
out, a choir of shades singing vespers who do NOT attack until disturbed. Boss: **the Choirmaster**. TRUTH: the shades are the
valley's dead (Odile's mother is in the choir, named on a pew plaque) and the First Flame burns them — every lamp lit from it
eats a little memory. CHOICE at the flame: **Take it** (flag `flame=taken`: full relight possible; the choir falls silent; marsh
shades turn feral — tougher marsh nights; reward: art lens *Requiem*) or **Take only an ember** in your lantern (`flame=ember`:
the choir keeps singing and will later hold the fog back for you; reward: wick *Choir Wick*). Odile reacts either way and comes to the finale.

**Lead B — "The Oil" (Thornwood). Question: what is the Beacon's oil made of?**
Brannoch: lamp oil is rendered glimmer-fat; the stores are gone and only the **Glimmerhart** carries enough. He shows his ledger:
fourteen names since the Beacon failed. In the wood, Wren begs you not to: the hart is the reason the wood still has light of its
own; she offers pressed **glimmercap** oil instead — slower, smaller, needs tending. Track the hart by its glowing spoor (tracks in
the world, no marker; wolves hunt the same trail; boars; poachers who work for Brannoch). At the glade: CHOICE by action —
**Hunt** (fight the Glimmerhart boss; `oil=tallow`; reward: Hart-horn Bow; the wood's glow dies: Thornwood nights become pitch dark)
or **Stand with it** (calm it by shuttering your lantern and offering honeythistle, then defend it from Brannoch's poachers and duel
**Brannoch** himself — a human duelist boss; `oil=glimmercap`; reward: charm *Hart's Favour*; Wren's glimmercap beds unlock at the
homestead). TRUTH: the valley's safety has always been paid for by something else's life; Brannoch is not wrong about the fourteen.

**Lead C — "The Glass" (Cinder Quarry → the Hollow). Question: why did the lens crack?**
Marta can cast a new lens, but the kiln must burn a full night and things come up the shaft after dark. SIEGE: defend the kiln
through 3 waves at night with lamps, barricades and a bolt-thrower (teaches building; reuses the homestead system). At dawn the cast
has a flaw: the sunstone is spent. Descend into `mine` (burrowing Grubmaws, exploding Slag-crawlers, gloam-taken Husks, oil barrels,
minecarts) to the **Hollow**: the valley's first grave, where the plague dead were tipped. Boss: **the Hollow Maw**. Marta studies the
old lens shards: TRUTH — the Beacon lens was a burning-glass ground to draw the Gloam IN; the Beacon never repelled the fog, it burned it.
CHOICE at the kiln: **the old grind** (`lens=burning`: a true Beacon lens) or **Marta's new grind** (`lens=hearth`: gathers without
burning; she is not sure it will hold). Reward: Kiln Hammer or lens *Ward*.

**Finale — "The Dark Beacon" (unlocks when any TWO leads are resolved; the third stays available first).**
Climb Keeper's Rise at night (moor, wind, Pallbearers). `beacon`: tower gauntlet, then the lamp room. Maren is alive; she put the
Beacon out herself after she heard her husband's voice in the flame. Boss: **Keeper Maren**, then **the Undertow** (the Gloam given a
shape around her). Allies appear according to flags (Odile if Lead A done; the choir dims the boss's fog if `flame=ember`; the hart's
light breaks one phase if spared; Marta's bolt-thrower if Lead C done). A skipped lead leaves its truth unsaid and its ally absent.
FINAL CHOICE at the Beacon hearth:
- **Relight** (needs oil from Lead B, or 400 wax of your own): ending **"The Long Burn"** — the valley is safe; the dead burn.
- **Leave it dark** (always): ending **"The Quiet Tide"** — the living move uphill and learn their dead's names.
- **Tend** (needs `lens=hearth` AND (`flame=ember` OR `oil=glimmercap`)): ending **"The Vigil"** — a hearth that calls rather than burns.
Each choice shows a visible world change + one line from each affected NPC, then the epilogue card, credits, and the loud
**MAIN STORY COMPLETE** signal (`storyComplete` event). The world stays open: endgame.

**Flags (each read at least twice):** `lead_flame|lead_oil|lead_glass` (0 none,1 active,2 resolved), `flame` (taken|ember),
`oil` (tallow|glimmercap), `lens` (burning|hearth), `fenwick_saved`, `tam_petted_pip`, `maren_fate`, `ending`, `lamp:<id>`, `lamp:last`.

## 6. Combat
See "Combat feel spec v1" in ARCHITECTURE.md. Additions:
- **Weapons** (families): Pole (start; reach, sweeps), Blade (balanced; best parry), Maul (slow; stagger; shockwave), Knives (fast;
  backstab), Bow (ranged; drawn shots). Each weapon carries one **weapon art** on Heavy-while-dodging (dash attack).
- **Lantern**: one **Wick** (passive), three **Lenses** (arts; spend Flame pips), **Oil** coating on the weapon (timed, vs. weakness).
  Lenses: Flare (cone of light; staggers shades; kindles braziers at range), Cinder Bolt (ignites), Ward (ground halo: allies
  regenerate, Gloam cannot enter), Wickstep (blink leaving fire), Bellcall (decoy sound lures enemies), Mothswarm (Pip's swarm blinds),
  Tether (beam between two Wicks, or you and a ward, burns what crosses it), Snuff (douse lights: you vanish; next hit backstabs), Requiem.
  Wicks: Steady (flask +40%), Hungry (flame faster; lantern eats 1 hp/s at full flame), Cold (harder to sense; backstab +50%),
  Twin (near an ally: both regen stamina faster; revive twice as fast), Choir (shades hesitate before attacking you).
- **Oils**: Fire (burn), Salt (vs. drowned/shades), Bitter (vs. beasts), Storm (shock; chains through wet). Bestiary shows weaknesses
  after 3 kills of a kind.
- **Environment**: fire spreads through dry grass/litter and oil, dies in rain and water; wet + shock chains; fog hides Lurkers;
  lamps push fog back; noise (bells, explosions) lures; shuttering your lantern makes you hard to see but blinds you too.
- **Difficulty**: Gentle / Steady / Grim, changeable any time. Regional danger fixed. Co-op scales enemy HP only.

## 7. Bestiary — each asks ONE question
| id | Name | Question it asks | Behaviour sketch |
|---|---|---|---|
| dimling | Dimling | "Can you hold your ground in the light?" | Small shades; hover at the edge of lantern light, dart in from behind in turns; scatter when a lamp is kindled |
| mourner | Mourner | "Did you bring light?" | Slow drowned bruiser; turns to salt-stone inside strong light (brazier, Flare): shatter with a heavy |
| snuffer | Snuffer | "What are you protecting?" | Ignores you, runs for the nearest lamp/brazier and puts it out; flees when chased |
| wailer | Wailer | "Who do you kill first?" | Floats at range behind others, shields allies, calls more unless interrupted |
| pallbearer | Pallbearer | "Can you get behind me?" | Tower shield blocks the front; punishes button-mashing; open after its slam or when flanked/guard-broken |
| lurker | Lurker | "Did you read the water?" | Hidden in shallows/fog (ripples); grabs and drags; harmless once revealed by light |
| thornwolf | Thornwolf | "Are you watching your back?" | Pack: alpha fronts, others circle to flank; retreat and howl when hurt; fear fire |
| tusker | Tusker | "Where will you be standing?" | Telegraphed straight charge; stunned if it hits a tree/rock |
| poacher_blade / poacher_bow | Poachers | "Can you break the line?" | Shield-and-bow teams, use cover, throw oil; rout when their leader falls |
| grubmaw | Grubmaw | "Can you keep moving?" | Burrows, erupts under where you stood; vulnerable while surfaced |
| slagcrawler | Slag-crawler | "Can you use me?" | Scuttles in and detonates; a hit knocks it back — into its friends |
| husk | Husk | "Which lamp is real?" | Gloam-taken miner; throws picks; carries a false lamp that draws moths (and Pip) |
Bosses: Choirmaster (bell rings = arena-wide safe/unsafe light rings; conducts mourners), Glimmerhart (blinding antler-flare; charges
through its own afterimages; flees to regroup), Brannoch (a human duelist who dodges, parries, punishes greed; calls two hounds),
Hollow Maw (burrows; spits slag that pools as oil — set it alight under it), Keeper Maren (your own moveset turned on you: pole, lantern
arts, dodge) → the Undertow (tide phases: the arena floods with Gloam; kindle the four braziers to open it up).

## 8. Progression (never a grind)
- **Kindling** (level): at a lit waylamp spend wax (60 × 1.32ⁿ) for +1 to Vigor (+12 hp), Breath (+10 stamina, +regen), Edge (+6% weapon
  damage) or Glow (+8% art power, +light radius; every 3rd point +1 max Flame). Each FIRST kindling of a new waylamp is free.
- **Gear**: weapon, garb, two charms. Rarity common/fine/rare/unique, at most 2 affixes, ~12 hand-placed uniques. Hob upgrades +1..+5 with
  wax + regional materials. Fewer, better drops; pity counter guarantees a rare within 12 elite/chest rolls.
- **Lantern**: wicks and lenses are found, earned from bosses, bought from Finch, or taught by moth shrines — never random-dropped.
- **Pip's bond**: grows by feeding honey treats and finding moth shrines → tricks (Spark revive, Fetch wax, Dazzle, Lullaby).
- Kill farming is capped: at most ~30% of your power can come from kills; the rest is exploration, story and craft.

## 9. Calm things to do (a full session without adrenaline)
- **Fallow Rise** (homestead): till plots, plant (tallowroot → lamp oil; glimmercap; saltwort → salt oil; honeythistle → pet treats;
  marrow squash → food); crops only grow inside lamp light; water; harvest. Build with the same grid: lamps, palisades, snares, spike
  traps, bolt-throwers, scarecrow, kennel, cooking pot, bed. Ring the **dusk bell** to invite a raid night (5 waves) when YOU want one.
- **Cooking** (3-slot pot): potency sums → tiers of buff meals. **Fishing** at pond/marsh/sea (bite timing). **Cards**: "Vigil" at the inn.
- **Pets**: befriend critters with their favourite food while your lantern is shuttered; train with short timing drills at Wren's grove;
  one familiar follows and fights; bouts at the Pit.
- **The Pit**: duels against AI duelists who play by player rules (dodge, parry, arts), couch PvP, online PvP.
- Mapping the vale, moth shrines, lore stones, bounties on the noticeboard.

## 10. Endgame
- **The Undertow**: beneath the Hollow, a tide of seeded 8–12 minute descents: generated floors, pick 1 of 3 **Embers** (run boons) per
  floor, a warden every 4th floor, depth record, rewards (uniques, rare lenses, cards). Permanent growth from it is capped (+20%).
- Bounties (named elites with modifiers), the Pit ladder, card champions, pet league, raid records, the ending you did not choose
  ("Second Vigil": replay the finale choice from the journal once all three leads are resolved).

## 11. Co-op
Couch: up to 4 on one screen; press a button on a spare controller to join/leave any time; camera follows the party centroid with a
soft tether (no zoom). Online: host shares a 5-letter room code; host owns the world; each Wick is saved on its own machine.
Shared: wax, keys, quest state, kindled lamps. Per-player: gear drops (instanced, coloured to the owner), health, loadout.
Downed Wicks are revived by a friend in 2 s; a downed player steers Pip meanwhile. The party travels through doors together.
Co-op verbs: Tether lens, Ward lens, Twin wick, oil + fire combos, one baits the Pallbearer while the other flanks.

## 12. Agent play
`window.gloamwick` (see AGENTS.md): text observation of what is on screen, timed virtual-pad actions, optional step-lock so a slow
thinker gets human-equivalent reactions. No state mutation. Story completion is announced in the title bar, the console and observe().
