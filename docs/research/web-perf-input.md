# Web perf + input latency (Chrome, 2025-26) for Gloamwick

Items marked [S] were checked against a source this pass; [K] are from prior knowledge, not re-verified. Measure on target devices.

## Recommendations

**Canvas / frame loop**
- `canvas.getContext('webgl2', {alpha:false, antialias:false, depth:true, stencil:false, desynchronized:true, preserveDrawingBuffer:true, powerPreference:'high-performance'})`. `desynchronized` is a hint: read back `gl.getContextAttributes().desynchronized` [S]. Chrome clears WebGL canvases between frames, so desync without `preserveDrawingBuffer:true` can flicker [S]. Opaque canvas (`alpha:false`) is needed for overlay promotion [S, 2019 doc]. Granted mainly on ChromeOS/Windows; elsewhere silently ignored [K]. Desync can tear: ship it as an option "Low-latency mode", default on only if granted and fullscreen.
- No DOM over the canvas during play where avoidable (translucent overlays block overlay promotion [K]); keep HUD in corner elements, avoid `backdrop-filter`/`opacity` layers covering the canvas.
- One `requestAnimationFrame` loop. Order: poll gamepads -> drain input queue -> sim step(s) -> render. Never render from event handlers.
- Fixed sim step 1/60 s with accumulator; clamp frame dt to 100 ms; max 4 steps/frame. Render interpolates prev/current (alpha = acc/step) so 120/144 Hz panels are smooth. Snap measured dt to the nearest refresh multiple (within ~0.5 ms) to kill accumulator jitter [K]. Fixed step is also required for co-op determinism/rollback.
- Handle `webglcontextlost` (preventDefault) / `webglcontextrestored` (rebuild atlas + buffers).

**Sprite batching**
- One atlas (or `TEXTURE_2D_ARRAY` layers, 2048^2 max for mobile) with `NEAREST`, no mipmaps, premultiplied alpha. One instanced draw: static unit quad + per-instance buffer (`vertexAttribDivisor(loc,1)`, `drawArraysInstanced(TRIANGLE_STRIP,0,4,n)`), ~32 bytes/instance (pos, size, uv rect, tint, flags). Preallocate one `Float32Array` for 8-16k sprites; upload with `bufferSubData` of the used range only [K].
- Iso depth: write depth from world Y in the vertex shader and `discard` at alpha < 0.5 -> no CPU sort for opaque pixel art; only translucent FX (fog, glows) get sorted in a second pass [K].
- Render to a 480x270-class FBO, then one nearest-neighbour blit to the backbuffer. Fog/lighting as a low-res fullscreen pass in the same FBO.

**GC**
- Zero allocations in the frame: pooled entities/particles, struct-of-arrays typed arrays, no closures/array literals/`for...of` over fresh iterators/string concat in hot paths, reuse scratch vectors. Update DOM HUD only on value change. Verify with DevTools Performance "Minor GC" markers; target none during 60 s of combat.

**Keyboard / mouse**
- Key state from `keydown`/`keyup` via `event.code`; ignore `event.repeat`; clear all on `blur` and `visibilitychange`. Timestamp events (`event.timeStamp`) into a ring buffer for input-buffering windows (~100-150 ms).
- Mouse: `pointermove` is rAF-aligned and coalesced in Chrome; use `getCoalescedEvents()` or `pointerrawupdate` (handler must only store coords; not Baseline) [S]. Aim needs only the latest sample.
- `canvas.requestPointerLock({unadjustedMovement:true})` only if we add a locked-cursor mode (Chrome 88+, returns a promise) [K]. In fullscreen, `navigator.keyboard.lock(['Escape'])` lets Esc open the pause menu (Chrome only) [K].

**Gamepad**
- Poll `navigator.getGamepads()` every rAF; it returns a snapshot, entries may be `null`; never cache pad objects across frames. Pads appear only after a button press (`gamepadconnected`) -> "Press any button to join" is the correct co-op join flow [K]. Key players by `gamepad.index`; handle `gamepaddisconnected` by pausing and holding the slot.
- Require `mapping === 'standard'` (buttons 0-16, axes 0-3, triggers = buttons 6/7 `.value`); otherwise show a remap screen.
- Radial (not per-axis) deadzone: inner 0.20-0.25, outer 0.95, rescaled; trigger threshold 0.1; button edge detection ourselves.
- Rumble: `pad.vibrationActuator.playEffect('dual-rumble', {duration, startDelay, strongMagnitude, weakMagnitude})`, magnitudes 0-1. `'trigger-rumble'` (`leftTrigger`/`rightTrigger`) is Chrome 126+, not Firefox/Safari; feature-detect via `vibrationActuator.effects.includes(...)` (`canPlay()` removed in M124). A new `playEffect` overrides the running one, so mix rumble sources into one call per frame-ish, durations <= 200 ms, and catch the promise [S].

