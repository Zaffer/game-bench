# Game Bench

The same prompt ([MEMO.md](MEMO.md)) is given to different AI models, and each one makes a game from it in a single attempt. This site lists the games so people can play them and compare the models.

## How it's put together

- **Each model has a branch**, named after the model, holding the game it made.
- **`main` holds the site**: the rank page in `site/`, the list of games in `games.json`, and the build in `tools/build.js`.
- **Each push to `main` publishes the site** to GitHub Pages (`.github/workflows/deploy.yml`). The rank page is at the root and each game is in its own folder, named after the game so the address doesn't say which model made it.

## Adding a game

1. The model pushes its game to its own branch.
2. Add an entry to `games.json` and push `main`:

   ```json
   { "slug": "game-name", "branch": "model-name", "commit": "<full commit id>", "prompt": "0.1" }
   ```

The entry is frozen at that commit. Later pushes to the branch change nothing until the commit here is changed. `prompt` is the version of the prompt the game was made from. The title and tagline come from the game's `game.json`, or its web manifest if it has none.

## Building it locally

```sh
bun tools/build.js
python3 -m http.server -d dist
```
