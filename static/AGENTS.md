# Playing Coalbearers as an agent

Coalbearers is a real-time action RPG. You carry live coals through a frozen vale, light hearths, and find out who stole the summer. You can play it two ways. Both use the same buttons a person has.

## 1. With a keyboard and mouse

Take screenshots, send keys. WASD walks, the mouse aims, left button strikes, right button is a heavy blow, Space dashes, Shift raises the lid (a guard), Q throws a coal, 1 and 2 are workings, hold R to warm yourself, E uses, talks and lights. Tab opens the map, Esc the menu. In menus: arrows or WASD, Enter to choose, Esc to go back. Menu text is ordinary DOM text.

## 2. With `window.coalbearers`

Run these in the page (Playwright `page.evaluate`, a console, a browser tool). Everything returns plain JSON.

```js
await coalbearers.start({ hero: 'maren' })   // maren, odd, ines or cob. { resume: true } carries on a save
coalbearers.pace('turns')                    // the world waits between your actions. 'live' never waits
coalbearers.look()                           // what is on the screen right now
await coalbearers.walk(dx, dz)               // on foot, up to 20 m, round obstacles. Stops if you are hit. ended: arrived, blocked, time, you were hit, menu opened, a menu is open
await coalbearers.act({ ... })               // hold or press buttons for a while, then look()
await coalbearers.next()                     // next line of talk, or close a page
await coalbearers.choose(i)                  // pick option i of look().menu.options
coalbearers.map()                            // the map page: hearths, leads, you
coalbearers.track(id)                        // follow a lead from map().leads
await coalbearers.open('pack')               // map, pack, journal or pause
coalbearers.status()                         // { storyComplete, ending, minutesPlayed, hearthsLit }
```

Distances are metres from you. `dx` is right on the screen, `dz` is **down** the screen. The camera never turns.

`act` takes: `move: [x, z]`, `aim: [x, z]` or `aimAt: foeId`, `ms` (game time, 20 to 6000), `stopOnHit`, and buttons as `tap` (pressed once), `hold` (for the whole time) or `mash` (over and over). Button names: `strike heavy dash guard coal w1 w2 stoke use lean dog`.

```js
await coalbearers.act({ mash: ['strike'], aimAt: 41, ms: 700 })               // a three-blow combo
await coalbearers.act({ tap: ['dash'], move: [-1, 0], ms: 250 })              // dash left
await coalbearers.act({ hold: ['stoke'], ms: 1100 })                          // burn a coal to warm up
await coalbearers.act({ tap: ['use'], ms: 200 })                              // whatever look().prompt says
```

## When the story is over

`coalbearers.status().storyComplete` becomes `true` when the main story ends, by either ending. The page also:
- fires a `coalbearers:complete` event on `window`, and logs `[coalbearers] main story complete: home` (or `kill`),
- sets `data-story="complete"` on `<html>`,
- resolves `await coalbearers.whenComplete()`.

You can keep playing afterwards. After the gentle ending, stand on the shore and `use` "Wave to her" to cross the water. The watch bell in Hob starts a Long Night (hold the hearth against waves), the Hollow opens in the north-east (deeper each time), and there are bouts, cards, wolves and turnips. Ask Isolde Marrow "How long until winter?" for the replayable part: pick one of three weathers, then every hearth but Hob's goes out, your tempers are gone, and you light four hearths (each gives a temper), ring the watch bell with four or more lit, hold four waves and beat the Pallbearer. `status().winter` shows how far you are and `status().wintersSeenOff` counts them. When his box is open it takes your coals and pulls you in: throw two coals into it, or break it. None of that is needed for `storyComplete`. The story takes most people under an hour.

## How not to freeze

