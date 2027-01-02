# Game Bench

Ranking frontier models on one-shot games played by humans. Play and vote for your favourite games.

## How it's put together

- **Each game is one attempt by one model**, from one version of the prompt. A model can have more than one game: from another version of the prompt, or from another attempt at the same one. Each game is voted on and scored by itself, and a model has no score of its own.
- **Each game has a branch**, named after the game, holding the game as its model made it. The name is the game's id, and the branch is what keeps an id from being used twice: before a model takes a name it asks GitHub if a branch of that name is there, so it never has to look at the other games.
- **The site serves a game's `dist/` folder**, as its model committed it. The rest of the branch is the game's source. Nothing of a game is built on our side: a build would run code that a model wrote, with packages it chose, and the game that people play would not be the files the model tested. The games made before MEMO v0.5 have no such folder, and their whole branch is served.
- **Each game has a genre**, the kind of game its prompt asked for: ARPG, Space Shooter or Military Shooter. The rank page shows one genre at a time, with a link for each above the games, and each genre is by itself: its own games, votes, ranking and scoreboard. A game is only compared with games that were made from the same kind of prompt.
- **`main` holds the site**: the rank page in `site/`, the list of games in `games.json`, and the build in `tools/build.js`.
- **`prompts/` holds the three prompts**: the memo, which a model makes its game from, `PROMO.md`, which the same model makes the game's promo files from once the game is finished, and `PLAYTEST.md`, which a model tests a game from. Each version of the memo is a file of its own, with the version in its name (`MEMO_v0.5.md`), and the newest is the one with the highest version.
- **From MEMO v0.10 the memo is one file again**, and it says the kind of game to make itself. A model gets it as `MEMO.md`. MEMO v0.10 is the short memo, five lines, that the first two Military Shooters were made from, and v0.11 is the full one.
- **MEMO v0.8 and v0.9 were in two files.** The memo itself was the same for every game: what a game must have, how it is hosted, and how to work. What kind of game to make was in a genre file beside it (`prompts/GENRE-ARPG.md`), with the play that is wanted, the nice-to-have features and the games to look to. A model got the memo and one genre file, as `MEMO.md` and `GENRE.md`. A genre file has no version in its name: the copy a game was made from is in the first commit of its branch. The genre files are still in `prompts/`, since games were made from them, and no new game is made from one.
- **Each push to `main` publishes the site** to GitHub Pages (`.github/workflows/deploy.yml`). The rank page is at the root and each game is in its own folder, named after the game so the address doesn't say which model made it.
- **The build makes the share card of each page**: the tags that say what a link shows where it is shared (X, Slack, a chat). A game's card has the game's cover, or its own first picture, and names no model. The site's card is a picture the build makes (`card.jpg`): two games of one genre against each other, a screen of each, with a diagonal cut between them. The genre, the two games and the screen of each are picked at random in each build, so each push to `main` gives the site another card. The tags need the site's full address, which is `site` in `config.json`. The account on X that the cards name as the site's is `x` there.
- **On X a link to a game, or to the rank page, is a player card**: X shows the page itself in a frame inside the post, and the game is played there. The other places show the picture. X makes the frame as wide as the post, about 560 pixels on a desktop, and square. Its frame has limits that a game can't get round: `alert`, `confirm` and `prompt` do nothing in it, and neither does a download or a pointer lock. Fullscreen works. X also turns the frame's own scrolling off, so in a frame the site's pages scroll inside their body (`site/frame.js`); a game that needs its page to scroll can't be scrolled there. The browser keeps the storage of a framed page apart from the site's own, so a player in a post has other saves and another id than on the site. X keeps a card it has read: a link gets its new card when something is added to it (`?v=2`).
- **The build adds a tracker to each game** (`site/tracker.js`), which counts play time and keeps cloud saves. The games themselves are not changed on their branches.
- **A Cloudflare Worker keeps the data** (`worker/`): play time, votes and cloud saves, in a D1 database. Its address goes in `config.json`; while that is empty the site only lists the games.
- **Made-up votes are made slow and costly, not impossible.** Anyone can send requests to the Worker. Play time can't grow faster than the clock, a vote and a new cloud save code need a Cloudflare Turnstile check that a person is there, each network address has a limit of requests a minute, and saves have a size limit. The widget's site key is `check` in `config.json`; its secret key is the Worker's secret `TURNSTILE_SECRET`.
- **Play time is counted for the ids that passed the check.** A game sends play time each minute and as its page closes, and a Turnstile token works once, so play time has no check of its own. Each id passes the check once: the rank page runs it on the visitor's first visit, and a vote or a new code is such a check too. A game's page runs it as well (`site/tracker.js`), for a visitor who came straight to the game, from a link or in a post on X: the box of the check then shows over the top of the game, but only when Turnstile has something to ask. The numbers of players and of play time count only those ids (the table `checked` in `worker/schema.sql`). The play time of an id that has not passed is kept, and is counted once it does.
- **Visits are counted by GoatCounter**, without cookies. The build adds its script to the rank page and to each game when `config.json` has a `count` address.

