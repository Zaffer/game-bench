# Enemy AI research (Gloamwick)

(S) = from a source; other numbers are starting values to tune. 60 Hz sim.

## Recommendations

**1. Central "stage manager" per player (Amalur "Belgian AI", not a plain kung-fu circle)**
- Each player carries 8 world-aligned slots (tic-tac-toe ring) plus two budgets: `gridCapacity` 12 and `attackCapacity` 10 (S).
- Enemy `gridWeight`: fodder 2, soldier 4, brute 8 (S: 4/8). Attack `attackWeight`: light 3, lunge 5, heavy/charge 6 (S).
- Three rings: attack ring (melee reach, ~1.5 tiles), approach ring (~3.5 tiles), outside. No slot = must leave the approach ring and stand *in front of an unoccupied slot* outside it. Flanking emerges for free (S).
- Slot is released the moment the attack launches; locked during the swing; the manager may steal a slot from an enemy outside the grid for one inside it (S). DOOM 2016: per-attack-type tokens, stolen by better-placed demons (S).
- Add cooldowns at three scopes: per attack, per enemy, global per attack type (S), e.g. no two AoE attacks within 2.5 s on the same player.
- Difficulty and co-op scale only the two capacities, never weights (S). Co-op: per-player capacity x0.8 with 2 players, x0.7 with 3-4.
- Ranged attacks spend from the same `attackCapacity`; off-screen enemies (outside the shared camera rect) may not start an attack, only reposition.

**2. Decision layer: HFSM, not behaviour trees/GOAP**
DOOM 2016: 16 archetypes on HFSMs (S). States: `Idle > Suspicious > Investigate > Combat{Approach, Circle, Windup, Strike, Recover} > Flee > Return`. Think at 6-10 Hz staggered by `entityId % N`; steer and animate every tick. Seeded RNG per enemy; host authoritative, clients replay state ids.

**3. Senses (diegetic: light is the stat)**
- Vision cone 110 deg, 9 tiles; x0.5 range if the target is in Gloam and unlit, x1.5 if carrying a lit lamp. Peripheral ring 2 tiles, 360 deg.
- LOS: Bresenham on tiles, once per think.
- Hearing: events with radius (footstep 3, sprint 6, combat 10, lamp ignite 12 tiles), halved per wall crossed.
- Awareness meter 0..1: fills in 0.6 s at close range, 1.5 s at max range; >0.5 Investigate last-known position for 6 s, 1.0 Combat. Alerted enemy alerts allies within 5 tiles after a 0.5 s bark.

**4. Morale**
Fodder flee when the pack leader dies or >50% of the pack died within 4 s; flee to allies or unlit Gloam, re-engage after 5 s. Lamp flare = fear for 2 s. Never flee below 15% HP alone (chase tedium).

**5. Telegraphs**
- Windup: fodder 350-450 ms, heavy 600-800 ms, boss slam 900-1200 ms; never below 250 ms. Recovery >= windup for heavy attacks = punish window.
- Three channels: pose held >= 6 frames, ground decal filling to the hit frame, audio pitch per attack class.
- Attack direction locks at 70% of windup.

**6. Archetypes: one question each**
| Type | Question asked | Rule |
|---|---|---|
| Shielded | "get behind me" | frontal 120 deg blocks; staggered by heavy or lamp flash |
| Kiter | "close the gap" | holds 5-7 tiles, backpedals under 4, panics if cornered |
| Charger | "sidestep" | 700 ms windup, 8-tile line, 1.2 s wall-stun |
| Burrower | "watch the ground" | surfaces 600 ms after a dust decal, avoids lit tiles |
| Summoner | "priority target" | 2 s channel, max 3 adds, interruptible |
| Support | "break the link" | visible tether, 6-tile range, heals 5%/s |
Mix at most 3 types per encounter; introduce each alone first.

**7. Bosses**
2-3 phases at 66%/33% HP; each adds one move and re-times one, never replaces the kit. 4-6 moves per phase, chosen by range band, no immediate repeat. Fixed 1.5-2 s vulnerability after the signature move. Co-op: HP x(1 + 0.6 per extra player), target switches on a 4 s timer plus threat, never mid-windup.

**8. Pathfinding and steering**
- One BFS distance field per player, radius-capped at 24 tiles, rebuilt only when the player changes tile; enemies step to the lowest neighbour (S). Uint16Array.
- Weighted variant (Dijkstra) only for light-averse enemies (lit tile cost +4).
- A* only for off-field goals (flee, patrol, investigate): budget 2 searches/frame, 400 node expansions each, queue the rest.
- Steering: seek slot + separation (radius 0.6 tile, weight 1.5) + wall slide. Spatial hash with 2-tile cells. No RVO.

## Pitfalls
- Slot-less enemies must circle/taunt, not stand still.
- Enemies remembering slot assignments: re-query every think (S).
- Ranged enemies need a desired-range band, not the flow-field minimum.
- Scaling HP/damage instead of capacities makes fights longer, not smarter.
- Per-enemy `Math.random()` breaks online determinism.

## Sources
- https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter28_Beyond_the_Kung-Fu_Circle_A_Flexible_System_for_Managing_NPC_Attacks.pdf
- https://www.gamedeveloper.com/design/cyber-demons-the-ai-of-doom-2016-
- https://www.redblobgames.com/pathfinding/tower-defense/
- https://www.gamedeveloper.com/design/enemy-attacks-and-telegraphing
