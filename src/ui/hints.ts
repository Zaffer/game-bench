import type { Game } from "../sim/game";
import { Actor } from "../sim/types";
import { dist } from "../core/math";

export interface Hint { id: string; when: (p: Actor, g: Game) => boolean; done: (p: Actor, g: Game) => boolean; text: (k: (a: string) => string, dev: string) => string; touch?: string }
const foe = (p: Actor, g: Game, r: number) => g.near(p.x, p.z, r, (a) => g.hostile(p, a) && a.kind !== "deer" && a.kind !== "hare");
/** Taught in the order they come up, by doing. */
export const HINTS: Hint[] = [
  { id: "move", when: (p, g) => g.time > 1.5 && p.speed < 0.5, done: (p) => p.speed > 3, text: (k, d) => (d === "pad" ? "Walk with the left stick." : d === "touch" ? "Drag on the left to walk." : `${k("up")}${k("left")}${k("down")}${k("right")} to walk. The mouse is where you look.`) },
  { id: "strike", when: (p, g) => foe(p, g, 8).length > 0, done: (p) => p.act === "atk" && p.pl!.kills > 0, text: (k, d) => (d === "touch" ? "The big button strikes. Three in a row hits hardest." : `${k("strike")} to strike. The third blow in a row is the big one.`) },
  { id: "light", when: (p) => p.pl!.use?.kind === "hearth", done: (_p, g) => g.map.hearths.some((h) => h.lit && !h.great), text: (k, d) => (d === "touch" ? "Tap the words to give it a coal." : `Hearths take one live coal. ${k("use")} to give it.`) },
  { id: "dash", when: (p, g) => foe(p, g, 6).some((a) => a.act === "wind") && p.pl!.kills > 0, done: (p) => p.act === "dash", text: (k, d) => (d === "touch" ? "Dash through a blow as it lands and it cannot touch you." : `${k("dash")} to dash. Go through a blow as it lands and it cannot touch you.`) },
  { id: "crack", when: (p, g) => foe(p, g, 6).some((a) => a.crack > 0.4 || a.frozen > 0.4), done: (_p, g) => (g.flags.k_hollow ?? 0) + (g.flags.k_nipper ?? 0) + (g.flags.k_wolf ?? 0) > 5 && foe(_p, g, 6).every((a) => a.crack <= 0), text: (k, d) => (d === "touch" ? "It's cracked. Hit it with a heavy blow and it shatters." : `It's cracked. ${k("heavy")} for a heavy blow, and it shatters.`) },
  { id: "stoke", when: (p) => p.hp < p.max * 0.6 && p.pl!.coals > 0 && p.act !== "down", done: (p) => p.act === "stoke" || p.act === "hug", text: (k, d) => (d === "touch" ? "Hold the heart to breathe in a coal and warm yourself." : `Hold ${k("stoke")} to breathe in a coal and warm yourself. Better behind something.`) },
  { id: "coal", when: (p, g) => p.pl!.coals >= 3 && foe(p, g, 10).length > 0 && p.pl!.kills >= 3, done: (p) => p.act === "throw", text: (k, d) => (d === "touch" ? "Hold and drag the coal to throw it. Cold things burn. Some of them just want to be warm." : `${k("coal")} to throw a coal. Cold things burn. Some of them just want to be warm.`) },
  { id: "guard", when: (p, g) => p.pl!.kills >= 5 && foe(p, g, 6).some((a) => a.act === "wind"), done: (p) => p.act === "guard", text: (k, d) => (d === "touch" ? "Raise the lid just as the blow lands to turn it back, and wake a coal." : `${k("guard")} raises the lid. Do it just as the blow lands to turn it back, and wake a coal.`) },
  { id: "working", when: (p, g) => p.pl!.kills >= 7 && p.pl!.coals >= 3 && foe(p, g, 7).length > 1, done: (p) => p.act === "cast", text: (k, d) => (d === "touch" ? "Workings spend coals for something bigger." : `${k("w1")} and ${k("w2")} are workings. They spend coals for something bigger.`) },
  { id: "revive", when: (p, g) => g.players.some((q) => q !== p && q.act === "down"), done: (p, g) => !g.players.some((q) => q.act === "down") || p.act === "hug", text: (k, d) => (d === "touch" ? "They're down. Hold the heart beside them." : `They're down. Hold ${k("stoke")} beside them and share your warmth.`) },
  { id: "map", when: (_p, g) => !!g.flags.leads && !g.story.dlg, done: (_p, g) => g.time > 1e9, text: (k, d) => (d === "touch" ? "The map has everyone you've heard about." : `${k("map")} for the map, your pack, and everyone you've heard about.`) },
  { id: "sneak", when: (p, g) => foe(p, g, 13).some((a) => a.squad?.state === "calm") && p.pl!.kills > 10, done: (_p, g) => g.time > 1e9, text: () => "They hunt by heat. Every coal in your pot is a light to them. Bait them with one, or go round." },
  { id: "ice", when: (p, g) => g.map.isWater(p.x, p.z) && dist(p.x, p.z, 128, 62) < 40, done: (_p, g) => g.time > 1e9, text: () => "Heavy blows and hot coals break the ice. That works on whoever is standing on it." },
];
