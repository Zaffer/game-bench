# Progression, Rewards and Co-op Session Design (Gloamwick)

Numbers marked **[src]** are from the cited sources; the rest are starting values to tune in playtest.

## 1. Recommendations

### Loot and affixes
- **Few drops, each readable.** D3 launched on "loot fountains" and reversed in Loot 2.0 to "less frequent, but better" [src]; PoE2 leans on rarity over quantity to avoid item spam [src]. Target 1 equippable per ~60-90 s of combat, max 3 item slots (lamp, tool/weapon, charm).
- **Max 2 affixes per item, 3 tiers each, about 20 affixes total.** Every affix must change a decision (e.g. "lamp flare stuns Gloam-touched 0.5 s"), not add +3%. No flat stat sticks below +15%.
- **Hand-placed uniques (about 12) are the chase**, one per landmark/boss, never random (Elden Ring/Morrowind model). Random drops fill, uniques define builds.
- **Bad-luck protection:** PoE2 had to patch in "unlucky drop protection" after launch complaints [src]. Use a pity counter: rare-drop chance +5 pts per elite kill without one, reset on drop; guarantee one upgrade per boss.
- **Light smart loot:** 70% of drops roll for a slot/build a present player uses (D3 smart loot is class-aware but ignores equipped gear [src]); 30% off-build to invite experiments.

### Exploration-driven power
- **Power comes from places, not kill counts.** Lamp shrines: 12 in the valley, each gives 1 "Wick ember"; 3 embers = +1 heart or +1 stamina pip (BotW 4-orb choice, scaled down). Total XP-like growth from kills: at most 30% of power.
- **Sightline rule:** from any lit lamp, at least 2 unvisited points of interest must be visible. BotW's triangle rule: obstacles of varying size occlude, then reveal, and pull the eye to their tip [src]. In iso, use tall lamp-posts/ruins poking above fog as the "tips".
- **Level-up cadence:** first level within 3 min, then every 6-8 min; 8-10 levels in the 1-hour chapter. Each level gives a choice of 1 of 3, no passive-only levels.

### Use-based skills (Morrowind) without the pitfalls
- Award skill XP **per distinct success against a threat at or above your tier**, with diminishing returns per target (0 XP after 3 repeats on the same enemy). Cap at 5 ranks; ranks unlock a verb/modifier, not a number. Never tie character level to skill gains (Oblivion's efficient-levelling trap).

### Endgame loop (small game)
- **"Gloam Descent":** 8-12 min seeded runs, 3 rooms + boss, pick 1 of 3 boons after each room. Three orthogonal meta axes like Hades (variety unlocks, opt-in difficulty, narrative) [src]: (a) boons added to pool, (b) "Snuffed Lamp" modifiers, each +1 heat for +15% reward, (c) a new NPC line/lore beat **every run, win or lose**.
- Meta currency buys **options, not raw stats**; cap permanent stat growth at +20% so run 30 is still about skill.

### Couch co-op (shared screen, 480x270)
- **Camera:** target = centroid of living players; no zoom below integer scale. Soft tether at 85% of viewport half-extents (movement toward the edge scales to 0 over the last 24 px); if blocked >1.5 s or out of combat >3 s, offer hold-to-warp to the leader. Off-screen arrows for online peers. Never let one player drag another.
- **Revive:** downed player becomes a guttering lamp; ally stands within 24 px for 2.0 s (not interrupted by movement, interrupted by damage). Auto-revive after 12 s at 30% HP if not swarmed (Vampire Survivors coffin model [src]); +4 s per extra down in the same fight. Wipe only when all are down at once. Downed players keep a verb (mothling control: ping, small stun) so nobody watches.
- **Scaling:** D2 1.10+ uses HP x (n+1)/2, i.e. +50% per extra player, and XP likewise [src]; D3 removed co-op **damage** scaling and kept HP scaling [src]. Use HP x (1 + 0.5(n-1)) on elites/bosses, +25%/player on trash, plus +1 enemy per 2 extra players. Never scale enemy damage. Rescale on join/leave at next encounter only.
- **Loot:** instanced per player for gear (each sees their own drop, tradeable by dropping on the ground); shared pool for currency, keys, embers, quest state. Level-up choices resolve simultaneously per player with a 15 s timer, not in turns.
- **Drop-in/out:** any time, at a lit lamp or beside the leader; joiner gets level = party average minus 1 and a starter kit.

### Novice + expert together
- **Per-player assists**, set on the join screen, no achievement lock: "Steady Flame" = 20% damage resist, +2% per down, cap 80% (Hades God Mode numbers [src]); aim assist cone 25 degrees; auto-pickup. Resist persists if toggled [src].
- **Layered depth:** one-button attack works; perfect-dodge (6-frame window), lamp-parry and cancel windows are never tutorialised by text, only by enemy tells and an optional training dummy.
- Expert opt-in: per-player Snuffed Lamp modifiers so a strong player self-handicaps beside a novice.

## 2. Pitfalls
- Loot fountains at 480x270: unreadable and devalues drops.
- Smart loot at 100%: kills build experimentation and trading.
- Scaling enemy damage with player count: novices get one-shot (D3 hotfixed this out [src]).
- Turn-based level-up menus in co-op: 4 players = 75% of the time waiting.
- Level-scaled world: PC Gamer found D4 co-op trivialised by per-player scaling [src]; keep fixed regional danger instead.
- Revive requiring a long trek, or permadeath for the downed player's session.
- Use-based skills that reward repetition (jump-spam) or punish "wrong" levelling.
- Meta progression as a stat tax that gates the first clear.
- Camera zoom-out to fit players: breaks integer pixel scale.

## 3. Sources
- https://diablo2.diablowiki.net/Player_Settings
- https://classic.battle.net/diablo2exp/monsters/basics.shtml
- https://www.pcgamer.com/diablo-3-hotfix-removes-monster-damage-boost-in-co-op-inferno-teams-breathe-sigh-of-relief
- https://di.diablowiki.net/Loot_2.0
- https://www.pcgamer.com/diablo-3s-lead-producer-talks-patch-2-0-community-feedback-and-balancing-the-game
- https://www.gamesradar.com/games/action-rpg/path-of-exile-2-devs-know-the-action-rpg-is-not-rewarding-enough-so-a-patch-is-making-rare-monsters-less-stingy-and-introducing-unlucky-drop-protection-for-the-truly-unfortunate
- https://inverse.com/gaming/hades-god-mode-interview
- https://saschb2b.github.io/game-mechanics/games/hades/meta-progression
- https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399 (CEDEC 2017 BotW field design, translated)
- https://news.xbox.com/en-us/2023/07/11/vampire-survivors-couch-co-op-mode/
- https://gamedeveloper.com/design/co-op-revive-mechanics
- https://pcgamer.com/is-it-just-me-or-does-co-op-make-diablo-4-feel-way-too-easy
