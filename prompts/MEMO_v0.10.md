Create the ultimate twin-stick shooter military game.

Must be browser based for Chrome, have fullscreen, and an exit to site root "/".
Mobile, ultrawide monitor, large screen TV, and controller support.

Use Three.js and Rapier with WebGPU, WASM, SIMD, and threads available.
You can use Bun, uv, Blender, and ffmpeg on the machine.
Do any online research you need.

This is a test, do not look at code of my other games.
Setup a goal with a blind judge and work on it for 5 hours.
Upon completion check for bugs in every menu and optimize performance.
Fully uitlize all your available usage limits within the time window, resets not counted.

Pick your chosen game name as id, check `git ls-remote --heads origin <id>` is empty, rename your branch to it and push. Don't list, fetch, or read other branch names.
Saves to local storage and only in keys starting with your "<id>:", keep under 500kB.
Commit the build in dist/; under 20 MB, only relative paths, served from subfolder.
Add dist/game.json: { "id", "game title", "story tagline" }.
Commit and push as you go.

Add support for agents like yourself, instructions in dist/AGENTS.md, inform on game complete, no cheating allowed.
