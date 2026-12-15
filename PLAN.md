# Emberwake Vale · The Hollow Bell

A drowned village rings a warning every evening. Its keeper nailed the echoes inside three living bells to spare her child. Free each voice by changing its landscape, learn what is calling from below the water, and decide who will bear the last sound. The shared journey ends at the submerged belfry. Hunting restless echoes continues after the ending.

## Production loop
1. Establish a live refuge, responsive input, procedural hand-pixelled artwork, terrain, camera and HUD. Inspect captures at desktop and phone sizes.
2. Add contiguous regions, enemy families with distinct telegraphs and counters, boss phases, chapter events, discoveries, angling, cooking, progression and persistent world aftermath. Simulate encounters and tune.
3. Connect couch and WebRTC play, gamepads, touch, menu navigation, audio, fullscreen and offline mode. Run two-client tests.
4. Test all paths through the shipped browser surface. Judge with evidence, record failures and iterate. Check frame times, storage, cache isolation, offline scope and package. Take three gameplay photos, rebuild and compare, commit and push.

## Scorecard fixed before testing
- 20 feel and tactics (input response, attack readability, counters, enemy variety)
- 20 world and presentation (scene detail, region identity, animated depth, sound)
- 20 chapter and growth (story resolution, meaningful decisions, side activities, continued play)
- 15 cooperation (shared-screen, peer play, recovery)
- 10 devices (keyboard, touch, controller, display range)
- 15 reliability (saves, PWA, package, regressions)

Use a separate Chrome test driver and conservative review for qualitative criteria. Target 90. Never count unobserved human preferences as verified tests.

## Technical notes
Poll standard pads each animation frame per [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API). Offer held attacks following [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/avoid-repeated-inputs-button-mashing-quick-time-events/). Use [RTCDataChannel](https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/createDataChannel) for authoritative host world updates. Verify manifest icons and display mode against [Chrome installation criteria](https://web.dev/articles/install-criteria).
