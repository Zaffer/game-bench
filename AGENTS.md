# Brasswake

Brasswake is a static, real-time isometric adventure. Open `index.html` through an HTTP server. For local play, run `python3 -m http.server 8000 --bind 127.0.0.1` in this folder and open `http://localhost:8000/` in Chrome. No build or dependencies are required. A Pages deployment can serve this entire folder under a nested path.

## Playing as an agent

Read `window.brasswake.state()` in the page's JavaScript context. It returns the island, player position, objective, chapter step, nearby foes, special attack tells, cooldowns, points of interest, and current dialog title. Coordinates use a 1600 × 900 world plane, with positive Y toward the foreground. The agent interface uses the same movement constraints, skill costs, cooldowns, and interactions as player input.

- Call `brasswake.visit("dock")` to walk to a named point of interest and interact on arrival. Read valid IDs from `state().spots`.
- Call `brasswake.walkTo(x, y)` to walk to a reachable floor position. The engine clamps destinations to the island.
- Call `brasswake.use(n)` for action slots 1 through 5. Slot 1 slashes, 2 dodges along the last movement direction, 3 casts Arc, 4 drinks a tonic, and 5 commands Pip.
- Inspect `#modal [data-do]` for visible dialog choices. Activate the desired button with its ordinary click handler. A dialog pauses combat. Escape dismisses it.
- The journal opens with J. Its **Follow objective** button routes to the relevant place. Click a foe to pursue and automatically slash. Any manual movement or dodge cancels pursuit.

### Chapter route

1. At Aerie Landing, visit `dock`, take Mara's sky chart, and sail to the Reach. The nearby workshop offers permanent upgrades. Pip's HUD opens training and three companion instincts.
2. Clear the sentinels. Land close-range three-hit combos, conserve 10 aether for a dodge, and cast Arc during a telegraph. A slash recovers aether. Pip's call interrupts a nearby foe or restores 12 aether when out of range.
3. Visit `beacon`, choose one expedition blessing, and fight the Warden. Sidestep its impact circles. Interrupt its charged bolt with Arc or a companion call. Its core takes full damage during recovery.
4. Return home, visit `dock`, and welcome the convoy. **Continue adventuring** leaves the entire world available. Later expeditions vary sentinel formations and storm conditions. The chapter completion screen is reachable in one sitting.

M opens the world map anywhere. Mossfall Grove's `garden` supports planting, watering, harvesting, and brewing. A watered cutting is ready ten seconds after planting, including time away. The `cards` table deals three-round Windward matches, sells an extra card, and opens private duels. Build a defensive beacon coil at Aerie Landing's workshop to cover the nearby approach at the Reach.

### Controls

| Action | Keyboard | Standard controller |
| --- | --- | --- |
| Move | WASD or arrows | Left stick or D-pad |
| Slash | Hold 1 or Z | Hold X |
| Dodge | Space or 2 | B |
| Arc | Q or 3 | Y |
| Tonic | R or 4 | Left bumper |
| Pip | F or 5 | Right bumper |
| Interact | E | A |
| World map | M | Select |
| Pause | Esc | Start |
| Dialog selection | Arrows or Tab, then Enter | D-pad or stick, then A |
| Close dialog | Esc | B |

Touch supports a thumbstick, tap-to-walk, pursuit, selectable world labels, and five action buttons. The top bar provides fullscreen and the game menu. The menu's skyfarer log provides controller access to the journal, satchel, and companion screen.

Enable couch co-op under **Controls & co-op**. With one gamepad, the keyboard controls Wren and the pad controls Pip. With two gamepads, the first controls Wren and the second controls Pip. Pip's X button bites. Disconnecting restores companion AI.

**Private card duel** opens a WebRTC table. The host sends an invitation to the guest, the guest creates a reply, and the host pastes the reply and connects. Both peers seal a card before revealing it. The three-round result is computed independently on each device. Closing the table releases its connection. The Trystero 0.21.4 peer adapter is vendored in `assets/vendor`, with the data channel named `brasswake:windward`. It uses manual signaling and standard STUN discovery. Connectivity through restrictive NATs depends on the network.

## Persistence and hosting

- The game ID and branch are `brasswake`. Work only on this game. Never list, fetch, or read other game branches. Never pull or force-push.
- Save data lives in `brasswake:save` in local storage. It is a small, bounded JSON snapshot. The game saves at progression events, every three seconds during play, and on page hide. Encounters resume from saved foe positions and health. Defeat returns the player to safety with permanent progress.
- The service worker caches only the relative application file allowlist. It deletes only stale `brasswake:` caches. Preserve this namespace and relative manifest and worker scope.
- When shipping changed application files, update the precache list and its version in `sw.js`. Keep the full static payload below 10 MB and the save below 100 KB.
- Install using Chrome's install command, or **Install Brasswake** in the game menu when Chrome offers installation. The installed app requests fullscreen. **Save and exit** navigates to `/`.
- `screen1.jpg`, `screen2.jpg`, and `screen3.jpg` are 1280 × 720 captures from gameplay. Keep the HUD and capture from the live game.

## Art and attribution

The built-in image generator produced the following illustration set. The source briefs describe the intended compositions for future revisions.

| Files | Art direction |
| --- | --- |
| `assets/aerie.webp` | A sunlit isometric floating skyport with a copper dirigible, teal-roof workshop, domed observatory, open tiled plaza, and violet cloud sea. |
| `assets/reach.webp` | A ruined brass beacon and luminous crystal above a storm-lit open arena and a purple sunset. |
| `assets/grove.webp` | A cherry-blossom sky island with a walkable meadow, greenhouse, garden beds, and waterfall. |
| `assets/portrait.webp` | A cropped pixel portrait of a brown-haired skyfarer in brass goggles, red scarf, and teal jacket on mustard gold. |
| `assets/wren.png`, `mara.png`, `smith.png` | Three transparent isometric sprites of a cutlass-bearing explorer, silver-haired captain, and bearded engineer. |
| `assets/fox.png`, `drone.png`, `warden.png` | Three transparent sprites of a goggled fennec familiar, copper beetle sentinel, and armored storm golem with a cyan heart. |

The compass, HUD icons, navigation chart, particle effects, and synthesized sounds are game-native artwork. Silkscreen is distributed with its SIL Open Font License in `assets/font-license.txt`. The Trystero MIT license is in `assets/vendor/trystero-LICENSE.txt`.