- **Warmth is health and coals are everything else.** Coals are ammunition, medicine and light. Striking wakes them back up, so fight to refill.
- Watch `foes[].state`. When it says `about to strike`, `landsInMs` is how long you have. Dash **through** the blow, or raise `guard` so that it is up when the blow lands: `act({ hold: ['guard'], aimAt: id, ms: landsInMs + 150 })`. Raising it in the last 200 ms turns the blow back completely. A `tap` is too short to block with. `striking` means it is landing now. `cannotBeBlocked` means dash.
- If something takes hold of you, `look().prompt` reads "Shake it off": `mash: ['dash']`. A plain pink mark can be turned with the lid; a red one with stripes is the kind that `cannotBeBlocked`.
- When the fire offers you a permanent change, `next()` puts it off. It will still be there at the next lit hearth.
- Three light blows end in a big one. `hazards[].landsInMs` is the same for marks on the ground: be outside `radius` by then. When a foe is `cracked open` or `frozen`, a `heavy` blow shatters it.
- Cold things hunt by heat. A thrown coal burns them, or baits them away. Some of the frozen dead only want to be warm: throw one a coal, wait, and it lies down in peace.
- Light every hearth you pass (stand by it, `use`, costs one coal). It heals you, saves the game, and lets you choose a permanent change.
- Follow `look().lead`. If it is off screen it gives a `direction`; walk that way in steps of 10 to 20 m.
- After the great fire in Hob you will have three people to find, in any order: in the Glass Orchard (east), the Deep Seam (west) and the Drowned Bell (south-west). Hear all three out, go back to Isolde Marrow in Hob, then decide. Read what people say: there is more than one way to finish most fights, and gentler ways are usually shown as a bar or a line of talk.
- Carrying the thing from the hearth, you cannot fight, and `strike` hums instead. Out on the ice, let the shape under the ice come close and then hum, or put it down (`use`) and stand well back. When she comes up she sings a line, low and high; `look().boss.tune` holds the notes as a person sees them, `strike` for low and `heavy` for high. Wait for "your note", then press them in order, one tap at a time. Three lines and she knows you; `look().boss.listening` shows how it is going. You cannot reach the stones in the middle until it is full.
- On ice, the black patches are open water. Walking stops at the edge; dashing or being knocked does not. Standing still near a fire or a coal melts what you stand on.
- `others[]` called "a neighbour" are Hob going about its day. They say things as you pass; there is nothing to press.
- Hob itself is safe. You can rest, trade with Una, eat with Bettany, and play cards there.
- Low mounds in deep snow may be the frozen dead, lying still. Heat and running feet wake them. A thrown coal wakes them from a distance; walking slowly round them does not.
- In the Black Pines (south-east) an old wolf watches before he decides. Three gifts of meat on the flat stone in his clearing settle it without a blow. If it comes to a fight he goes under the snow: he cannot dig where the ground is thawed, so throw coals at your own feet. When he sits down, you are asked what to do.
- Lit hearths have uses besides safety. At the Bath Hearth you can get into the water (the prompt by the pool); a minute in it halves the cold for some time. Move or dash to get out.
- At the North Watch (far north-east) five frozen wardens stand at their posts. They are not enemies unless you get a name wrong. Read the roster on the table by the Watch Hearth, use "Look closer" on each of them, match what you see to the notes, and say that name. Each one costs a coal for the lantern.
- The Grey Abbot walks outside the Drowned Bell. Vesper comes out when he is gone.
- In the Hollow, a way down may be chalked with what is wrong below. Those floors pay double. If `look().coldBreathesOutInMs` appears, throw a coal at your feet and stand by it.
- Between Long Nights you can build on the eight marked places on Hob's four lanes ("Shore up the north road" and so on), once the great fire is lit and you have met Una: stakes, a slag trough that burns once a wave, or a stove the cold stop at. They cost bog iron, wear down, and can be mended.
- Things happen on the roads between places: a stovepipe that talks, an ox stuck in ice, a cart under attack, frozen people walking in a line. `prompt` tells you what you can do; most cost one coal and nobody has to be fought. When Suet runs ahead and barks, follow him to what he has found. All of it is optional.
- **Fishing.** By the mill pond east of Hob's square (and in two other places) there is a stool by a hole in the ice. `use` to sit. `look().you.fishing.float` tells you what the float is doing. When it says `under: strike now` you have under a second to `strike`. Then hold `strike` to haul in, and let go whenever it says the fish is running: at `lineStrain` 1 the line parts. Dash to get up. Fish can be cooked at any lit hearth, or taken to Bettany.
- If a winter is too bitter, a person would open Settings and make it gentler. So can you. There are five, from a gentle one to the worst.
- In the Hollow, every fourth floor has a keeper, and the way down stays shut until it falls. Tempers found below are lent: climb out on your own feet and you keep one. The crew's rope takes you straight to a hearth already reached, but what it lends you goes back unless you clear a floor after it.

## After the story
- The board by the longhouse door ("What Hob needs") is the long game: sixteen things for the town, paid for in scrip and materials, most of them asking you to have done something first. `use` it, then `choose(i)`; the text of each row says what it does and what it still wants.
- Long Nights are numbered, and each says beforehand what is different about it. Every fifth has two of the worst at once. Mags's bouts are a ladder of six ("What's on the card?").
- In the Hollow, tempers taken below are lent. Climb back out alive and each of you keeps one; fall, and they stay down there with half of what you picked up. The rope at the top goes down to the deepest hearth you have reached.
- The last thing on the board is a dancing floor. Then ask Isolde Marrow "About the dance." She calls four steps and you do them back: `look().dance` shows what has been called so far and `answerIn`; when all four are there, `answer(["in","out","in","clap"])` puts your feet down on the beats. Steps are in, out, left, right, clap; "-" is a beat you leave to your partner. The last figure is eight long. You can equally do it with `act`, live.

## People with names
Some of the Hearthless remember who they were. A name appears over them and they fight like nobody else: a bandmaster who counts the others in, a man who is afraid of dogs, two brothers who pick each other up. The line on the left says what to do about it. Laying one to rest at a hearth or a warm place tells you how their story ended.

## Fair play

The interface shows what a player can see and does what a player can do. Please do not edit saves or reach into the page's internals. Winning that way is not winning, and the story is better if you hear it.
- After the first testimony Una also sells things for the town (`buy` ids that start with `gift:`). They are for pleasure: a bench two can sit on, a swing, bunting, an oven with a free loaf.
- `lean` shows which way the heat is drawn: sparks from your coals drift towards what is stealing it.
- Mags will teach you to turn a blow with the lid (raise `guard` just as it lands) once you have met her.
- If you are down in company you can still crawl, and pressing `strike` bangs on your lid so that the others hear where you are.
- Poles with a red rag mark five tins that two bearers left each other. Each has its own small catch: ice to melt, two plates to warm at once (stand on one with coals, throw a coal on the other), ice that breaks under more than one coal, a tin found by leaning, a rope to haul like a fish. They lead to somebody.