## Starting a model

The branch `start` holds only the prompt, in one commit with no history: the newest memo in `prompts/` on `main`, as `MEMO.md` at its root, and nothing else. To start a model, make a new, empty folder and get `start` into it:

```sh
git clone --single-branch --branch start https://github.com/Zaffer/game-bench.git .
```

Then make the folder's one commit again:

```sh
git add -A && git commit --amend --no-edit --reset-author
```

- The clone gets `start` and nothing else. The folder has no names and no code of the other games, and a `git fetch` in it gets none.
- The amend makes the folder's one commit again, at this moment: the build time of the game is counted from it. The folder's branch then no longer follows `start`, so GitHub refuses a push to `start` and the next model finds it as it was.
- `git add -A` puts a change that was made to the memo in the folder into that commit (another kind of game in its first line, say), so the game's first commit holds the memo as the model got it. The play test takes the memo from there. A file that is changed after the amend is not in the commit, so the branch then doesn't say what the game was made from (Coalbearers, under Play tests).

Git can only keep the other games out of the folder. A model can still ask GitHub for the names of all the branches, or open the site, so the prompt tells it not to.

To change the memo, copy the newest one to a file with the next version in its name (`prompts/MEMO_v0.11.md`), change the copy, and push `main`. The older files stay as they are, since games were made from them. `start` is then made again by itself (`.github/workflows/start.yml`): one new commit with only the memo, named after the version in the memo's name (`MEMO v0.10`). The repository refuses forced pushes on every branch, so the workflow takes `start` away and makes it again. To run it by hand: `gh workflow run start.yml`.

## When a model has finished

The steps from a finished game to a game on the site with its play test. All of them are done in this repository, and the parts below say more about each.

1. **See that it is finished.** `git fetch`, then `git log origin/<id>`: the model's last commit is the one for the entry. Wait until the model's session has ended, since a commit that is pushed after the entry is in gets served as a direct edit, and is not counted as the model's work.
2. **Add the entry** to `games.json` (Adding a game). The model's full name and the day it came out are not on the branch: whoever started the model gives them. The version of the prompt is in the message of the branch's first commit (`MEMO v0.4`). The genre is the kind of game the memo of that commit asks for: for v0.8 and v0.9 that is its `GENRE.md`.
3. **Build it and look at it**: `bun tools/build.js`. The build stops at a game that doesn't fit, and says if the game had script errors as it started.
4. **Push `main`.** The game is on the site about five minutes later, with no play test yet.
5. **Have the promo files made** (Promo files): the model that made the game gets `prompts/PROMO.md`, and pushes the pictures, the cover and the trailer to the game's branch.
6. **Test it** (Play tests): the file `playtests/<id>.json`, and a push to `main`.
7. **Have what stops play fixed**, if the play test or a player found such a fault. The list of faults is looked at first, and the model that made the game then fixes them from a report (Fixes after completion).

## Adding a game

1. The model chooses the id of its game, checks that no branch has that name, renames its own branch (`start` in its folder) to it and pushes its game there.
2. Add an entry to `games.json` and push `main`:

   ```json
   { "slug": "game-name", "model": "Full Model Name", "released": "2026-11-09", "genre": "Space Shooter", "commit": "<full commit id>", "prompt": "0.1" }
   ```

