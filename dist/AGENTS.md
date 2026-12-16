# Brinewake

Run through a static HTTP server in Chrome. The title screen accepts Enter or controller A. Continue restores lasting progress at Gullhaven. Save data lives only in localStorage under brinewake:save and preferences under brinewake:options and custom controls under brinewake:keys. Use a fresh browser context for a new run.

## Playing
These are the default bindings. Settings → Controls shows current keys, allows changing either keyboard seat or gamepad actions, and provides stick dead zone and vibration options. Menu navigation always uses the default controls.
* WASD moves. Hold W+A or W+D to follow the upper isometric roads. J holds auto-aimed sword strikes and K fires lantern flares. Left and right mouse buttons aim manually. Space dashes in your travel direction, Q drinks a flask, E interacts. Release and tap strike as the warning flashes gold to interrupt it. Time a fresh strike to reflect a projectile. A held heavy finisher can block a bolt. M opens the sea chart, I the pack, Esc pauses. F toggles fullscreen. Use arrows and Enter to choose menu items.
* Controller left stick moves, right aims, X and Y strike and fire, B dashes, LB heals, A interacts, View opens the chart, D-pad up opens the pack, Start pauses. Extra controllers join with Start. Hold Enter in the field to add a second keyboard player. If the crew separates, the camera splits automatically until the players regroup. P2 opens their pack with O and chart with P. See Play Together for their other keys.
* On a touch display use the left thumbstick, sword, star, chevrons, flask and diamond buttons. Tap the on-screen prompt to interact.
* In Play Together choose Online crew to exchange a WebRTC invitation and reply with a friend. The host owns shared progression. Online play continues behind menus.

## Chapter route
Take either upper diagonal road out of the village. Keep following the path through the first island to the next. Hold J and use K to clear threats. Collect brass from fallen monsters and caches. Use the map to travel back between objectives and visit the forge just east of spawn. Each player can choose a charm in their pack. Rime chills. Ember flares shatter chilled foes and refund lantern charge to the ally who chilled them. Briar sword hits heal the wielder, and finishers heal nearby allies. The south pier offers fishing. Press E to cast and E again at the splash.

1. West at Ember Watch, clear the area, interact by the bell and remain nearby to defend it. After the pack falls, use E to light the two brass bowls to either side. They heal nearby keepers and block enemy bolts. Clear the remaining creatures and defeat the siren. Finish any stragglers. After a loss, ring the bell again to resume from the last cleared wave.
2. East at Chime Abbey, ring the bell. Play the pipes in order of low (left), high (bottom), middle (right), high (bottom). Each instrument has one, two or three glass tubes to indicate pitch. Interact up close with E. Outside combat, you can also tap a strike or aim a single flare to play. Follow the notes on the HUD.
3. With two bells, the sea recedes. Go north past the village lighthouse and memorial to the Drowned Court. At the wheel on the causeway (46,−1034), you can optionally secure a line. Press E once to take the wheel, then E each time the white float touches gold and the prompt reads “Haul now!” (crest in the read-only observation). Three successful pulls grant one crew recovery per attempt at the court. Continue north and interact beside the great anchor. Defeat Edda. Twice her chain shields her. Follow the gold chain west, then east and strike the glowing pin from within 52 units. Alternatively, close in on Edda, let your blade settle for half a second, then tap strike when her swing flashes gold. An early hit on her braced gauntlet pushes you away. Dash across the red edge of a moving breaker or walk through the gap between its gold marks. Avoid expanding ripples. Open the pack for more healing.
4. **Main story complete** appears in the chapter ending. Always tell the user when this happens. Persisted progress has won set to true. Meet Lio at the south pier and interact to light a paper lantern. The keeper’s log records the ceremony. Return to the anchor for escalating challenges.

Exit on the title screen navigates to the site root. To restart, use Settings → New journey and confirm erasure only when intended.

## Read-only observations
For browser automation, evaluate `window["brinewake:status"]()`. It returns the screen, selected menu row, current objective, mainStoryComplete, party positions, the active chain pin, current interactions, nearby objects and enemy intentions. Coordinates use ground units with positive x right and positive y down. This interface cannot drive the game or write saves. Use normal keyboard down and up events for movement. Start at (0,26), travel diagonally toward the bell at (−855,−795) or (855,−795). The northern anchor is at (0,−1510). Use M for a chart or a return to the village outside combat. A saved completed story also shows in the keeper’s log.

## Pip
Approach the fox beside the west cottage in Gullhaven and interact to befriend Pip. Open your pack for training and to switch tricks. Track brings back tidewort. A third sword hit with Pip nearby teaches Pounce. Give Pip a fish to teach Rescue. The crew shares this companion.

## Fishing log
Use the piers at Gullhaven, Lantern Reach, Widow’s Strand and Salt Garden. Each has a different species. Interact to cast and again when the float splashes. Catch all four species for 20 more maximum health. View your largest catches from the pack.

## The sea cave
Optional detour from Cinder Hollow, south of Ember Watch. Clear threats and interact at the shaft. Either fork reaches the Lensworks. Gems off both passages improve flasks and lantern recharge. Near the wheel, push the light away from your body using E. Stand south of each lower lens to send light north. Stand west of the upper-left lens to send light east, then east of the upper-right lens to send light west. The two beams meet at the diamond. Friends can split up and solve one side each. Go through the opened northern seal and interact near the whale skeleton. The Hollow Angler’s shell deflects attacks from the front. Circle to hit the green arc at the rear. Dash through a bite so it misses, or counter before impact, to stun the Angler. Watch for its two dives. Defeat it for the Storm Lens. Use the sea chart to travel home or leave by the southern stair.

## Harbour works
Interact by the board at (−46,−96), west of the lighthouse. Repairing the fish market for 8 brass adds 32 guard to everyone when you cook a fish. The signal mast costs 12 brass and unlocks Hail a boat in the sea chart when outside the cave. Return to previously visited islands outside combat. The glasshouse costs 10 brass. Visit it at (167,117) to choose an extra effect when you heal. Each player can choose their own.
