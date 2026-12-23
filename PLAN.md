# Wakefall • Chapter 01 • The Last Relay

A salvage crew hears a distress call from a planet evacuated eleven years ago. Track the signal through an automated quarantine, learn why it kept playing, then decide where to send the rescue ship. Each sortie should have a distinct pressure point. Cash in even after failing and bring the next idea straight back into combat.

## Targets and review

Score each dimension only from observable play, without credit for planned features. Aim for 90/100 overall. For a blind review, serve only dist to a fresh player, keep this plan and implementation out of view and give them no hints. Collect first impressions before explaining anything. Score each category from zero (absent) through half (works with visible friction) to full (polish comparable to a standout commercial release). Record failures before estimates. Human blind scores must be kept separate from automated checks.

- 25 flight feel, readable combat, performance, enemy responses and skill ceiling
- 20 distinctive art direction, motion, sound and interface craft
- 15 onboarding and parity across controller, keyboard, touch and screen shapes
- 15 mission variety, stakes, characters, payoff and postgame
- 15 build diversity, engineering loop, base activities and rewards
- 10 seamless local and network play, versus and cooperation

## Iterations

1. Title and input. Verify immediate recognition, legibility, quick start, pause, focus and exit on a clean profile.
2. Flight. Run fixed simulation ticks, interpolate effects, poll pads, keep pointer input current. Distinguish projectile color, trail, danger line, pickups and hurt feedback. Test enemy archetypes alone and in a crowd.
3. Progression. Alternate short flights with decisions about equipment, utility, salvage and crew. Test wins, losses, reloads, the last transmission and repeatable challenges.
4. Shared play. Share a battlefield and coordinate revivals. Test fairness of duels. Test room creation and loss of a peer.
5. Distribution. Exercise every menu, keyboard and touch in Chrome at narrow, wide and TV sizes. Check service worker, storage scope and total size. Repeat play, inspect, fix and replay after each major change.

## Design references

Use [MDN's rendering guidance](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) for cached sprites and layers. Introduce a threat before combining it with others, as discussed in [Designing smart, meaningful SHMUPs](https://www.gamedeveloper.com/design/designing-smart-meaningful-shmups). Give each crew member their own voice and reactions to progress, inspired by [the GDC session on dialogue](https://www.gdcvault.com/play/1026975/Breathing-Life-into-Greek-Myth). Keep milestones testable as in [OpenAI's long horizon workflow](https://developers.openai.com/blog/run-long-horizon-tasks-with-codex).
