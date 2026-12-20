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
