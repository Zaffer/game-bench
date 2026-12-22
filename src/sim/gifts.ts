import type { Game } from "./game";
/** Things for Hob: what you do with scrip once your own coat fits. Una makes them; you can see and use every one of them in the square. */
export interface Gift { id: string; name: string; desc: string; price: number; done: string }
export const GIFTS: Gift[] = [
  { id: "bench", name: "For Hob: a bench by the fire", desc: "Seats two. There has been nowhere to sit since the first winter, when they burned the old one.", price: 6, done: "There is a bench by the great fire. It seats two." },
  { id: "swing", name: "For Hob: a swing", desc: "Una says it is for whoever wants it. It is exactly Pip's height.", price: 9, done: "There is a swing on the green. Pip has already been told not to stand on it." },
  { id: "flags", name: "For Hob: bunting", desc: "Cut from eleven years of worn-out coats. Everybody will find a bit of somebody they knew.", price: 12, done: "There is bunting over the square. People keep stopping under it." },
  { id: "oven", name: "For Hob: a bread oven", desc: "Out in the open, so nobody has to ask. A loaf warms you for a good while.", price: 18, done: "There is an oven in the square, and there is always a loaf in it." },
];
export const SWING = { x: 119.4, z: 147.2, f: 0.5 }, OVEN = { x: 135.8, z: 142.4 }, BENCH = { x: 122.9, z: 139.1, f: 1.05 }, POLES: [number, number][] = [[118.4, 143.6], [126.6, 147.6], [135.6, 147.4], [139.4, 141]];
export const has = (g: Game, id: string) => g.mapId === "vale" && !!g.flags["gift_" + id];
/** Una will not take money for the town from people who have not done anything for it yet. */
export const offered = (g: Game) => (g.story.heard() || g.flags.ended ? GIFTS.filter((q) => !g.flags["gift_" + q.id]) : []);
