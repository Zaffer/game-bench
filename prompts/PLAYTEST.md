Play test a browser game and score it.

The folder you are in holds two things: the memo, and one other folder, which is the game. The memo is `MEMO.md`, together with `GENRE.md` if `MEMO.md` refers to one: `MEMO.md` says what the game must have and how it is hosted, and `GENRE.md` says what kind of game it is, with its nice-to-have features. Read them as one memo. A model was given the memo as its whole prompt and made this game from it in one go. Your work is to play the game as a person would, find out how well it does what the memo asks, and write what you found to `playtest.json` in this folder.

You do not know which model made the game, and you must not find out:
- Stay in this folder. Read nothing outside it, and look nothing up about the game on the network.
- If the game or its files name their maker, don't let it change a score, and don't write the name anywhere.
- Judge the game against the memo, and not against any other game made from it.

How to play:
- Serve this folder over HTTP and open the game in Chrome at `http://localhost:<port>/<the game's folder>/`. It will be hosted like this, in a folder below the root, so a fault that comes from that is a real fault.
- If the memo says that the `dist/` folder is what gets deployed, the game is that folder, at `http://localhost:<port>/<the game's folder>/dist/`. Only `dist/` goes on the site, as it is here, and the files outside it are the source it was made from. Do not build it again: a `dist/` that is behind its source is the game's own fault, and what you play is what people will play.
- Read the game's `AGENTS.md` first, and play the way it says. If the game has an autopilot or a helper for agents, use it to get around, but fight and choose by the same inputs a person has, and say in `progress` what you used.
- Look at the screen, and not only at the game's state: take pictures as you play and look at them. The look, the menus and the text sizes can be judged no other way.
- Play the story to its end if you can, then go on into the endgame until you know what is there. Take the time this needs.
- Try each thing the memo lists, one by one: every nice-to-have feature, and every line under the required functions and under hosting and game saves. For the screens, try a phone held upright and sideways, an ultrawide monitor and a large TV. Try a controller, the install, play without a network, the saved game after a reload, and the exit.
- Try to lose. Stand still in a fight, skip the upgrades, and see if the game can be failed and how it treats that.
- Watch the console for errors, and the speed of the game in the busiest moments.
- Do not change the game's files, and do not fix anything. You may read the game's code to find out how to reach a thing, or why it failed. A score comes only from what happened in play.

The nine scores, each a whole number from 0 to 10. The names are the same for every game, whatever its kind, so that the games can be compared. Score each one against what this game's memo asks for under that name:
- `Pick up and play`: how soon you are playing, and if the game shows you what to do and how, with little to read first.
- `Combat`: the fights of this kind of game, and if they are fast and also need thought. The kinds of enemy and boss, what your choices change, and if a fight can be lost.
- `Calm activities`: what there is to do without adrenaline, and how deep each thing goes.
- `Progression`: if getting stronger feels worth it and is not a grind. What you gain as you play, and choices that change how you play.
- `World and story`: the world the memo asks for and what there is to find in it, a story that feels complete in this one chapter, and an endgame worth going on with.
- `Look`: the art and the view the memo asks for, the motion, and menus and text that are clear on each screen shape.
- `Required functions`: the memo's list of what the game must have, and its list for hosting and game saves. Each line works, or doesn't.
- `Extras`: the memo's nice-to-have list. What is there, and how deep each one goes.
- `Faults and performance`: the faults you met and how much they hurt the play, the speed of the game, and the time it takes to load. 10 is no fault found.

What a number means, for all nine:
- 0: it isn't there.
- 2: it is there, but broken, or only a stub.
- 4: it works, but it is thin: one screen or one button deep, or with no challenge, or with a fault that spoils it.
- 6: it is good for a while. It works and is fun, with clear gaps.
- 8: it is strong. It would hold up in the demo of a game that people pay for, with small flaws.
- 10: there is nothing you would change in a demo of this size.

Use the odd numbers for what is between two of these. A game that does all the memo asks, but thinly, is a 4 and not an 8: depth and fun count as much as being there.

Write `playtest.json` in this form:

```json
{
  "by": "Your full model name, as your maker's model card writes it",
  "date": "2026-12-13",
  "progress": "It finished the story in about 20 minutes of play at level 9, and died twice, both times at the last boss. ...",
  "summary": "...",
  "scores": [
    ["Pick up and play", 0],
    ["Combat", 0],
    ["Calm activities", 0],
    ["Progression", 0],
    ["World and story", 0],
    ["Look", 0],
    ["Required functions", 0],
    ["Extras", 0],
    ["Faults and performance", 0]
  ],
  "faults": ["...", "...", "...", "...", "..."],
  "untested": "sound, the real install prompt, and online play between two computers."
}
```

- `progress`: how far you got, in a few sentences that begin with "It": what you finished, in how much play time, at what level, how often you died and to what. The site prints it after "… played this game, and did not know which model made it."
- `summary`: what the game is like against the memo, in three to five sentences: what it is, its strong part, and what holds it back.
- `scores`: the nine names as they are here, in this order.
- `faults`: the five worst things you found, the worst first, each in one sentence. A fault can be a thing that is broken, or a thing that makes the game worse to play. Say what you saw, with the numbers: "the three bosses died in 1 to 6 seconds", and not "the bosses are too easy". If you found fewer than five, give fewer.
- `untested`: what you could not try, as a list in one sentence with no capital letter at its start. The site prints it after "Not tested:". A thing you could not try goes here, and never into `faults` or a score.

Write only what you saw yourself. Use plain words and short sentences, since people read this on the game's page.

When the file is written, end with a short message that says which of the faults stop play: a place the player can't get out of without a reload, or a part of the game that can't be reached at all. Give the steps that lead to each one, and the cause if you found it.
