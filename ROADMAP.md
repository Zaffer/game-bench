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
