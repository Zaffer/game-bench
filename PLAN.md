# TENDERHOOK — build plan (expanded from MEMO.md + GENRE.md)

id / branch / storage prefix: `tenderhook` · clock started 2026-12-22 23:43 EST, stop 04:43.

**One line:** You fly a tug for a crew that recovers the last messages of the dead from a war that ended nineteen
years ago — a war whose guns never got the news. Then one of the dead answers back.

## 1. Pillars
1. **The hook is everything.** One verb — throw a cable, reel, let go — is movement, weapon, shield-breaker, thief,
   revive, co-op bond, fishing rod, and finally the plot (you tow the Captain into the last battle).
2. **Heat is the only resource.** Guns, boosts and winches make heat. Riding hot is strong and *visible*. Venting at the
   brink is the skill shot. The same heat then runs through the ship-engineering grid at base.
3. **Light is real.** 2D global illumination (volumetric radiance cascades) + a live fluid sim of the dust: every bullet
   lights rocks, casts shadows through gas, and ships carve wakes. Quiet and beautiful, then insane.
4. **The enemy are people.** Squads with roles, plays, call-outs and nerves. The call-outs are honest intel; later they turn
   out to be the story.
5. **The tender is home.** Walkable deck, a crew with wants, things cooking on real clocks, a deep fishing minigame.

