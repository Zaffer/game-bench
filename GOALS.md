# WRECKLIGHT — Scored goals

Score each 0–10 against "what an acclaimed indie / AAA studio would ship as a vertical-slice demo".
Target: every line ≥ 8, weighted total ≥ 85/100. When reached, raise the bar (stretch list) — never stop before the deadline.
Self scores are mine; judge scores come from the blind judge sub-agent (dist/ only).

| # | Goal | Weight | How it is measured | Self | Judge |
|---|------|--------|--------------------|------|-------|
| 1 | Game feel & controls (latency, buffer, cancels, hitstop, juice) | 14 | input→motion same frame; frame time p99 < 16.7 ms; feel checklist | – | – |
| 2 | Combat depth (reaction + thinking, weapons, skills, statuses) | 12 | ≥4 movesets, ≥10 skills, ≥4 working interactions (wet/shock, oil/fire, lure, flank) | – | – |
| 3 | Enemy AI (non-beeline, roles, senses, ecology) | 8 | observable behaviours list verified in bot logs + video frames | – | – |
| 4 | Progression (worthwhile, no grind) | 9 | level ≈ every 5 min, ≥25 knacks, ≥8 uniques, upgrades; story never needs farming | – | – |
| 5 | Story & world (complete in ~1 h, not fetch quests, choice, diegetic) | 10 | bot completes story; 3 leads any order; 3 endings; storyComplete notice | – | – |
| 6 | Visuals (pixel art quality, cohesion, lighting, animation) | 12 | screenshot review at 3 aspect ratios; judge art score | – | – |
| 7 | Audio (SFX layering, music moods, ambience) | 5 | every action has sound; mood transitions | – | – |
| 8 | Co-op: couch + online | 10 | 2-pad local test; 2-tab online test (BroadcastChannel + WebRTC); revive; drop-in | – | – |
| 9 | Calm content & side systems (fishing, cards, pet, farm, defence) | 6 | each shipped system judged "complete", none half-done | – | – |
| 10 | Platform (controller, touch, ultrawide, TV, PWA, saves, agent API) | 8 | manifest/SW checks; 3 viewport screenshots; AGENTS.md walkthrough works | – | – |
| 11 | Stability & performance | 6 | zero console errors in 60-min bot run; dist < 20 MB; save < 500 kB | – | – |

## Hard requirements checklist (must all be ✔ at the end)
- [ ] dist/index.html entry, relative paths only, exit option → "/"
- [ ] dist/ < 20 MB; `bun install && bun run build` reproduces dist/ from clean clone; lockfile committed
- [ ] dist/game.json {id,title,tagline}; dist/AGENTS.md; screen1/2/3.jpg 1280×720
- [ ] manifest + service worker in dist/, relative scope; installable; fullscreen
- [ ] all storage keys/caches/channels prefixed `wrecklight:`; save only in localStorage < 500 kB, read on start
- [ ] controller support; mobile touch; ultrawide; TV
- [ ] WebRTC online multiplayer
- [ ] story completion is announced (screen, title, console, API)
- [ ] committed + pushed to `wrecklight` (never pull / force-push)

## Stretch list (after targets met)
- Twin hatchets weapon; second pet evolutions; more uniques; more Deeps modifiers; photo mode; accessibility options (shake/flash sliders, remap, colour-blind status icons); attract-mode autoplay on title.
