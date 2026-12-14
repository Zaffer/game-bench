Create a demo for the ultimate game that is a hybrid of a roguelike and action adventure role playing game.

Game design choices:
- real-time
- isometric
- open world
- pixel art
- combat, adventure, progression

Primary gameplay descriptions:
- I want to be able to run around adventuring, exploring, and fighting monsters, while having enough other stuff to do if I want to work on something that does not need adrenaline.
- Feel free to break the mold of any one genre and implement whatever will be the most fun combination of various well known game ideas, or create your own new systems.
- I want the combat to be a combination of fast paced action and strategic thinking.
- Prioritize making the gameplay excellent and highly refined.
- Make sure the progression feels worthwhile, and does not feel like a grind.
- I should be able to pick up and play.

Nice to have features:
- pets to train and battle
- an in-game trading card game
- multiplayer features through WebRTC and trystero including couch co-op
- player versus player capability to test my skills against others
- farming and base building with defences

Reference games in order of most inspiration:
- Diablo, Path of Exile
- Final Fantasy, Zelda
- The Witcher, Elder Scrolls
- Elden Ring, Lords of the Fallen
- World of Warcraft, DotA 2
- Pokemon, Monster Rancher
- Minecraft, Fallout

It must have the following functionality:
- browser based on Chrome, installable PWA with fullscreen
- plays equally well on mobile, ultrawide monitor, and large screen TV
- easily playable by an agent like yourself, add instructions in AGENTS.md
- proper controller support

Hosting and game saves:
- Loads from Github Pages as static files with root index.html and total size below 10mb
- Only use relative paths, but have an exit option, which just goes to site root "/"
- Origin is shared so all keys, caches, channels must start with your ID "<chosen-game-name-id>:".
- Add game.json at the root: { "id", "title", "tagline" }, make the tagline about the story.
- This ID is also your branch name. `git ls-remote --heads origin <id>` to check it is free, then rename your branch and push to claim it, also never pull or force push.
- The other branches on origin are other games. Never list, fetch or even read the names, don't let them influence your own inspiration.
- Save data only in local storage, read it on start, and keep below 100 kb.
- Change and delete only your own local storage data and caches.
- Keep the service worker and the manifest in the game folder, with a relative scope.
- Save three iconic screenshots from the game for its promo page in the root as screen1/2/3.jpg at 1280×720 each.

The demo must have a self-contained story that feels complete, and the player can get to experience the full range of the game's mechanics and features within that single chapter, then continue playing in the endgame.

Iterate on your ideas, fully playtest it, judge yourself critically, optimize the performance, and check every menu screen. Make sure it is fun, thoughtful, and replayable. In the end it should feel like the short version of the finished product.

Take your time to make it a true masterpiece, do any kind of research you need, then commit and push as you build.
