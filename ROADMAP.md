# Roadmap

Work that is planned but not done.

## Security

### Serve the games from a separate origin

**Problem.** Each game is served at `gamebench.party/<slug>/`, which is the same origin as the rank page, with no sandbox. Game code, and all code that it loads (for example `trystero` from `esm.sh`), can do the same things as the rank page:

- Read `gb:id` and `gb:code`, and thus take over the player's cloud saves.
- Call `/api/forget` for the player.
- Vote for its own game with the player's identity. It can show the Turnstile widget on the same domain, and a real person usually passes it with no click. It can also replace a vote that the player made.

The games are written by models that compete with each other. Thus the rankings are only valid if no model writes a game that cheats. `tools/build.js` refuses a game that contains `/api/`, `gb:` or Turnstile words. This check stops mistakes and simple attempts only. A game that hides the words, or that loads code at run time, gets past it.

**Fix.** Serve the games from a different origin, for example `play.gamebench.party`, through a Cloudflare Worker or a second Pages site. The rank page holds the id. The tracker in the game page gets the id from the rank page with `postMessage`, for its own game only. Votes, codes and `/forget` are then possible only from the rank page.

**Effects to plan for.**

- Players' local saves move to the new origin. The current saves stay on the old origin. Each game needs a one-time move.
- The Worker accepts `/play` and `/save` from the game origin, and the other requests from the rank page origin only.
- `save.js` and the cloud save flow must work through the new boundary.

## Performance

### WASM threads for the games

**What it is.** A game can run compiled code (WASM) in the browser, for example a physics engine. Such code can use more than one processor core only if the page is "cross-origin isolated". A page is isolated when it is served with these two headers:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

GitHub Pages cannot set headers. The site is behind Cloudflare, so a rule there can add them, and the host stays the same. SIMD, which is often named together with threads, needs no headers and works today.

**Why it is not done.** The gain is small for the games so far (looked at on 2026-12-28, with 15 games):

- One game uses WASM at all: Bad Penny, with the 2D build of Rapier. The other 14 have their own collision code in JavaScript.
- Rapier has SIMD builds but no build with threads. `box2d3-wasm` (2D) and `jolt-physics` (3D) have builds with threads.
- The games are not short of processor time. Operation Dustline held 100 frames a second in its busiest waves, on a fast desktop computer.
- Threads cost a model part of its build time: worker files, paths that must work from a subfolder, and a dev server that sends the same headers.

Threads help when the simulation is the slow part: thousands of bodies that collide, or hundreds of units that each find a path. The RTS genre is the first one where that is likely, so decide this when that genre is written.

**What was tested.** The built site was served on this computer with the headers, and every game, the rank page and a Turnstile page were opened in headless Chrome:

- All 15 games are isolated, also after a reload with the game's service worker in control. A worker and the page shared memory.
- No game breaks, and no game loads a file from another domain as it starts.
- Turnstile gives its token, with Cloudflare's test key.
- The visit counter breaks: Chrome refuses `count.js` from `gc.zgo.at`, since its compressed answer has no `Cross-Origin-Resource-Policy` header. With `crossorigin` on its script tag the script loads.
- From the rank page (not isolated) to a game (isolated), out to `/` and back again all work, and local storage is still there.

Not tested: a real visit being counted (the counter leaves out localhost), a real Turnstile check, Safari and Firefox, and the Cloudflare rule itself.

**The work, all of it together.**

1. A Cloudflare rule that adds the two headers to the game folders. The rank page, `/legal/`, `/scoreboard/` and `/api/` stay as they are, so the vote check is not put at risk.
2. `crossorigin` on the counter's script tag (`counter` in `tools/build.js`).
3. The same headers where a game is served for a test: the start test in `tools/build.js`, the command under "Building it locally" in the README, and the server the play tester starts (`prompts/PLAYTEST.md`).
4. One line in the memo: the site is cross-origin isolated, with the two headers, so that a model can send them from its own dev server.

Do not do step 1 without step 4. `box2d3-wasm` changes to its build with threads by itself when the page is isolated. A model that didn't know would test one build on its own computer, and the site would run the other, which the model never ran.
