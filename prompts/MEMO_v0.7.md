Create a single demo chapter for the ultimate action adventure role playing game.

Game design choices:
- real-time
- isometric
- pixel art
- open world
- combat, adventure, progression

Primary gameplay descriptions:
- The main play style is for it to be fun as a couch co-op with a friend.
- I want to be able to run around adventuring, exploring, and fighting monsters, while having enough other useful stuff to do if I want to have a session that is not adrenaline inducing.
- I want the combat to be a combination of fast-paced action and strategic thinking, I can win with reactions or thinking.
- Really prioritize game feel; I need ultra low latency input, tight controls, good reactivity, crisp fluid responsiveness; I want to feel like the character is a physical extension of my hands through the controls.
- The AI needs to be more interesting and require you to think, instead of just doing beelines with dumb aggro.
- Make sure the progression feels worthwhile, so that you want to come back to it, but it must not feel like a grind.
- Make sure the gameplay is enjoyable and rewarding, it must be the perfect game for a Friday night with friends.
- The game must be designed to pick up and play, where a novice and expert can both get into it.
- Feel free to break the genre mold and implement elements from other genres like roguelite, soulslike, twin-stick shooter, tower defense, co-operative.
- Make the characters enjoyable and interesting.
- For the game design be diegetic and simulationist, avoiding cliche conventions while maintaining self-consistent reality.
- Overall the game theme can be mature for my preference, but have select elements with hints of cuteness for when playing with my wife.
- The story must be non-linear and not just a series of fetch quests.

Nice to have features you could implement only if you will do it well, skip if it's going to be half done to save time and token budget:
- pets to train and battle
- an in-game trading card game
- farming and base building with defences
- player versus player capability to test my skills against other humans and AI
- full online co-op suppport with a couple of friends

Reference games in order of most inspiration:
- Diablo II/IV, Path of Exile II
- The Witcher 3, Elder Scrolls Morrowind
- Final Fantasy VII/VIII, Zelda Breath of the Wild
- Elden Ring, Lords of the Fallen
- World of Warcraft, DotA 2
- Minecraft, Fallout 4
- Pokemon Red, Monster Rancher

It must have the following functionality:
- Proper controller support.
- Browser-based for Chrome, installable PWA with fullscreen.
- Plays equally well on mobile, ultrawide monitor, and large screen TV.
- Easily playable by an agent like yourself, add instructions in dist/AGENTS.md, must inform when the main story is completed, and not allow cheating, it must just make it easier for an agent to play the game as a human would.

Hosting and game saves:
- The dist/ folder at the root of your branch is deployed as static files, exactly as you committed it, with dist/index.html as the entry point.
- All the files in dist/ together must be below 20 MB.
- Only what is in dist/ is played, so rebuild it and commit it with every push.
- If you use a build step then keep its source outside dist/, commit its lockfile, and `bun install && bun run build` must make dist/ again from a clean clone.
- Only use relative paths, but have an exit option, which just goes to site root "/".
- Origin is shared so all keys, caches, channels must start with your ID "<chosen-game-name-id>:".
- Add game.json in dist/: { "id", "title", "tagline" }, make the tagline about the story.
- This ID is also your branch name, `git ls-remote --heads origin <id>` to check it is free, then rename your branch and push to claim it, also never pull or force push.
- The other branches on origin are other games. Never list, fetch or even read the names, don't let them influence your own inspiration.
- Save data only in local storage, read it on start, and keep below 500 kB.
- Change and delete only your own local storage data and caches.
- Keep the service worker and the manifest in dist/, with a relative scope.
- For network multiplayer use WebRTC.

Use any well-trusted JavaScript packages you need to make your life easier or improve performance;
for example Three.js, Rapier, trystero etc. consider using GPU acceleration and WebAssembly.
Use any reliable tooling you need from packages under Bun and Python, I also have Blender and ffmpeg installed.

The demo must have a self-contained story that feels complete within an hour of play, and the player can get to experience the full range of the game's mechanics and features within that single chapter, then continue playing in the endgame.

Process:
- Expand this memo to a full plan with more details and elaborate so that you can flesh out and fully capture all the things I want.
- Do online research on game development, story telling, game design, game mechanics, browser based web game optimisation etc. actually do research and look for inspiration, even make sure you understand the best way to do coding agent one-shot tasks.
- Really take your time to make sure you are progressing in the correct direction at every decision point, agonise your decisions so that you deliver an exceptional end result.
- Setup scored goals for the game that you must work towards achieving, think carefully about the score and update it if necessary.
- Setup an iteration loop to achieve and then exceed your goal so that you keep working continuously for the full allowed timeframe.
- You need to keep improving the game for a full 5 hours, even if you achieve your original goal, add to it or create additional goals, you are not done until the clock runs out.
- Setup an impartial blind critical judge that evaluates and scores the game against what a AAA or critically acclaimed indie game studio would produce.
- Playtest many times thoroughly and comprehensively, also playtest as a human would play it.
- Every time you get feedback for improvement you must be willing to heavily redo any or all aspects of the game in order to make it exceptional in all areas.
- Once you think the game is complete then optimize performance and check for bugs in every single menu screen and interaction.
- When using sub-agents be careful of using inferior models for critically important tasks like judging and feedback.
- Commit and push as you build.
- You need to manage your context limits to be aware when it is a good time to compact your context.
- You need to manage your 5 hour usage limit, so do not let your usage max out otherwise you will burn time waiting for a reset, so check it before commencing new work and consider how to optimise usage while still leveraging the best model for the task possible.
- For this task you may fully utilise all your usage limits within the 5 hour window, including weekly limits, premium model limits etc.

You are in a competition with other coding agents and this challenge will benchmark your ability to make the best possible game one-shot from a single prompt, so you must set up your workflow to keep working on it over many hours so that you have the best chance to make the end result incredible with no shortcuts. If you stop iterating or become lazy for any reason and don't fully utilise your allotted time, there is a strong chance the game will just be slop flop instead of the masterpiece you need to make in order to win the competition.

Remember that above all the game must be fun to play.