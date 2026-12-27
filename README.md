# Operation Dustline

A single-player military twin-stick shooter for the browser. Move independently of your aim, break cover with grenades, line up airstrikes and make it to the helicopter. Six short missions, a timed firing range and endless Survival share the same weapons and movement.

![Operation Dustline key art](public/art/dustline.png)

## Play

Open **Operation Dustline.html** from the release folder in a desktop browser, or start the development server from the project root.

```sh
bun install --frozen-lockfile
bun --bun run dev --host 127.0.0.1
```

Open the local URL printed by Vite. With npm, use `npm install` and `npm run dev`. The checked-in lockfile uses Bun. The game needs JavaScript and a browser capable of WebGPU or WebGL 2. No account, API keys or remote assets are required.

**Deploy** starts Black Relay or returns to the last selected campaign mission. **Missions** opens every map and the difficulty selector. Start with Recruit and the Viper for a forgiving first run. Regular is the default. Veteran awards 50% more points. Select **Armory** to pick a weapon, try it on 16 steel targets or inspect your uniform. The range clock starts on the first shot.

## Controls

| Action | Keyboard and mouse | Standard controller | Touch |
| --- | --- | --- | --- |
| Move | W A S D | Left stick | Drag on the left |
| Aim and fire | Mouse and left button, or hold arrow keys | Right stick | Drag on the right |
| Roll | Space or left Shift | LB or A | Double chevron |
| Quick grenade | Right button, G or E | RB | Tap grenade |
| Aim grenade | Point at landing spot and throw | Hold LT and tilt aiming stick | Drag from grenade |
| Airstrike | Q | Y | Tap or drag jet |
| Reload | R | X | Tap ammo |
| Pause and tactical map | Esc, M or P | Start, View or B | Pause button |
| Navigate menus | Arrows and Enter, Esc to return | D-pad and A, B to return | Tap |

- **Controls → Keyboard** lets you select a key and replace it. Assigning an occupied key exchanges the two actions. Esc cancels an edit. Secondary shortcuts yield to your bindings. Key labels use physical US keyboard positions.
- **Controls → Controller** shows the raw deflection of each stick. Increase the dead zone if the resting reading causes drift. Turn off **Fire on aim** to aim with the stick and shoot with RT. Swap sticks separately for touch and controller. The physical left stick and D-pad still navigate menus.
- With touch or LT, release to throw. Move the stick or finger back to the center after aiming to cancel. Stick aim assist can be disabled in Settings. Empty magazines reload automatically.
- Seven kills charge an airstrike. Aim along a group of enemies when calling it in. Frags clear cover without injuring you. Red barrels can hurt you. Roll through fire and watch for laser sights and shrinking mortar rings.
- Pause and click or tap the map to draw a route around obstacles. With keys or controller, choose **Plot route**, move the marker and confirm. The line guides you while you retain control.

## Campaign

Each extraction can earn three stars. Finish the mission, beat the speed target and finish on Veteran. You can earn the stars on different attempts. The speed clock includes the landing zone defense. The report shows that attempt's stars and the mission list shows your accumulated stars.

| Mission | Objective | Finish under |
| --- | --- | --- |
| Black Relay | Destroy both satellite relays | 0:25 |
| Ghost Harbor | Hold both uplinks for eight seconds each. Progress stays when you leave a ring | 0:38 |
| Copper Run | Stay close to the convoy and break both roadblocks | 0:30 |
| Iron Crown | Destroy the tank. Its yellow rear grille takes double damage | 0:26 |
| Lost Patrol | Revive two riflemen, then defend the pad with them for ten seconds | 0:37 |
| Midnight Rail | Disable three guns on the moving train. Gun B calls artillery | 0:34 |

In **Survival**, defend the flight deck and choose an upgrade between waves. A tank arrives every fifth wave. After defeating it, choose extraction or risk another set of waves. Cleared waves are recorded even if you fall later. Your upgrades last for the run.

Uniforms change appearance only. Canopy unlocks on the first extraction, Frost at six campaign stars, Aviator at five cleared Survival waves, Nightfall after clearing every campaign mission, and Honor Guard at 18 stars.

## Review a run

Choose **Replay** after a mission or Survival run to watch the last eight seconds. Scrub along the timeline to inspect kills, incoming hits, remaining health and the direction of the last attack. Space or A toggles playback. Left and right seek half a second, up and down change speed, comma and period step individual simulation ticks, and R restarts playback. Esc or B returns to the report. Watching a replay cannot change your result.

Records, settings, bindings, equipment and uniform progress use browser storage under `dustline.v1`. A different browser, origin or offline file location can have a separate profile. If the menu shows **Session only**, browser storage is unavailable. You can keep playing, but reloading loses your changes. Replays and active battles stay in memory only.

## Graphics and distribution

Three.js uses `WebGPURenderer` and reports the active backend in **Settings**. For hosted WebGPU, serve from localhost or HTTPS in a browser with a suitable adapter. Three.js can fall back to WebGL 2. Auto chooses quality based on adapter and input device. Performance reduces scene resolution and uses simplified shadows. High requests multisampling and a 2048-pixel shadow map. Quality changes take effect at the next deployment. The interface is rendered separately. Camera motion, radio captions, audio channels, vibration and aim assistance have independent settings.

```sh
bun --bun run build
bun --bun run preview
bun --bun run portable
```

- Serve the contents of `dist/` as a static site. Relative asset paths support hosting in a subdirectory.
- The portable command generates `release/Operation Dustline.html` with the game, graphics, fonts, music, sound effects and notices embedded. This version can be opened directly from disk. Generated packages and test captures stay outside Git.
- See the [playtest report](docs/playtest.md), [test guide](docs/testing.md), [key art prompt](docs/art.md) and [third-party notices](public/THIRD-PARTY-NOTICES.txt).

## Project layout

The 120 Hz simulation lives in `src/game/`. It owns collisions, navigation, combat, objectives, waves and replay snapshots. `src/view/` builds the Three.js world, rigs, animated vehicles, effects and materials. `src/ui/` contains the menus, HUD, tactical chart and replay controls. `src/main.ts` coordinates input, rendering, pause, audio and recovery after a graphics device failure. The renderer can animate an extraction after the simulation has recorded the result.

The environments, characters, equipment and vehicles are built in code. Mission card pictures and uniform portraits come from those models. The illustrated menu uses original generated key art. The two original scores, effects and radio recordings are local assets, mixed with procedural effects in Web Audio.