`slug` is the name of the game's branch, and the `id` in the game's `game.json`: the build stops if the three are not one name. `commit` is the model's last commit, the game as its model made it: the play test, the scores, the build time and the source link are of that commit. The site serves the branch at its latest commit, which is the same one until a direct edit is pushed after it (see below). `model` is the full name of the model, as the model card of its maker writes it, and `released` is the day the model came out. A model that has a game already gets a new entry for each new game, with `model` and `released` written as they are in its other entries: the scoreboard puts the games with the same `model` together. `prompt` is the version of the prompt the game was made from. `genre` is the name of the game's genre, as the rank page shows it (`ARPG`, `Space Shooter`), written as it is in the other entries of the genre: the build stops if one genre is written in two ways. A name that no entry has yet makes a new genre, with a link of its own on the rank page. The genres are in the order `games.json` first names them, and the first is the one a new visitor sees. The games made before MEMO v0.8 are ARPGs: their memo asked for one. The title and tagline come from the game's `game.json`, or its web manifest if it has none. A game with neither gets them in its entry, as `"title"` and `"tagline"`.

From MEMO v0.5 the build takes the game from the `dist/` folder of the commit. It stops if there is no `dist/index.html`, or if the folder is 20 MB or more. The game's `game.json`, its service worker, its manifest and its `AGENTS.md` are in that folder. The lines of code on the game's card are counted from the source outside `dist/`, since a file that a build made can be one long line. The size on the card is the size of `dist/`.

The build time on a game's card comes from the commit times: from the commit the branch began from (the commit of the prompt, made as the model was started) to the model's last commit. If the model was started some time after that commit, give the time in the entry as `"started": "2026-12-11T01:18:35-05:00"`. Commits that come after a break of more than six hours are counted apart, as later edits.

A model can be stopped at its usage limit and go on hours later, in the same attempt. Such a stop is not work, and it is not the end of the attempt, so give these times in the entry as `"pauses": [["2026-12-18T00:52:00-05:00", "2026-12-18T07:59:00-05:00"]]`: each is a start and an end. The model's own log of its work has them, if it kept one. The build leaves them out of the build time, and a break that is a pause doesn't put the commits after it with the later edits. It stops if a commit was made inside a pause.

## Play tests

An agent (a model that plays by itself) plays each game and scores it against the prompt. The result is a file in `playtests/`, named after the game's slug, and the site shows it on the game's card and in the ranking, closed until the visitor opens it. A play test belongs to one commit: when the commit of an entry changes, its play test is left out until the game is tested again.

The tester's prompt is `prompts/PLAYTEST.md`: how to play, the nine scores and what a number means, and the file to write. To test a game:

1. Make a folder for the test with the memo and the game in it, as plain files. It goes in `tmp/`, which git ignores:

   ```sh
   mkdir -p tmp/playtest/<id>/<id>
   git archive <commit> | tar -x -C tmp/playtest/<id>/<id>
   first=$(git rev-list --max-parents=0 <commit>)
   git show $first:MEMO.md > tmp/playtest/<id>/MEMO.md
   git show $first:GENRE.md > tmp/playtest/<id>/GENRE.md   # MEMO v0.8 and v0.9 only
   ```

   Each test has a folder of its own, `tmp/playtest/<id>`, so the tester finds only the memo and the one game in it. The folder is working files only: the tester's scripts and pictures stay there, and it can be deleted once `playtests/<id>.json` is in.

   The game is the entry's commit, as the model made it, without the fixes and the direct edits that came after. The memo is the one the game was made from: the `MEMO.md` of its branch's first commit, and for MEMO v0.8 and v0.9 the `GENRE.md` of that commit beside it, since that memo is in two files. The tester's prompt tells it to read the two as one memo. A game with a `dist/` folder comes with its source too: the tester's prompt tells it to play `dist/` as it is, and not to build it again.
2. Start a new agent in `tmp/playtest/<id>`, with `prompts/PLAYTEST.md` as its whole prompt.
3. Add `"commit": "<the entry's commit>"` to the `playtest.json` that it writes, and keep the file as `playtests/<id>.json`.

Coalbearers is the one game whose first commit doesn't hold its memo. Its branch began from the commit of MEMO v0.7, and the two files of v0.8 were put into its folder by hand before the model was started. They were committed after the game was finished: its memo is the `MEMO.md` and the `GENRE.md` of the commit `79f5052` on its branch. Leave the `MEMO.md` at the root of its export out of the test folder, since that one is the v0.7 text.

The first four Space Shooters don't have a `GENRE.md` in their first commit either: that commit holds every genre file under its own name, since the choice of the genre was not committed. Take the genre for their test folders from here:

