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
- The Worker accepts `/play`, `/save` and `/check` from the game origin, and the other requests from the rank page origin only. (`/check` is there since a game's page runs the person check for a visitor who came straight to it.)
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

Threads help when the simulation is the slow part: thousands of bodies that collide, or hundreds of units that each find a path. An RTS is the first kind of game where that is likely, so decide this when a memo asks for one.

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

## Players

### A badge for each game that is completed

**What it is.** A player who completes a game gets that game's badge: a small picture that the game's own model made. The rank page shows the badges as a collection, so that people come back to complete more games. Only the visitor sees them, like the three badges of today (`site/badges.js`).

**Why it is not done.** It was planned on 2026-12-28, with 17 games. No game says that it is complete in a way the site can read. 15 of the 17 have an agent guide that says it, each in its own way, and Danger Close and Operation Dustline have no guide. So each game needs an edit and a badge from its model before the page has anything to show.

**What a game does.** It writes one local storage entry, once, at the first completion:

```js
localStorage.setItem('<id>:complete', Date.now())
```

- The key keeps to the rule the memo has already: saves only in keys that start with `<id>:`.
- The value is when the game was completed, as one number (milliseconds). It is not JSON, so there is nothing for a model to get wrong.
- The entry is one of the game's own, so it goes with a cloud save, and the date comes to a second device with the save.
- The game sets it as it loads too, if its save shows that the game was completed before. A player who finished the game before the change then gets the badge.
- The game doesn't write how long the player took. Each game would count that differently: game time or real time, with the pauses or without, this run or all runs.

**How it is kept.** The tracker (`site/tracker.js`) looks for the key in the tick it has already, ahead of the check that stops the tick for a player who is away. The first time the key is there, it writes an entry of ours, and stops looking:

```
gb:done:<slug>   { at, seconds }
```

- `at` is the game's value.
- `seconds` is the visitor's play time in that game at that moment, from the tracker's own count. It is counted in one way for every game, so the times of two games can be compared.
- The entry is ours, so a "delete save" in the game doesn't take the badge away.
- `seconds` is left out when the key was not earned in this sitting: it was there as the page opened (a save from the cloud), or it came before any play (an old completion, set as the game loaded). The play time then is not the time to complete.
- The tracker reads the key and doesn't wait for the write. A game can write with `localStorage.x = …`, which the tracker's hook on `setItem` doesn't see.
- The rank page reads `gb:done:*`, as it reads `gb:play:*`. Nothing is sent to the Worker, and a made-up badge harms nobody, since only the visitor sees it.

**The badge.** `badge.svg`, at the root of the game's branch with the other promo files: round, with its own background disc, no text, no name of a model, and clear at 32 pixels.

- SVG and not PNG: the badge shows at about 32 pixels in the row and much larger on the shelf, and a picture of 256 pixels is soft at one of the two. It is a few kB, and the rank page loads the badge of every game.
- The disc is there since the badge must read on the light page and on the dark one.
- The site only shows it as an `<img>`, and never puts it into the page as markup: the file is written by a model, and in an `<img>` its scripts and its links don't run.
- The build stops at a badge with `<script`, with a link to another site, or of more than about 50 kB. The size limit keeps out a large picture that is packed into the SVG.
- One file is enough. The site draws a badge that is not earned yet by itself, as a grey shape.

**The page.** A fourth badge in the row, "Games completed 3/17", with the tiers of Games played: a quarter, half, three quarters and every game. Its details are the shelf: the badge of every game, the earned ones in colour, each with the day it was earned and the time it took. A badge that is new plays the effect of a gain. The plain page has the names of the completed games as text.

**The work, in order.**

1. The tracker: look for the key, and write `gb:done:<slug>`.
2. The build: `badge.svg` in `PROMO` in `tools/build.js`, the three checks, and the badge's path in `data.json`.
3. The fourth badge and its shelf, in `site/badges.js`.
4. The next version of the memo, with one line: ``On game complete set local storage `<id>:complete` to Date.now(), once.``
5. `prompts/PROMO.md`, with the line for `badge.svg`. Its first line says that all the files are 1280×720, which is not so for the badge.
6. The old games. Each game's own model gets the memo's line as a direct edit, with "set it at load too if the save shows the game was completed", and makes `dist/` again in the same commit. Then it gets the promo job for the badge. A direct edit is not listed and costs nothing, and the entry's commit doesn't move, so the play tests stay as they are. A game with fixes needs `fixes/<slug>` merged into its branch, as for every direct edit. The promo files of Danger Close were made on our side, so its edit and its badge are made here too.
7. The README: The badges, Promo files, and the tracker's list of its entries.

**Not decided: the numbers for all players.** The time to complete says most when it is of all the players: "completed by 31% of its players, in 48 min at the median" on a game's card. That takes one field on the `/play` request and one column in `play` (`worker/schema.sql`), held to the play time the Worker has counted for that person. The badge works without it, so it can come later.

**Looked at and left out.**

- A check from the promo job in place of the edit: a file with one JavaScript expression that is true once the game is complete, which the tracker runs every few seconds. No game is edited and the memo stays as it is. But the tracker then runs text as code, each game has a second file, and a check can't be tested here without finishing the game. The local storage entry is simpler, and it is easy for a model to add to its old game.
- The time to complete, written by the game: see What a game does.