**Touch**
- `touch-action:none; user-select:none; -webkit-touch-callout:none` on the game root; Pointer Events with `setPointerCapture`; track by `pointerId`. Floating stick: spawns where the left-half touch lands, radius ~50-60 CSS px, deadzone 0.15, thumb clamps and the base follows past the radius. Right side: fixed buttons >= 48 CSS px, hit areas larger than visuals. `<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">` and pad with `env(safe-area-inset-*)` [K].

**Audio**
- `new AudioContext({latencyHint:'interactive'})` (the default) [S]; create/`resume()` on first gesture (key, click, pad button). Read `baseLatency` + `outputLatency` (re-read on route change; Bluetooth can be 100-200 ms) [S]. Schedule with `currentTime` + 0; pre-build noise buffers; voice-pool nodes; cap polyphony (~24).

**Scaling**
- Size the backbuffer in device pixels via `ResizeObserver` with `{box:'device-pixel-content-box'}` (`entry.devicePixelContentBoxSize`; Chrome 84+, Firefox 93+, no Safari -> fall back to `round(cssSize*devicePixelRatio)`) [S]. Do not trust `clientWidth*dpr` at fractional DPR (1.25, 1.5, 2.625).
- Scale `s = max(1, floor(deviceHeight/270))`, internal size = `ceil(deviceW/s) x ceil(deviceH/s)`: 1080p -> 4x 480x270; 4K TV -> 8x; 1440p -> 5x 512x288; 3440x1440 -> 5x 688x288; phones get wider views. Clamp internal width (e.g. 384-640) and letterbox beyond; camera/co-op leash logic must use the actual view size.
- CSS `image-rendering: pixelated` on the canvas as a safety net.

**PWA / fullscreen**
- Manifest: `name`, `short_name`, icons 192 + 512 (plus a `maskable`), `start_url:"."`, `scope:"./"`, `display:"fullscreen"`, `display_override:["fullscreen","standalone"]`, `orientation:"landscape"`, `theme_color`, `background_color`. Chrome no longer needs a SW fetch handler for menu install (108 mobile / 112 desktop) [S], but we need one for offline.
- `navigator.serviceWorker.register('./sw.js')` with relative paths so subpath hosting works. Precache the hashed bundle + atlas (cache-first, versioned cache name, delete old caches in `activate`); `index.html` network-first with cache fallback.
- `document.documentElement.requestFullscreen({navigationUI:'hide'})` on a gesture, then `screen.orientation.lock('landscape').catch(()=>{})` (needs fullscreen; Android only) [K]. `navigator.wakeLock.request('screen')`, re-acquire on `visibilitychange` (released when hidden) - essential for pad-only play, which does not count as activity [K].

## Pitfalls
- Assuming `desynchronized` took effect, or enabling it without `preserveDrawingBuffer`.
- Variable-dt sim; unclamped dt after tab switch (spiral of death).
- CSS-scaling a 480x270 canvas at fractional DPR -> uneven pixels/shimmer.
- Holding stale `Gamepad` objects; per-axis deadzones (diagonal snapping); stacking `playEffect` calls.
- Keys stuck after alt-tab; using `event.key` (layout-dependent).
- Absolute SW/manifest paths breaking under a subdirectory; caching `index.html` cache-first (stuck on old builds).
- Gamepad input does not unlock audio/fullscreen in all cases - keep a visible "click/press to start" gate.

## Sources
- https://developer.chrome.com/blog/desynchronized
- https://developer.chrome.com/blog/aligning-input-events
- https://developer.mozilla.org/en-US/docs/Web/API/Element/pointerrawupdate_event
- https://developer.mozilla.org/docs/Web/API/PointerEvent/getCoalescedEvents
- https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect
- https://caniuse.com/mdn-api_gamepadhapticactuator_playeffect_type_trigger-rumble
- https://groups.google.com/a/chromium.org/g/blink-dev/c/ncvmDRl0AzM
- https://web.dev/articles/gamepad
- https://web.dev/articles/device-pixel-content-box
- https://developer.mozilla.org/docs/Web/API/ResizeObserverEntry/devicePixelContentBoxSize
- https://developer.chrome.com/blog/update-install-criteria
- https://web.dev/articles/install-criteria
- https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/baseLatency
- https://web.dev/articles/audio-output-latency