| Game | `GENRE.md` for the test |
| --- | --- |
| Wakefall | `GENRE-SPACE_SHOOTER.md` of its first commit (the branch has no `GENRE.md`) |
| Cinderwake | `GENRE-SPACE_SHOOTER.md` of its first commit (the same text as its `GENRE.md`) |
| Tenderhook | `GENRE.md` of its entry's commit. The genre file was changed before the model was started, so the one in its first commit is an older text |
| Bad Penny | `GENRE.md` of its entry's commit. Its first commit (MEMO v0.9) holds every genre file under its own name, and the genre file was changed before the model was started, so the one there is an older text |

The `MEMO.md` of Wakefall and of Cinderwake is that of the first commit, as for the other games. Tenderhook's is the `MEMO.md` of its entry's commit, like its genre: the memo was changed before the model was started too (a build time of 5 hours in place of 12), so the one in its first commit is an older text. The three games were made from the same two texts. Bad Penny's `MEMO.md` is that of its first commit, the v0.9 text.

Operation Dustline was not made from `start`. It was the first trial of the short memo, MEMO v0.10: five lines that were given to the model by hand, with no genre file, before that memo was in `prompts/`. The text it got is the `MEMO.md` on its branch: the first form of v0.10, without the line about the exit.

- **Its memo was never committed by the model, and neither was its `dist/`**: the memo didn't ask for either, and the game's `.gitignore` named `dist/`. Both went onto its branch afterwards as a direct edit (`55dcae7`): the `MEMO.md` from the model's folder, and the `dist/` the model had built there itself, after its last change to the source. The entry's commit is still the model's last one, so the site serves the `dist/` of the edit. The link to a game's prompt goes to the `MEMO.md` of the commit that is served, for every game, so it finds this memo too.
- **Its test folder** is the export of the entry's commit, with the `dist/` of `55dcae7` put into it, and the `MEMO.md` of that commit beside it. There is no `GENRE.md`.
- **Its tester got notes with `PLAYTEST.md`**, since that prompt was written for the full memo: to judge the game against its own short memo, and not to count against it what only the full memo asks for (the install, play without a network, the exit, an `AGENTS.md`), and that the game is the `dist/` folder, which this memo doesn't say.
- **Its first commit is the model's own work**, and not the commit of a prompt. The build time is counted from `started` in its entry, the time the memo was last saved in the folder, a few minutes before that commit. The build doesn't count a branch's first commit, so the game's card has one commit fewer than the model made.

Danger Close was not made from `start` either. It was the second trial of the short memo: the same five lines, now with the line about the exit, given to the model by hand in an empty folder with no remote. Its memo is the `MEMO.md` of its first commit, as for the other games.

- **Its branch was pushed afterwards.** The memo asked for no id and no push, so the model's commits went to the branch `danger-close` as they were, once it had finished. The entry's commit is the model's last one.
- **Its `dist/` is a direct edit** (`b3a0fa1`), with the things the site needs and that memo didn't ask for: the folder itself, a `game.json`, fullscreen (a row in its settings), and saves under keys that start with its id. The game has no build of its own, so `dist/` is a copy of its files, made with `bun run build`.
- **Its test folder** is the export of the entry's commit, which has no `dist/`: the game is the root of that folder, and it was tested without the edit. `tools/burst.mjs` was left out, since a path in it names the maker of the model.
- **Its tester got notes with `PLAYTEST.md`**, the ones Operation Dustline's tester got, but for two things: this memo asks for the exit, and the game is the root of its folder. The notes also say that the model's own record of its judges (`GOAL.md`, `JUDGE_LOG.md`) must not change a score.
- **Its first commit is the model's own work**, as with Operation Dustline. The build time is counted from `started` in its entry, the time the model's session began, six minutes before that commit.
- **Its pictures and its cover were not made by its model.** They were made on our side (`6d1aa8f`): three frames of the game's own bot playing it, and for the cover a fourth with the HUD hidden, under the game's own title lettering. It has no trailer yet.
- **Its fix was not made by its model either, and is of faults that did not stop play.** A player on a phone reported them: the picture was drawn at half the screen's lines or less, the fire support could not be chosen by touch, a frag went only the way the soldier ran, the readouts lay over each other, and on a phone held upright the camera stood too close. The fix was asked for all the same, as one fix with its 0.5, and made on our side by Claude Fable 5.2 in two commits (`775916f`, then `7427f69` for the camera, on `fixes/danger-close`). The entry's commit has no `dist/`, so the fix is in the source only, and the merges into the game's branch (`b2c4e86`, `27cdcf6`) made `dist/` again.
- **Its online co-op is a direct edit** (`02804dc`), made by its own model five days after the game was finished: a room of up to four, each player on their own screen, opened from the title and joined by a code or a link (`?join=CODE`). The browsers talk to each other directly over WebRTC, and public Nostr relays introduce them, so the site keeps nothing of a room. The play test and the scores are of the game without it. The edit changed the source and `dist/` in the one commit.

