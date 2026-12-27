# Verification guide

The development environment used Bun 1.4.3, Playwright 1.66.1 and Google Chrome 159 on Linux. Run from the project root. The browser scripts use an installed Chrome channel, run headless on a local loopback address and close the browser and server when finished. No remote test service is needed. Use Bun for these scripts because several import TypeScript directly.

## Build and unit tests

```sh
bun install --frozen-lockfile
bun --bun run check
bun --bun run format:check
bun test
bun --bun run build
bun --bun run portable
```

The release check passed 96 tests in 21 files, including 5,905 assertions. Coverage includes fixed-step combat, cover and navigation, weapon balance, sight lines, assists, objectives, bosses, supplies, progression, old and malformed saves, input mappings, rendering geometry, radio priorities, haptics and replay determinism. TypeScript and formatting checks passed.

The static build emits a Vite size warning for the Three.js renderer and shader graph. It is a separate lazy chunk, approximately 836 kB before compression. The larger standalone HTML embeds its audio, images, type and engine. Expect about 13 MiB for that file.

## Production packages

```sh
bun tests/portable.mjs
DEFAULT_GPU=1 bun tests/portable.mjs
HOSTED=1 bun tests/menus.mjs
HOSTED=1 bun tests/graphics.mjs
HOSTED=1 bun tests/keys.mjs
HOSTED=1 bun tests/devices.mjs
HOSTED=1 bun tests/chart.mjs
HOSTED=1 bun tests/armory.mjs
HOSTED=1 bun tests/review.mjs
HOSTED=1 bun tests/privacy.mjs
```

By default the isolated browser harness opts into a SwiftShader software adapter to exercise WebGPU. This uses the real Three.js WebGPU backend. Those launch flags are confined to the test browser. With `DEFAULT_GPU=1` the harness leaves Chrome's graphics selection alone. Chrome selected WebGL 2 in that configuration on the test machine. On hardware with a suitable adapter both commands may choose WebGPU. In game, check **Settings → Renderer**.

The portable test opens a file URL with networking disabled, checks for external requests, verifies the two stages of audio loading, plays Iron Crown, equips a shotgun and starts Survival. The hosted checks mount the production bundle under `/games/dustline/`. Screenshots and transient reports go in `test-results/`.

The control tests inject touch contacts through Chrome and simulate a standard Gamepad API device. Coverage includes simultaneous movement and fire, secondary actions while firing, cancellation, disconnect, vibration calls, stick swaps, dead zone changes, manual trigger mode and keyboard swaps. Touch layouts run at 320×568, 390×844, 667×375, 844×390, 768×1024 and 1024×768. The privacy test injects rejected audio creation, gamepad access and storage access, then verifies deployment, input reset on blur, retained session settings and the temporary progress notice.

## Live frame timing

Run one case at a time with other browser workloads closed.

```sh
HOSTED=1 bun tests/frame-rate.mjs auto
HOSTED=1 bun tests/frame-rate.mjs performance
HOSTED=1 DEFAULT_GPU=1 bun tests/frame-rate.mjs auto
```

Each pass uses a 1280×720 viewport, walks toward the first enemies on Recruit, holds primary fire and measures 5.5 seconds of animation frame callbacks per map. The script saves the selected backend, 3D buffer size, frame rate, median and 95th-percentile frame intervals in `test-results/timing/`. Check `active` on each result before comparing. A death during a sample would include menu frames. These are short samples of the opening encounter, with a different battle seed on each deployment.

One release run in headless Chrome used CPU rendering. The averages below are frames per second for each encounter. The UI stayed at 1280×720. The scene was rendered at 1107×622 on WebGPU Auto, 909×511 on WebGPU Performance and 1107×622 on WebGL 2 Auto. There was no physical GPU in this environment. Treat these as observations from the test host.

| Mission | WebGPU Auto | WebGPU Performance | WebGL 2 Auto |
| --- | ---: | ---: | ---: |
| Black Relay | 33.0 | 38.9 | 59.3 |
| Ghost Harbor | 33.8 | 41.7 | 57.8 |
| Copper Run | 33.6 | 39.9 | 54.9 |
| Iron Crown | 31.5 | 38.2 | 56.2 |
| Lost Patrol | 31.9 | 38.1 | 55.8 |
| Midnight Rail | 32.5 | 37.5 | 57.8 |
| Last Stand | 33.7 | 40.1 | 56.0 |

