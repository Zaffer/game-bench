# Blind judge log

## Round 1 — 08:15 snapshot — **64 / 100**
Scores: feel 6.5 · combat 6.5 · AI 6.5 · progression 6 · story 6 · visuals 7.5 · audio 5 (unverified) · co-op 7 · side content 4.5 · platform 6 · stability 7.5.

Top problems (judge's ranking) and status:
1. Touch controls never appear on phone → FIXED 08:24 (coarse-pointer seat + touchstart activates), re-verify.
2. Story too fast and thinly told (one-line barks; Captain dies in 30 s) → TODO: scene system, mandatory 3rd lead, Hale/Reeve confrontation.
3. Combat has no stakes (bot face-tanks bosses on flasks; death costs nothing) → TODO: boss damage up, phases, brass dropped on death.
4. Opening fight is a slog (oar does 4 to a 49-HP crab from the front; every hit stuns; heavy charge interrupted) → TODO: softer tutorial crabs, stun threshold, poise while charging.
5. Tidelines card table cannot be opened → cards agent still working (placeholder in snapshot).
6. E = next tab AND select (unslots skills) → FIXED 08:27.
7. "New voyage" wipes the save with no confirm → TODO.
8. Bosses mechanically thin apart from the Undertow (boss state bug was already fixed 08:02; Captain needs authored patterns) → TODO.
9. Fishing is a text panel with raw markup, no float, spot on dry sand → markup FIXED; TODO bobber + water gating.
10. Loot/economy sparse (coat + hat empty at credits; 643 brass unspent) → TODO smart loot, story gear gifts, shop icons.
11. Overlapping on-screen text (boss messages vs banners) → TODO single slot.
12. No body collision / player overlaps wreck props → TODO hull footprints.
13. Tutorial hints replay on every Continue → TODO persist.
14. Title-screen z-order (focused button over dialogs), clipped settings row → TODO.
15. Endgame is a list, not a pull; Ring menu stays open (Enter re-triggers interact) → TODO clear input edges on menu close; relic rewards added 08:36.
Other bugs: host panel "crew aboard · crew aboard: 2"; clipped skill labels (now icons); stale prompt after epilogue; relay console noise; journal playtime is wall-clock.
Best things to protect: the tide, art direction, co-op plumbing, premise + endings, technical polish/agent API.
