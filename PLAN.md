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

## Distribution and artwork

Serve the static dist directory directly. There is no dependency install or build step. Run `bun test` for simulation checks. The six ES modules under dist/rtc are the torrent transport subset of Trystero 0.21.4 with a game-specific data channel label. Rajdhani and Inter ship with their licenses.

The built-in image generator created the artwork under dist/art. The prompt set used these art directions.

- cover.webp — Create an ultra-wide, full bleed illustration of a banking ivory and vermilion starfighter racing over a blue planet. Reserve dark blue space on the left for a menu. Give the craft a glistening dark turquoise cockpit, strongly foreshortened silhouette and twin molten ion trails. Use sharp sci-fi illustration and hand-painted animation background detail.
- flotilla.webp — A transparent three-by-three top-down sprite sheet. Include an ivory interceptor, red blade drone, purple sniper, yellow tank, red reactor battleship, turquoise cargo shuttle and three basalt asteroids. Point the ships straight up. The two application icons use the interceptor.
- orbit.webp — Low orbit over a sapphire planet at night. A cyan atmospheric rim, warm sunrise on the left, faint teal and purple gas, distant moon and a dark center.
- hangar.webp — A steel orbital repair bay in rich navy shadows. A mechanic and small service robot stand beside a white fighter with red stripes in the warm light pouring in from the right.
- crew.webp — A horizontal triptych of character portraits with crisp painted cel shading. Illustrate an auburn-haired captain, a graying mechanic with work goggles and an ivory robot with blue eyes.
- graveyard.webp — A cruiser torn in two across a field of dark stellar dust. Exposed steel spines, broken hull plates, occasional amber emergency lights.
- eclipse.webp — An enormous eclipsed planet at the right edge, a fine glowing orange arc, wisps of copper gas, dark ring megastructure and a sprinkling of asteroids.
- homecoming.webp — Paint two adult sisters hugging at an orbital dock at dawn after a long separation. Put the embracing family in warm light on the right, with a little ivory service robot, tired evacuees and a shuttle beyond them.

## Playtest notes

- The first desktop capture showed controls overlapping Exit. Removed the transform that made the footer follow the title. Adjusted portrait contrast, cockpit labels and phone sticks. Automated Chrome layout checks subsequently found no overlapping buttons across 11 screens at 6 sizes from 375 × 667 to 2560 × 1080.
- Stationary assisted fire initially cleared most encounters. Added targeted orbital strikes, charge lanes, mid-flight refits and more waves. In the repeated simulation, a stationary ship with upgraded armor and guns no longer cleared missions 5–9. Mobile pilots can use the same aim assist.
- Corrected a degrees conversion in the relay puzzle. Added visual indicators for objectives left after the shooting stops.
- Two accelerated Chrome runs used Story difficulty, auto fire and keyboard movement through all nine sorties. Both ledger choices reached the completion notice. Checked the replay log, Ace option and patrol launch. Exercised pausing, resuming and disconnecting, and checked offline reload and persistent settings. Ran a gamepad mock and simulated multitouch. Physical devices have not been tested.
- Verified a four-pilot WebRTC flight locally and a pilot departure. A WebTorrent relay refused a connection. Removed that relay and tested the optional invitation exchange in isolated Chrome sessions through a duel victory. Internet matchmaking and NAT traversal remain unverified.
- Confirmed three puzzle levels and increasing rewards in Chrome. Tested the four-player room after disconnect handling changed. The remaining three pilots stayed linked. Confirmed fullscreen and offline couch play.
- Developer assessment against the initial targets is 21/25 for flight, 17/20 presentation, 12/15 input and access, 11/15 story and missions, 11/15 engineering and 7/10 multiplayer, totaling 79/100. Biggest remaining uncertainties are physical device feel and network reliability. These are internal estimates. No independent human score has been collected.