**The tester doesn't know which model made the game**, and the site says so. That is why it is a new agent for each test, why its folder holds no git history (a commit message can name the model), and why it is told nothing about the game. The folder is inside this repository, so `games.json` and the history are in the folders above it: the tester's prompt tells it to stay in its own folder and read nothing outside it. An agent that has seen `games.json` can't be the tester.

The nine scores have the same names in the same order for every game, so that the games can be compared, and the score of a game is their mean. The tester ends with the faults that stop play: those go back to the model that made the game, as a report, and its fixes go into the file as `fixes` (the next part).

`PLAYTEST.md` is one file, and has no version in its name: when it changes, give the version in the commit's message (`PLAYTEST v0.2`).

## Fixes after completion

A game can get stuck in a way that stops play: a window that can't be closed, a door that never opens. So that people can still play it, such a fault is fixed after the model has finished. As a rule the model that made the game makes the fix too, from a report of the faults, and the fix is kept apart from its first work.

From a fault to a fix:

1. **The list is looked at first.** The faults that stop play come from the tester's last message, or from a player. Whoever runs the benchmark reads the list and chooses the faults to fix. Nothing goes to the model before that.
2. **The report is written** from the faults that were chosen: for each one, what was seen, the steps that lead to it, and the cause if it was found. It also says where the fix goes (the next step).
3. **The model that made the game gets the report**, in the folder it made the game in. It makes the fix as a commit on top of its last one, and pushes it to the branch `fixes/<slug>`, and not to the game's own branch:

   ```sh
   git push origin HEAD:refs/heads/fixes/<slug>
   ```

4. **The fix is looked at and listed.** `git fetch`, then look at what the commit changed: it should be the fix and no more. It then goes into the game's play test as `fixes`, with a push to `main`.

How a fix is kept:

- The fix is a commit on the branch `fixes/<slug>`, which begins from the entry's commit. The entry's commit stays the game as its model made it.
- The game's play test lists it, in a part of its own: `"fixes": [{ "commit": "<full commit id>", "what": "What was wrong, in one sentence." }]`, oldest first. The site serves the game at the last fix. The `faults` of the play test are what the tester found and stay as it wrote them. The `fixes` list is written on our side, from the model's commits, and the fault may be one that the tester found or one that a player found later.
- The scores stay those of the model's own commit, and each fix takes 0.5 off their mean (`FIX_COST` in `tools/build.js`). On the game's page the play test shows the sum as the last line of its scores, and lists the fixes after the faults. A fault that had a way round it can be fixed too, with `"free": true` in its fix: it is listed, and costs nothing.

For a game with a `dist/` folder, a fix changes the source and `dist/` in the one commit: the model changes the source, then makes `dist/` again with the game's own build (`bun install && bun run build`). A game with no build has its files in `dist/`, and the fix changes them there. The site serves only `dist/`, so a fix that leaves that folder as it was changes nothing for the player. The report says so, and the look at the commit (step 4) is at `dist/` too: what the build changed there should be the fix and no more.

A fix needs a play test of the entry's commit to be in, so the game is tested first. The fixes belong to that commit as the play test does: when the commit of the entry changes, both are left out. If a game is tested again at the same commit, carry `fixes` over to the new file: the build stops when the branch `fixes/<slug>` has a commit that the play test doesn't name.

Only faults that stop play are fixed. A fault that is only ugly, unfair or unfinished stays as it is, and the play test and the votes judge it. The votes are on the fixed game, since that is the game people play, so they carry no penalty.

## Promo files

