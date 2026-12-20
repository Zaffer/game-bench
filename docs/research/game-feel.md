# Game feel: starting numbers for Gloamwick combat

Sim tick assumed 60 Hz fixed (1f = 16.7 ms). Tags: **[S]** = from a cited source, **[D]** = our starting default (inferred from sources/genre norms, not verified frame data; tune by playtest). Search found no primary frame data for Hades, Dead Cells or HLD.

## Recommendations

**Input and latency**
- Sample input at the top of every sim tick; poll `navigator.getGamepads()` each rAF (no gamepad events for buttons). Keyboard via `keydown`/`keyup` state table using `event.code`.
- Buffer attack/dodge/skill presses for **150 ms (9f)** [D]; newest press wins, buffer cleared on hit-stun. Hades II players report a ~500 ms buffer firing unwanted actions [S] - stay well under 200 ms.
- Fire actions on button **press**, never release: Elden Ring's roll-on-release adds 1-4 frames of lag [S]. Sprint/dodge on one button must be press=dodge, hold=sprint after.
- Dodge i-frames start on frame 1 of the dodge. Hades II drew complaints for delaying dash *movement*; Elden Ring for i-frames starting late in the roll [S].

**Dodge roll** [D unless noted]
- Total 20f (333 ms): i-frames f1-12 (200 ms), recovery f13-20 (vulnerable, cancellable into attack from f16). Distance ~3 tiles. Reference: Elden Ring light/medium roll reported as 13 i-frames + 8 recovery at 30 fps (= 433 ms invulnerable), single unverified source [S] - ours is deliberately shorter because top-down reads faster.
- Cooldown 0; gate with stamina (2-3 rolls) instead, so novices can panic-roll once and experts chain.

**Attack frame data** (player) [D]
- Light: 4f anticipation / 3f active / 10f recovery; cancel into dodge from first recovery frame, into next combo hit from recovery f5.
- Heavy: 14f / 4f / 18f; dodge-cancel only after active ends (commitment is the cost).
- Dodge never cancels anticipation of a heavy; always cancels a light.
- Enemies: anticipation >= 24f (400 ms) for normal attacks, >= 40f for lethal ones, with a distinct silhouette pose and audio cue; lamp-flare telegraph at the last 8f.

**Hit-stop**
- Freeze attacker and victim only, not the world [S] - essential in 4-player co-op; never a global pause.
- Light 3f (50 ms), heavy 7f (117 ms), kill/crit 10f (167 ms), player-hurt 6f [D]. Published ranges: light 2-4f, medium 4-8f, heavy 6-12f at 60 fps [S]; SFV uses 8/12/15f, DMC5 only on heavies, God of War on every hit [S].
- Cap cumulative hit-stop per attacker at ~10f per swing for multi-target cleaves. Victim sprite shakes +-1 px and flashes white for 2f during the stop.
- Online: hit-stop is local-cosmetic (animation clock only), never in the synced sim.

**Screen shake / camera**
- Trauma model (Eiserloh, GDC 2016): trauma in 0..1, added per event, linear decay, shake = trauma^2 [S]; drive offset with smooth noise, not random jitter. Start: light hit +0.15, heavy +0.35, explosion +0.6, decay 1.5/s, max offset 6 px, max 2 deg roll off (pixel art; translation only) [D].
- Directional kick: camera offset opposite the attack/shot direction, fast decay [S: Nijman; Nuclear Throne reported as ~6 px kick]. Use 2-4 px at 480x270.
- Camera follows at exponential smoothing, half-life ~80 ms; look-ahead 24 px toward aim/move direction, smoothed with half-life ~250 ms [D]. Co-op: target = centroid of players, look-ahead off, clamp so no player is within 24 px of edge.
- Compute camera in sub-pixels, snap to integer at draw, or sprites shimmer.

**Movement** [D]
- Accel to full speed in 4f (67 ms), stop in 3f (50 ms); instant 180-degree turns. No momentum on keyboard; analog stick deadzone 0.2 radial, outer 0.95.
- Attack lunges: 6-10 px forward step on light hits to close gaps.

**Aim assist (gamepad)** [D]
- Melee: snap facing to nearest enemy within +-35 deg of stick direction and 1.5x weapon range. Ranged: bend within +-12 deg cone, weighted by angle then distance. No stick input => target nearest. Off for mouse.

**Rumble** [S for API]
- `gamepad.vibrationActuator.playEffect("dual-rumble", {startDelay:0, duration, weakMagnitude, strongMagnitude})`; a new call overrides the running one, so keep a priority mixer. Check `vibrationActuator.effects` before `"trigger-rumble"` (Chromium 126+; no Firefox).
- Light hit 40 ms weak 0.4; heavy 90 ms strong 0.7; hurt 150 ms strong 1.0 [D]. Per-player: only rumble the pad that dealt/took the hit.

**Other juice** (Nijman's talk: ~30 small stacked tweaks) [S]: lower enemy HP, bigger projectiles, muzzle flash, knockback, permanence (corpses, smoke, scorch).

## Pitfalls
- Global time-freeze hit-stop in co-op stalls other players' inputs.
- Buffers > 200 ms cause phantom actions; buffering through hit-stun causes death-rolls.
- Hit-stop must not eat inputs: keep sampling and buffering during the freeze.
- Shake on every hit in 4-player fights saturates; clamp trauma to 1 and scale shake by 1/sqrt(players). Ship a shake/rumble/flash intensity slider (accessibility).
- Random-jitter shake at 480x270 looks like rendering bugs; use noise and integer offsets.
- Frame data in frames breaks on 120/144 Hz displays unless the sim is fixed-step; never tie it to rAF.
- Wiki frame counts are often at 30 fps (Elden Ring) - double them for 60 Hz.

## Sources
- https://gdcvault.com/play/1023146/Math-for-Game-Programmers-Juicing
- https://bevy.org/examples/camera/2d-screen-shake/
- https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games
- https://dkliao.itch.io/the-art-of-screenshake-recreation/devlog/451576/quick-breakdown-of-all-the-effects
- https://threadreaderapp.com/thread/1385104062157254660.html
- https://gamejuice.pages.dev/articles/hit-stop-frame-trick
- https://eldenring.wiki.gg/wiki/Invincibility_Frames
- https://www.nexusmods.com/eldenring/mods/101
- https://steamcommunity.com/app/1145350/discussions/0/4357872738330399478
- https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect
- https://80.lv/articles/dead-cells-hidden-tricks-that-make-the-game-feel-fair
