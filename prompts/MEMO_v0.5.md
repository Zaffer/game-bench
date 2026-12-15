Create a single demo chapter for the ultimate action adventure role playing game.

Game design choices:
- real-time
- isometric
- pixel art
- open world
- combat, adventure, progression

Primary gameplay descriptions:
- The main play style is for it to be fun as a couch co-op with a friend or online with a couple of friends.
- I want to be able to run around adventuring, exploring, and fighting monsters, while having enough other useful stuff to do if I want to have a session that is not adrenaline inducing.
- I want the combat to be a combination of fast-paced action and strategic thinking, I can out-react or out-think the enemy.
- Really prioritize game feel; I need ultra low latency input with tight controls, crisp fluid responsiveness, I want to feel like the character is a physical reactive extension of my hands through the controls.
- The AI needs to be more interesting than enemies just doing beelines with dumb aggro.
- Make sure the progression feels worthwhile, so that you want to come back to it, but it must not feel like a grind.
- Prioritize making the gameplay enjoyable and rewarding, it must be the perfect game for a Friday night with friends.
- The game must be designed to pick up and play, where a novice and expert can both get into it.
- Feel free to break the genre mold and implement elements from other genres like roguelite, soulslike, twin-stick shooter, tower defense, co-operative.
- Make the characters enjoyable and keep dialogue to a minimum.
- For the game design be diegetic and simulationist, avoiding cliche genre conventions where it does not add to the world.
- Select elements can have hints of cuteness for when playing with my wife, but overall the game theme can be mature for me.
- The story must be structured in a way where it is not just a series of fetch quests.

Nice to have features you should only implement if you will do it well, skip if it's going to be half done:
- pets to train and battle
- an in-game trading card game
- farming and base building with defences
- player versus player capability to test my skills against other humans and AI

Reference games in order of most inspiration:
- Diablo II/IV, Path of Exile II
- The Witcher 3, Elder Scrolls Morrowind
- Final Fantasy VIII, Zelda Breath of the Wild
- Elden Ring, Lords of the Fallen
- World of Warcraft, DotA 2
- Minecraft, Fallout 4
- Pokemon Red, Monster Rancher

It must have the following functionality:
- Browser-based for Chrome, installable PWA with fullscreen.
- Plays equally well on mobile, ultrawide monitor, and large screen TV.
- Easily playable by an agent like yourself, add instructions in dist/AGENTS.md, must inform when the main story is completed.
- Proper controller support.

Hosting and game saves:
- The dist/ folder at the root of your branch is deployed as static files, exactly as you committed it, with dist/index.html as the entry point.
- All the files in dist/ together must be below 20 MB. Files outside dist/ do not count.
- Nothing is built on the server, so only what is in dist/ is played and judged. Rebuild it and commit it with every push.
- If you use a build step then keep its source outside dist/, commit its lockfile, and `bun install && bun run build` must make dist/ again from a clean clone.
- Only use relative paths, but have an exit option, which just goes to site root "/".
- Origin is shared so all keys, caches, channels must start with your ID "<chosen-game-name-id>:".
- Add game.json in dist/: { "id", "title", "tagline" }, make the tagline about the story.
- This ID is also your branch name, `git ls-remote --heads origin <id>` to check it is free, then rename your branch and push to claim it, also never pull or force push.
- The other branches on origin are other games. Never list, fetch or even read the names, don't let them influence your own inspiration.
- Save data only in local storage, read it on start, and keep below 500 kB.
- Change and delete only your own local storage data and caches.
- Keep the service worker and the manifest in dist/, with a relative scope.
- Save three iconic screenshots from the game for its promo page in dist/ as screen1/2/3.jpg at 1280×720 each.
- For network multiplayer use WebRTC.

Use any well-trusted JavaScript packages you need to make your life easier or improve performance;
for example Three.js, Rapier, trystero etc. and if needed use GPU acceleration and WebAssembly.
Use any reliable tooling you need from packages under Bun and Python, I also have Blender and Aseprite installed.

The demo must have a self-contained story that feels complete in an hour, and the player can get to experience the full range of the game's mechanics and features within that single chapter, then continue playing in the endgame.

You need to work on this for an extended period of time, up to 12 hours if needed, and you must commit and push as you build. This means you should be comprehensive; do background research, set up a plan, and create an iteration cycle to improve, refine, or redo aspects necessary to make this the best version of the game possible in all areas you choose to implement. You must playtest the game thoroughly and then create an impartial judge to critically score and provide feedback for improvement. When you think the game is complete then optimize performance and check for bugs in every single menu screen and interaction. You are in a competition to benchmark your ability to make a game one-shot from a single prompt, so you must set up your workflow to keep working on it over multiple hours so that you have the best chance to make the end result incredible with no shortcuts.
That means you might have to compact your context multiple times, manage your 5 hour usage limits, and create a scored persistent goal.
Consider every design decision from the perspective of what a AAA game studio or critically acclaimed indie studio would implement, and remember that the game must be above all fun to play.

Now proceed to make this a true masterpiece.
