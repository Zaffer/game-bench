import type { Game } from "../sim/game";
import { Actor } from "../sim/types";
import { dist } from "../core/math";
import { KINDS } from "../sim/data";

export interface Hint { id: string; when: (p: Actor, g: Game) => boolean; done: (p: Actor, g: Game) => boolean; text: (k: (a: string) => string, dev: string) => string; b?: string[] }
const foe = (p: Actor, g: Game, r: number) => g.near(p.x, p.z, r, (a) => g.hostile(p, a) && a.kind !== "deer" && a.kind !== "hare");
/** Taught in the order they come up, by doing. */
export const HINTS: Hint[] = [
  { id: "move", when: (p, g) => g.time > 1.5 && p.speed < 0.5, done: (p) => p.speed > 3, text: (k, d) => (d === "pad" ? "Walk with the left stick." : d === "touch" ? "Drag on the left to walk." : `${k("up")}${k("left")}${k("down")}${k("right")} to walk. The mouse is where you look.`) },
  { id: "joss", b: ["coal", "strike"], when: (p, g) => !g.flags.joss && foe(p, g, 11).some((a) => a.squad?.id === "joss" && a.hp >= a.max), done: (p, g) => !!g.flags.joss || foe(p, g, 30).some((a) => a.squad?.id === "joss" && a.act === "warm"), text: (k) => `It is looking at your pot, not at you. ${k("coal")} throws it a coal. ${k("strike")} strikes.` },
  { id: "strike", b: ["strike"], when: (p, g) => foe(p, g, 8).some((a) => a.squad?.id !== "joss" || a.hp < a.max), done: (p) => p.act === "atk" && p.pl!.kills > 0, text: (k) => `${k("strike")} to strike. The third blow in a row is the big one.` },
  { id: "light", b: ["use"], when: (p) => p.pl!.use?.kind === "hearth", done: (_p, g) => g.map.hearths.some((h) => h.lit && !h.great), text: (k) => `Hearths take one live coal. ${k("use")} to give it.` },
  { id: "dash", b: ["dash"], when: (p, g) => foe(p, g, 6).some((a) => a.act === "wind"), done: (p) => p.act === "dash", text: (k) => `${k("dash")} to dash. Go through a blow as it lands and it cannot touch you.` },
  { id: "crack", b: ["heavy"], when: (p, g) => foe(p, g, 6).some((a) => a.crack > 0.4 || a.frozen > 0.4), done: (_p, g) => (g.flags.k_hollow ?? 0) + (g.flags.k_nipper ?? 0) + (g.flags.k_wolf ?? 0) > 5 && foe(_p, g, 6).every((a) => a.crack <= 0), text: (k) => `It's cracked. ${k("heavy")} for a heavy blow, and it shatters.` },
  { id: "stoke", b: ["stoke"], when: (p, g) => p.pl!.coals > 0 && p.act !== "down" && (p.hp < p.max * 0.6 || (p.hp < p.max - 14 && p.pl!.combatT > 1.5 && !foe(p, g, 9).length)), done: (p) => p.act === "stoke" || p.act === "hug", text: (k) => `Hold ${k("stoke")} to breathe in a coal and warm yourself. Better behind something.` },
  { id: "coal", b: ["coal"], when: (p, g) => p.pl!.coals >= 2 && foe(p, g, 10).length > 0 && p.pl!.kills >= 2, done: (p) => p.act === "throw", text: (k, d) => (d === "touch" ? `Slide from ${k("coal")} to throw a coal. Cold things burn. Some of them just want to be warm.` : `${k("coal")} to throw a coal. Cold things burn. Some of them just want to be warm.`) },
  { id: "guard", b: ["guard"], when: (p, g) => p.pl!.kills >= 2 && foe(p, g, 6).some((a) => a.act === "wind"), done: (p) => p.act === "guard", text: (k) => `${k("guard")} raises the lid. Do it just as the blow lands to turn it back, and wake a coal.` },
  { id: "working", b: ["w1", "w2"], when: (p, g) => p.pl!.kills >= 3 && p.pl!.coals >= 2 && foe(p, g, 8).some((a) => a.act !== "warm"), done: (p) => p.act === "cast", text: (k) => `${k("w1")} and ${k("w2")} are workings. They spend coals for something bigger.` },
  { id: "revive", b: ["stoke"], when: (p, g) => g.players.some((q) => q !== p && q.act === "down"), done: (p, g) => !g.players.some((q) => q.act === "down") || p.act === "hug", text: (k) => `They're down. Hold ${k("stoke")} beside them and share your warmth.` },
  { id: "pass", b: ["coal"], when: (p, g) => g.players.length > 1 && p.pl!.coals >= 4 && g.players.some((q) => q !== p && q.act !== "down" && q.pl!.coals <= 2 && dist(q.x, q.z, p.x, p.z) < 9) && !foe(p, g, 7).length, done: (_p, g) => (g.flags.tossed ?? 0) > 0, text: (k) => `Their pot is nearly empty. ${k("coal")} throws a coal, and a friend will catch it.` },
  { id: "eggpass", b: ["coal"], when: (p, g) => g.players.length > 1 && !!p.pl!.carryEgg, done: (_p, g) => (g.flags.passes ?? 0) > 0 || !g.flags.egg_out, text: (k) => `You cannot fight with this in your arms. ${k("coal")} throws it to them.` },
  { id: "map", when: (_p, g) => !!g.flags.leads && !g.story.dlg, done: (_p, g) => g.time > 1e9, text: (k, d) => (d === "touch" ? "The map has everyone you've heard about." : `${k("map")} for the map, your pack, and everyone you've heard about.`) },
  { id: "sneak", when: (p, g) => foe(p, g, 14).some((a) => a.squad?.state === "calm" && a.kind !== "warden" && !!KINDS[a.kind]?.cold && KINDS[a.kind]?.sense === "heat") && p.pl!.kills > 2, done: (_p, g) => g.time > 1e9, text: () => "They hunt by heat. Every coal in your pot is a light to them. Bait them with one, or go round." },
  { id: "hum", b: ["strike"], when: (p, g) => p.pl!.carryEgg && g.story.boss?.kind === "mother", done: (_p, g) => (g.flags.trust ?? 0) > 0.45 || !g.flags.egg_out, text: (k) => `${k("strike")} hums. When you see her coming, hum.` },
  { id: "ice", when: (p, g) => g.map.isWater(p.x, p.z) && dist(p.x, p.z, 128, 62) < 40, done: (_p, g) => g.time > 1e9, text: () => "Heavy blows and hot coals break the ice. That works on whoever is standing on it." },
];