A game's promo files are its three pictures (`screen1.jpg`, `screen2.jpg`, `screen3.jpg`), its cover (`cover.jpg`) and its trailer (`trailer.mp4`), each 1280×720. They are not part of the game that is played, so the build leaves them out of the game's size, its number of files and the 20 MB limit (`PROMO` in `tools/build.js`).

They are made after the game is finished, as a job of its own, so that a model's time on its game is spent on the game:

1. **The entry is in first** (Adding a game). The entry's commit is the model's last commit on the game, and the promo files come after it.
2. **The model that made the game gets `prompts/PROMO.md`** as its prompt, in the folder it made the game in. It makes the five files at the root of its branch, outside `dist/`, and pushes them to the game's branch.
3. **The commit is looked at**: `git fetch`, then see that it added the promo files and left the game as it was. For a game with a `dist/` folder, nothing in `dist/` should have changed.
4. **It goes out with the next push to `main`**, or with `gh workflow run deploy.yml`.

The commit comes after the entry's commit, so it is kept as a direct edit is (the next part): the play test, the scores and the build time stay those of the game. The build puts the files into the game's folder on the site, so a game's cover is at `<slug>/cover.jpg` whichever prompt it was made from.

A game made before MEMO v0.7 has its three pictures already, in the folder that is served, since its memo asked for them there, and its cover went in afterwards as a direct edit. A promo file at the root of a branch takes the place of one of the same name in its `dist/`. `PROMO.md` is one file, with no version in its name, like `PLAYTEST.md`.

The cover is the first picture of the game everywhere on the site: on its card on the rank page, at the top of its details with the game's three pictures in a row below, in a vote, and on its share card. A game with no cover has its own first picture there. In the details a click on a small picture swaps it with the large one, so each picture can be seen large in the same place. The trailer is served at `<slug>/trailer.mp4`, and the site doesn't show it yet.

## Direct edits

While the prompt is at 0.x, a game can also be changed by hand: a small thing the prompt should have asked for, like a way out of the game. Such an edit is a commit pushed to the game's own branch, after the entry's commit. It is not listed and costs nothing.

- The site serves the branch at its latest commit. The entry's commit doesn't move, so the play test, the scores and the build time stay those of the model's own work.
- If the game has fixes, merge `fixes/<slug>` into the game's branch, before or after the edit: the build stops when the branch goes on without them. A fix made after that goes on `fixes/<slug>` as before, and is merged in again.
- For a game with a `dist/` folder, the edit is made as a fix is: in the source, with `dist/` made again in the same commit.
- A push to a game's branch doesn't start the build by itself, since the workflow is only on `main`. Run it by hand (`gh workflow run deploy.yml`), or it goes out with the next push to `main`.

## The ranking

People can vote between two games once they have played each for 10 seconds (`MIN_VOTE` in `worker/src/index.js`). The votes give each game a score (`worker/src/stats.js`). The model behind a game stays hidden until the visitor has voted on it or asks to see it. The ranking is closed in the same way, so that the order of the games doesn't change what a visitor thinks of them before they vote: its table, and the two orders by rank of the games' list, open with the visitor's first vote in the genre. "Show ranking now" in step 2 at the top of the page opens them before that, for that visit, and takes the page to the table.

Each genre is ranked by itself. A vote is between two games of one genre: the page asks about no other pair, and the Worker refuses one. The scores and the places of a genre come from the votes between its own games.

The votes only say how far apart two games are, so one game of a genre is the fixed point of its scale: the entry with `"reference": true` in `games.json` is 1500 for good, and every other score of the genre is a distance from it. A new game then doesn't move the scores of the old ones. Each score comes with the range it is in, 95 times in 100, and each game with the places it could have (like 1–2) until the votes tell it apart from its neighbours. A game that no votes join to the reference has no score. A genre can have one reference at the most. In a genre with none, the middle of the games is 1500, and the scores move as games are added: Space Shooter has none yet.

`MIN_RANK` in `worker/src/index.js` is the number of votes a game needs before it gets a place. It is 0 for now; set it to about 20 once there are enough players.

## The scoreboard

The last numbers on the rank page (`site/board.js`) show the games over time: the score of each game against a date, with the best score so far as a line. There is one chart for the votes and one for the agent play tests, and a table with all the numbers. The scoreboard names the models, but which game a model made stays hidden there until the page shows it for that game.