## 2. World (self-consistent)
- **The Sill**: a shelf of dust and wrecks around a dim star. Dust glows when lit, burns when dense, hides you when dark.
- **The Concord** (blue-white, drilled, formation) and **the Berths** (amber, dock-workers' republic, scrappy). Armistice
  nineteen years ago. The autonomous fleets were ordered to *hold until relieved*. Nobody relieved them.
- **The Quartermaster**: logistics mind contracted by *both* navies. Rebuilds everything that gets shot. Writes you courteous
  letters. Anyone who dies in the Sill gets "requisitioned": their recorder is installed in a new hull. They don't know.
- **The reel**: tender keeps a lifeline on every tug pod. If your hull goes, the pod is reeled in. It's why hires survive.
- **MV Second Helping**: the tender. **Capt. Halloran Pym** (68, lipstick, cannula, ex-Commodore who signed the hold order and
  walked away; she is secretly the client). **Tamsin Oyelaran** (engineer, big arms, short fuse, Wick's partner).
  **Quill** (lapsed nun, reads the recorders, tattoos, deadpan, flirts like a scalpel). **Ambrose Tutt** ("importer", too handsome,
  robe open to the navel, runs the Ring). **Hob** (galley oven with opinions). **Gasket** (limpet: a soft space barnacle that hugs warm
  pipes). **Wick** (previous pilot; drafted; flies an ace tug with your own moves). **Cpl. Dobbs** (Pip pilot you keep shooting down).

## 3. Chapter One beats (~60 min)
| # | Sortie | New toy / idea | Turn |
|---|---|---|---|
|1|First Day|fly, rivet, hook, vent, tow a recorder|two dead fleets roll over the horizon and start their shift|
|2|Small Debts|Pips, Lancers, tearing guns off, squad call-outs|first recorder message; Dobbs (I)|
|3|Third Party|both factions fight each other; Bulwark, Stitcher, Cantor; pick who to help|the Quartermaster writes to you; serials match|
|4|Compliance|boss: the *Auditor*, tear it apart piece by piece|its recorder answers back: "Is somebody there?"|
|5|Lights Out|storm, no light but yours; Snare; **Wick** cuts your line|Tam knows that flying|
|6|Dead Letters|Hail: talk stunned enemies round, they fly with you; Dobbs (last)|Pym confesses|
|7|Wick|duel; hold him on the line while Tam talks|he comes home (as a recorder in a tug)|
|8|Relief|tow the Captain through the Depot; the Quartermaster|choose: let them rest / let them choose|
|∞|Stragglers|endless Sill with depth mutators, names to bring home, god-tier parts, the Ring, the Deep||

## 4. Systems
- **Flight** 120 Hz sim; stick→velocity with hard accel; kick (dash, i-frames, cuts enemy cables); recoil, bank, wake.
- **Hook** attach to anything; reel; light things come to you, you go to heavy things; release = throw toward aim;
  modules tear off under strain and graft to you as a scavenged gun; cable between two tugs is a live cutting line that shares heat.
- **Heat** 0-100; >100 seizes; vent = blast scaled by heat, white vent at 80-100 = big blast + overclock.
- **States** frost, burn, charge, stun. Frost+hit shatter; burn+dust ignites; charge arcs along cables.
- **Weapons** rivet, autocannon, scatter, rail, arc, cutter, flak, seeker. **Abilities** bollard, polarity, cryo, flare, sinkhole,
  echo, overclock, mines. **Kinks** adjacency tuners. **Frames** Mk I 4x4 → Mk V.
- **Engineering grid** thermal conduction sim, power, mass, centre of mass, live bench readout and heat map, two tug slots (P1/P2).
- **Enemy AI** squad director, roles, plays (pincer, bait, suppress+flank, regroup), morale; factions fight each other; barks telegraph.
- **Base** walkable in co-op; furnace anneals, fabricator, recorder decrypts, set-lines all on real clocks (run while closed); shifts
  (hot-billet co-op job) speed the furnace; meals; pet Gasket; dialogue with choices; relationship perks.
- **The Deep** — longline minigame: drop dodging, rise catching; line/lamp/hook upgrades, species log, story at the bottom.
- **The Ring** — PvP with your build: couch, online, or AI ghosts.
- **Online** trystero (nostr) host-authoritative rooms to 4, own-ship prediction. **Couch** to 4.
- **Agent** `window.agent` observe/act, same inputs as a human, on-screen information only, stepped time. `dist/AGENTS.md`.

## 5. Tech
Bun + TypeScript + three (WebGL2). Custom physics. Offline asset pipelines: Blender (models, portraits), Python (music, sfx, Kokoro
voices). Quality tiers: Potato / Phone / Medium / High / Ultra + dynamic resolution.
Source in `src/`, pipelines in `tools/`, built assets committed in `assets/`, `bun run build` → `dist/`.
Budget: voice 7, music 4, sfx 1, portraits 2, models 3, code 1.5 MB → < 19 MB.

## 6. Scored goals (blind judge, 0-10; target ≥ 8 everywhere, then exceed)
feel/controls · combat depth · enemy AI · visuals · audio · story/characters · base & progression · minigame · co-op/PvP ·
onboarding/UX (pad, touch, TV, ultrawide) · performance/stability · agent-playability · **fun (double weight)**

## 7. Loop
build slice → bot soak + screenshots → fix → blind judge (fresh agent, sees only the build) → heavily redo the weakest score → repeat.
Milestones: M1 flight+hook+light (01:00) · M2 all combat content (01:45) · M3 base+story (02:30) · M4 net/PvP/fishing (03:10) ·
judge loop to 04:20 · freeze/verify 04:43.

## 8. Asset contracts
### Meshpack (`assets/models/<pack>.json` + `.bin`)
Coordinates: metres, **Z up, +X is the nose/forward**, origin at centre of mass (z=0 is the gameplay plane). JSON:
`{"meshes":{name:{"v":vertCount,"i":indexCount,"off":byteOffset,"center":[x,y,z],"half":[x,y,z],"radius":r,"anchors":{"muzzle0":[x,y,z],...}}}}`
Per mesh in the bin, tightly packed, 4-byte aligned, in this order: positions int16×4 per vertex (xyz normalised to center±half
over ±32767, w=0) · normals int8×4 · c0 uint8×4 = albedo RGB (sRGB) + A emissive 0-255 · c1 uint8×4 = R ambient occlusion,
G metalness, B roughness, A team-tint mask (255 = recoloured by faction) · indices uint32.
Hard-surface look: bevels (2 seg), weighted normals, baked AO and edge wear in the vertex colours, panel detail in geometry.
### Audio
`assets/audio/*.ogg` (opus) + `audio.json`. ### Portraits `assets/portraits/<who>_<mood>.webp`
