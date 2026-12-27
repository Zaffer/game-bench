# GOAL

Ship **DANGER CLOSE**, a browser twin-stick military shooter in Three.js on WebGPU, that a judge who knows
nothing about how it was made scores **90+/100** and prefers over every earlier build.
Work window: 5 hours from 2026-12-27 11:46 EST (ends 16:46). The clock ends the work, not a good score.

## Hard requirements
- Runs in the browser, no install, no build step, works from any sub-path.
- Three.js `WebGPURenderer` with the WebGPU backend doing real work (compute particles, storage-buffer rigs).
- An exit to site root `/` from the title screen and from pause.
- Keyboard + mouse and gamepad, both true twin-stick.
- All assets original (procedural); no code taken or read from the owner's other games.
- Commit as work lands.

## The hook
"Danger close" is the call made when you ask for fire on your own position. Here it is the scoring rule:
kills by explosives close to yourself pay the most and refund the support that made them.

## Rubric (100)
| Area | Pts | What full marks look like |
|---|---|---|
| Combat feel | 25 | Weapons differ in the hands, hits read instantly, dodging and reloading are decisions |
| Look | 20 | Coherent art direction, strong lighting and effects, each mission recognisable from one frame |
| Readability, controls, UX | 15 | Threats, objectives and own state are clear in the worst firefight; menus are finished |
| Content and variety | 15 | Missions that play differently, arsenal, progression, bosses, replay mode |
| Enemies | 10 | Distinct roles that combine, use cover, flank, telegraph |
| Audio | 5 | Everything has weight, music follows the fight |
| Stability and performance | 10 | No errors, no soft locks, 60 fps at 1080p on a mid GPU |

## Blind judge protocol
1. The build is copied, without git history, docs, tools or notes, to a neutral folder with a random name.
2. A fresh agent gets: a URL, a way to drive the browser, and the rubric. It is not told who made the game,
   that there are iterations, earlier scores, the target, or what changed.
3. It must play every mode it can reach and cite a captured frame or a log line for each deduction.
4. From round 2 it also gets a second build under a random letter and must say which it prefers and why.
5. Findings go to `JUDGE_LOG.md` verbatim in substance, including the ones I disagree with.
6. A new judge every round; no judge sees another's report.

## Outcome (work stopped 16:26)
90 was not reached. Final round 80, best round 82, best single score 84. The newer build won 21 of 27 blind comparisons.
Every hard requirement is met. Details in `JUDGE_LOG.md`.