## Development checks

These scripts start an isolated Vite server and use test-only inspection or scene setup.

```sh
bun tests/aim.mjs
bun tests/targeting.mjs
bun tests/scenes.mjs
HIGH=1 bun tests/scenes.mjs artillery-3 boarding-4 smoke49-3 train-5
bun tests/reports.mjs
bun tests/recovery.mjs
DOWNGRADE=1 bun tests/recovery.mjs
DEFAULT_GPU=1 bun tests/recovery.mjs
bun tests/range.mjs shotgun mouse
bun tests/range.mjs carbine keys
bun tests/range.mjs marksman pad
bun tests/range.mjs smg touch 320x568
bun tests/cycles.mjs 5
```

- **Visibility.** Scene fixtures exercise aircraft, armor, allied soldiers, a moving train, large explosions, overlapping mortar markers and HUD elements. Some checks measure pixels or layout. Other screenshots require visual review.
- **Device recovery.** The test damages a train car, holds fire, interrupts the renderer and checks that the game pauses with the correct combat state, then resumes without firing. WebGPU device destruction uses a simulated loss notification. The WebGL path uses the context loss extension. The downgrade case also removes access to the WebGPU adapter for the replacement renderer.
- **Records.** The report test constructs wins and losses to cover rare unlock combinations and all 18 stars. The browser replay test watches a real defeat, changes playback speed, seeks, checks several layouts and compares the report and storage before retrying.
- **Repeat deployment.** Each cycle visits the Armory before each of seven deployments. The script checks the mission, grenade count, input and pause transitions, then records JS memory after garbage collection. The development server also exposes Three.js resource counters. In a 35-deployment offline run, the median click-to-active time was 338 ms. After the first pass, 503–507 DOM nodes and 65 event listeners were recorded. This is a short stability check on one machine.

## Simulations and capture

```sh
bun tests/crowds.ts
bun tests/pacing.ts 10
bun tests/pacing.ts 10 terminal
bun tests/endurance.ts 20 4 recruit expert
REVIEW=1 bun tests/field.mjs marksman expert 2 2.7 5 5 recruit
REVIEW=1 bun tests/field.mjs smg expert 3 7.3 6 10 recruit
bun tests/capture.mjs 0 smg 0 8 recruit 2
```

The pacing script uses repeatable seeded controls and reports timing quantiles for successful extractions. The endurance script collects wave-by-wave measurements. In the four seeded Recruit trials above, all four expert pilots cleared wave 20. The field script connects an input pilot to the browser. Its arguments select weapon, pilot behavior, pilot ordinal, screenshot interval in seconds, map index, target extraction wave and difficulty. The simulation is live and the battle seed varies between deployments. In a live WebGPU test the Viper pilot cleared ten Recruit waves in 2:05, extracted with 150 HP, 140 kills and 92,963 points, then verified the final replay and retry. The pilot can inspect the whole level, so its results are separate from the [blind judge's playthroughs](playtest.md).

Capture advances the game frame callback and an offline Web Audio context at 30 frames per second. The arguments are campaign index, weapon, first second, end second, difficulty and pilot ordinal. The output folder contains numbered JPEGs, `clip.json` and stereo signed 16-bit little-endian audio at 48 kHz starting at mission time zero. For a nonzero first frame, align the audio at `first / fps`. The default music level is zero so an edit can use a continuous score. Set `MUSIC=0.56` to include the normal music level. The supplied preview is an edited montage of runs using this procedure with the game's own score. Its frame rate does not measure real-time performance.

## Remaining hardware checks

A physical GPU, mobile touchscreens and a physical controller were unavailable. On target hardware, check render latency, held input while rotating a phone, gamepad dead zones, vibration strength, Bluetooth audio delay and fullscreen behavior. The blind judge used keyboard and mouse in Chrome. Other browsers and long multi-hour Survival sessions remain unverified.
