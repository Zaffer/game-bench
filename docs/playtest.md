# Operation Dustline playtest report

Two rounds on December 27, 2026 used the same independent AI judge. The judge started in an isolated context with a local URL and the player brief. It played frozen production builds using keyboard and mouse inputs in Chrome through Playwright. It used the visible interface, screenshots and recorded audio. It had no implementation notes, source code or access to internal game state. The second round started with a clean player profile and no list of changes. The judge did remember the first session.

The ratings are subjective. The rig used a SwiftShader software adapter. The judge held inputs between observations and used tactical pause to plan. These sessions cover playability and presentation. They cannot measure the reaction times, sustained enjoyment or hardware performance of a population of human players.

## First round · build `5ffcff1` · 8.2/10

The judge extracted from Black Relay on Regular with an MX-4 in 38 seconds, with 20 kills and 11,100 points. A Ghost Harbor run ended at the first uplink. A shotgun Survival run reached wave three with 24 kills and 10,000 points after taking Drum Magazine and Blast Pack. The judge voluntarily retried Iron Crown on Recruit and got the tank to 57% health. An SR-7 Copper Run attempt passed the first barrier.

The judge singled out the distinct weapon feel, fast upgrade decisions, readable enemy shots and sniper warnings, throwing frags over cover, and the satisfaction of destroying a relay with air support. Survival was the favorite. The judge also identified five concrete problems.

| Observation | Change made after the session |
| --- | --- |
| The helicopter could conceal a guard. The strike jet covered the player. | Repositioned the helicopter approach, widened the extraction view, added a visible winch pickup and faded aircraft surfaces near the operator. Tested projected clearance against the level boundaries. |
| A quick change of aim could redirect a grenade or airstrike after the button press. | Saved bearing and range at the instant of input. Added fast reversal tests for firing, throwing, rolling and air support. |
| Aiming across the screen while rolling could shift the view abruptly. | Limited camera lead in screen space, made it optional and honored reduced motion for initial settings. |
| The difficulty jump at Ghost Harbor and the tank encounter was steep. | Explained retained uplink progress earlier, changed the timing of counterattacks and tuned Recruit armor phases. A marked rear grille rewards flanking the tank. |
| Sustained gunfire buried impact sounds. | Shortened overlapping gun tails and separated the weapon transients from other effects. |

## Second round · build `3967016` · 9.0/10

The judge finished all six missions with the Viper on Recruit. The times below are the displayed whole seconds. The speed targets were different in this build.

| Mission | Time | Kills |
| --- | ---: | ---: |
| Black Relay | 0:21 | 15 |
| Ghost Harbor | 0:38 | 34 |
| Copper Run | 0:30 | 32 |
| Iron Crown | 0:21 | 16 |
| Lost Patrol | 0:36 | 40 |
| Midnight Rail | 0:26 | 15 |

The player earned 12 stars and three uniforms. Equipping a uniform and reloading preserved progress. Lost Patrol was the favorite because the rescued soldiers helped defend the landing zone. The judge recovered from 5 HP on Midnight Rail. Separate Black Relay attempts on Regular with the MX-4 and Veteran with the Viper ended in defeat. Veteran Survival ended in wave three with 28 kills and 15,375 points after picking Armor Plate and Wingman. The Viper range result was 11.96 seconds at 38% accuracy.

The judge reported that the helicopter no longer concealed enemies in any of the six extractions, the rapid aim changes behaved correctly, and the uplink tip and tank weak point helped. The judge preferred camera follow disabled and would return for Veteran stars and Survival upgrades. Neither session reported a crash or a progression blocker.

## Work following the second build

- **Readability.** Limited HUD fading to the region directly behind a threat or cursor. Kept the operator visible in smoke, fire and overlapping mortar warnings. Let falls, hit effects and aircraft finish their animations during pickup without advancing the recorded result.
- **Enemy spacing.** Improved how blocked groups move around walls and the extraction pad. In a scripted wall test, the mean count of nearby enemies within 1.15 m of a squadmate fell from 2.89 to 0.22. The extraction test went from 3.19 to 0.58.
- **Sound.** Added a centered hit confirmation and a momentary reduction in the gunfire channel. Grouped simultaneous shotgun pellet contacts into one cue.
- **Speed stars.** Tightened five targets and kept Lost Patrol at 37 seconds. Existing stars remain credited. The new times use both sessions and 1,440 simulated attempts across six maps, four guns, ten seeds and six combinations of difficulty and input behavior. Those pilots have level knowledge. Their times help find outliers and do not estimate human win rates.
- **Controls and review.** Added separate stick swaps, manual reload on touch, keyboard rebinding, controller calibration and trigger-only firing. Added a debrief replay with slow motion, individual ticks, a timeline and incoming damage direction.

The second rating applies to `3967016`. The judge did not score these later changes. Subsequent checks used automated browser play, simulation tests, screenshot comparisons and audio review. See the [verification guide](testing.md) for reproduction steps and limits.