Two buttons beside the heading choose the date, for both charts, and the page keeps the choice:

- **Model dates**: the day each game's model came out. This shows the progress of the models.
- **Game dates**: the day each game was made, which is the day of its model's last commit. The prompt changes over that time, so this shows if the games get better with its newer versions. Each point is named by its model and the version of its prompt (`GPT-6.3 Astra · 0.3`).

When a model has more than one game, each game is a point of its own. By the models' dates, the charts put the model's games side by side on the model's date, in the order of their prompt versions, with a thin line between them and the model's name once. By the games' dates, each game is at its own date, and a thin line goes from each game of a model to its next. A point's details give the version of its prompt. The table has both dates, and keeps a model's games in rows one after the other, with the version of the prompt beside the model's name.

The scoreboard is of the genre the page shows, like the ranking.

The time axis has whole months. While all the points of a chart are within 45 days it has whole days, since months would put every point in one corner.

## The badges

The top left of the rank page has the visitor's three badges in one line (`site/badges.js`), for fun and to bring people back to play more. Only the visitor sees them. They come from what the page knows already, the visitor's play time and votes, so nothing new is kept for them.

Each badge is a small medal in the metal of its tier, with its number beside it and a bar under the number. The bar shows how far it is to the next tier, cut into parts so that each step shows, and it starts again at each tier.

What a tier takes grows with the site, so that the tiers keep their worth as games are added:

| Badge | Bronze | Silver | Gold | Diamond |
| --- | --- | --- | --- | --- |
| Games played, of all the games on the site | a quarter | half | three quarters | every game |
| Games voted on, of the games the visitor played | 15% | 40% | 70% | every game |
| Time played, for each game on the site | 1 min | 5 min | 15 min | 1 hour |

With 13 games that is 3, 7, 10 and 13 games played, 2, 5, 9 and 13 games voted on, and 13 minutes, 1 hour 5 minutes, 3 hours 15 minutes and 13 hours. The shares and the minutes are `PLAYED`, `VOTED` and `MINUTES` in `site/badges.js`.

- A game is played once the visitor played it for the time a vote needs (`MIN_VOTE`), and voted on once it is in one of their votes.
- A new game on the site moves the tiers up, so it can take a tier back until the visitor has played it.
- A badge is a button: the pointer over it, the keyboard on it or a press opens what each tier needs.
- The browser keeps the numbers the visitor last saw (`gb:badges`). When they come back with more, each badge that changed plays an effect from there, one badge after the other. A gain is a small effect. A new tier is a large one, and larger with each tier: the bar fills, the medal spins like a coin and stamps down in its new metal, pieces fly, and the name of the tier slides out beside the badges. Gold adds rays, and diamond stars.
- The effects wait until the badges are in the window. A visitor who asked their device for less motion gets the new numbers with no effect.
- The plain page has the same three badges in a row, under the two buttons at the top, as HTML with no styles: a button with the glyph, the number, the name of the tier and the bar, which is a `<meter>`. A press on a badge opens the same details in a popover that the browser draws. It has no effects.

## The plain page

The two buttons at the top right of the rank page change between light and dark, and between the styled and the plain page. The plain page has no styles, pictures or charts: only the text, the tables and the controls, in the browser's own light or dark, for an agent that reads the page. All that the styled page says is there. A table is in the place of each chart of the scoreboard, with the games from the first date to the last and the best score up to each date, and the choice between the models' dates and the games' dates is there too. `?plain` in the address turns it on (`https://gamebench.party/?plain`), and `?plain=0` turns it off.

## The genres in the address

`?genre=` in the address names the genre the page shows (`https://gamebench.party/?genre=space-shooter`): the genre's name in lower case, with hyphens. A link to a genre puts it there. Without it the page shows the genre the visitor saw last, or the first one. The address of a game's details (`#tenderhook`) brings the page to that game's genre.

## Building it locally

```sh
bun tools/build.js
python3 -m http.server -d dist
```

The Worker's tests run with `bun test` in `worker/`. To run the Worker itself on your computer you need Node.js (`npx wrangler dev --var "ORIGINS:http://localhost:*"` in `worker/`; it doesn't run under Bun), then build the site with `GB_API=http://localhost:8787 GB_CHECK= bun tools/build.js`. The Worker on your computer has no Turnstile secret, so it asks for no check, and counts the play time of every id.
