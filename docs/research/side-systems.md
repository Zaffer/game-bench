# Side systems: compact rulesets (cards, pet, farm/cook, lamp-defense, duels)

Numbers marked (ref) come from the sources below; (mem) are well-known reference values not re-verified in this pass; unmarked numbers are our proposed starting tunings, untested.

## 1. Card game "Wick & Shade" (target 2-3 min)
- Board: 3 lanes x 2 sides, 3 slots per side per lane. Win 2 of 3 lanes (ref: Queen's Blood wins by row totals; Snap is 3 locations / 6 turns / 12 cards (mem)).
- Deck 10 cards, no duplicates, hand 3, draw 1/turn. 5 rounds, both players commit 1 card face-down simultaneously, reveal together (removes waiting; AI "thinks" 400-700 ms max).
- Energy = round number (1..5). Cards: cost 1-5, power 1-9, one keyword max.
- Original hook: each lane has a Lamp state, Lit or Gloamed, flipping when total power difference in the lane crosses +/-4. Light cards get +2 in Lit lanes, Shade cards +2 in Gloamed lanes. Keywords: Kindle (light this lane), Snuff (gloam this lane), Moth (moves to the brightest lane at end of round), Ember (+1 per round survived).
- 24 cards total in the demo; cards are found in the world/won from NPCs (1 ante card, opponent's choice shown up front), never bought in bulk.
- AI: one-ply greedy over (card, lane) with an evaluation = lane-win count*10 + power margin, plus per-NPC personality weights (hoarder, lane-abandoner, lamp-flipper) and epsilon mistakes: 25% novice, 10% mid, 0% master. Give each NPC a signature deck, not better search. Never let the AI see the player's face-down card.

## 2. Mothling pet (compact Monster Rancher)
- 4 stats (Glow, Wing, Dust, Nerve), each 0-99. One "drill" per rest at a lamp: a 10-15 s rhythm/timing minigame; result Miss +1, OK +3, Great +5 (ref: MR failed drill always gives +1, so no result is a zero).
- Life-stage multiplier x0.5 larva / x1 adult (ref: MR 0.5C / 0.75C / 1C by stage). No lifespan or death; MR's stress >49/69 lifespan thresholds (ref) become a "Weary" state: after 3 drills without rest, gains halve and the pet refuses combat skills until fed.
- In combat the pet is autonomous with 1 player-triggered skill (cooldown 12 s) and cannot die: it is "doused" for 20 s. Diet determines evolution branch at total stats 60 and 150 (3 forms x 2 branches = 6 sprites).
- Pet battles: reuse stats in a 60 s auto-battle at the moth ring; player only calls 1 skill + 1 "rally". 5 ranked NPC opponents.

## 3. Farming/cooking
- Day = 12 real minutes. 6 crops, growth 1-3 in-game days (Stardew parsnip is 4 of a 28-day season (mem); we compress). Plot 3x4 = 12 tiles beside the home lamp; crops only grow inside lamp light radius, so lamp oil is the watering can.
- Cooking: pot takes up to 3 ingredients (ref: BotW max 5). Effect = dominant ingredient tag; potency = summed grades, tiers at 2/4/6; duration 60 s + 30 s per ingredient (ref: BotW +30 s each). 10% "perfect cook" adds one tier (ref: BotW crit gives a random bonus). Mixing two effect tags cancels to plain food (teaches rules without a recipe book). One buff active per player.

## 4. Lamp-defense nights
- Trigger is player-chosen (light the Great Lamp), never timer-forced. Build phase is untimed; night = 5 waves, 45-60 s each, 10 s lull, total 5-6 min.
- Budget per wave = 10 * wave * (1 + 0.5*(players-1)) threat points; wave 3 introduces a lamp-snuffer, wave 5 a miniboss from 2 directions (ref: They Are Billions final wave comes from all sides).
- Traps sit on the path and do not block (ref: Orcs Must Die), so no pathfinding recompute and no maze exploits. 6 buildables, cap 12 pieces.
- Gamepad build UX: hold LB opens radial (6 slots), ghost snaps to a 16 px grid tile in front of the character (no free cursor), RB rotates, A places, B refunds 100% during build phase, 50% at night. Show enemy path as fog tendrils before the night starts.

## 5. Duels and human-feeling AI duelists
- Best of 3, 60 s rounds, in a ring; gear normalized to a fixed stat band.
- AI perceives the world through a delay buffer: 14-16 frames at 60 fps (ref: 15 frames delay ~ average human; ~230 ms pro; ~265 ms = 16 frames baseline). Novice 22 frames, master 12. Reaction only to telegraphed moves; mixups must be guessed with a weighted prior.
- Adaptation: count the player's last 8 opener choices and bias counters up to 70%, never 100%. Add 5-10% execution drops, a stamina-panic habit, and taunt/hesitation idles.
- Keep input delay fixed (ref: For Honor removed randomized 0/33/66 ms delay because it felt inconsistent).

## Pitfalls
- Card AI that reads hidden information, or long AI think animations; matches over 3 minutes.
- Pet permadeath/lifespan and stat drills without a skill component (pure menu grind).
- Real-time crop timers that punish being away; cooking recipe lists that replace experimentation.
- Blocking towers (maze exploits, path recompute cost) and forced night timers interrupting story.
- Frame-perfect AI parries; randomized player input delay; scaling waves by enemy HP instead of composition.
- Rewards from side systems that become mandatory for main-path power.

## Sources
- https://www.gdcvault.com/play/1029024/Designing-MARVEL-SNAP
- https://developer.apple.com/news/?id=sosm2p7q
- https://gamespot.com/articles/final-fantasy-7-rebirths-queens-blood-card-game-takes-inspiration-from-marvel-snap-and-splatoon/1100-6521727/
- https://thenerdstash.com/complete-queens-blood-guide-for-final-fantasy-7-rebirth/
- https://mymonsterrancher.fandom.com/wiki/Training
- https://legendcup.com/faq-mra1-raising-info.php
- https://www.zeldadungeon.net/wiki/Cooking_in_Breath_of_the_Wild
- https://ludusnovus.net/2015/05/06/orcs-must-die-blocking-strategies/
- https://www.fandom.com/articles/they-are-billions-zombie-horde
- https://www.arxiv.org/pdf/1810.07286
- https://arxiv.org/pdf/1904.03821
- https://ki.infil.net/reaction.html
- https://www.ubisoft.com/en-us/game/for-honor/news-updates/4qgcoZf3m61lpWD8GlN4JO/input-delay-in-for-honor
