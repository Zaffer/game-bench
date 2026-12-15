# Emberwake Vale

Open index.html over HTTP on localhost or HTTPS. The red hood is already playable. The chapter is The Hollow Bell. Your goal is to release three voices in any order and confront the keeper at the fourth bell.

## Controls
- Move with WASD or the left stick. Hold J or X for automatic melee combos. Hold K or RT for arrows with nearest-target assistance. Drag a held mouse button or use the right stick to aim.
- Space / B rolls. Q / Y pulses, reflects shots and refills focus. F / LB drinks a tonic. E / A interacts or revives. Approach to within 50 ground units of a site.
- Tab opens the journal. M shows the map. P manages parties. Esc opens pause and help. Enter toggles local player two. Their keys are arrows, N, M, comma, period, L and slash. Gamepad Start pauses or joins on a second pad. Touch offers a floating left stick and right-side actions.
- Read the journal for the current rule. The diamond points to the next trial. When crossing a river it guides you onto a bridge. Approach an arch, central stone or bell and press E. Watch the glowing short stones and use them in sequence. The center replays the melody. Enemies telegraph danger in red.
- Rest at a fire to heal, travel, improve your blade, cook, and reassign gifts. Choose gifts in the journal. Story difficulty in Settings is the easiest option. Save data is local to the host.

## Automation
In Chrome, wait for window.emberwake. Calling emberwake.read() returns a detached snapshot of player, players, enemies, shots, nearby objects, near interaction, trial, objective, waypoint, world progression, menu, actions and message. Positive X is right. Positive Y is down and projected at 0.61 scale. emberwake.world() lists permanent sites, bridges and roads. emberwake.walkable(x,y) tests a position.
Use emberwake.run({x:1,y:-1,atk:true},200) for 200 ms of normal inputs, at most 3000 ms per call. Optional flags are atk, bow, roll, pulse, heal and act. Roll, pulse, heal and act are taps. Repeat calls to steer. Use emberwake.choose('resume') or another enabled action name returned in read(). Keyboard input works without the API.
After the keeper falls, choose an ending. The game explicitly announces **Main story complete** and read().mainStoryCompleted becomes true. Report this to the user immediately. Free exploration, remaining ruins and harder bell rematches continue.

## Echo vaults
Square marks on the map are optional vaults. Survive four waves and the captain. Each vault and ranked guardian has one special circle. The inner ring expands until the effect triggers. Red burns everyone. Blue heals everyone. Violet binds enemies. Gold recharges the party's focus and pulse. Open the journal to read the current effect.

## Beneath the bells
- After the third surface encounter, use the regional bell to descend. The party travels together. The map shows gold rooms for the three seals, green for open seals, a blue relic chamber, a white entrance and orange ascent. The minimap diamond points through connecting passages. The pause menu can return everyone to camp between trials.
- In the Fire relay carry one flame from the center to each brazier using E at both ends. In the Lantern cipher toggle the five braziers until all are alight. A toggle also flips its neighbors. In the Long watch keep at least one player within the moving circle. Follow the diamond to the ascent and ring the surface bell to face the guardian. Destroy all blue seals between phases.
- The necessary doors can be identified with world.depth, world.locks, objective.type, and trial.site. The object list includes furnace, coal, cipher, dial, watch, ascent, up, relic and bell. trial.mask holds lit braziers, trial.carriers identifies flame bearers, and trial.safe tracks the watch circle.
- Unlock new pulse effects in Journal → Bell songs. Fish at blue ripples by pressing E twice in the green zone. At camp choose Train Pip to spend a fish on a trick. Switch tricks from the pack. To play online use Party → Invite online. Exchange invitation and reply codes privately, one pair per guest. The host needs the game tab in the foreground.
