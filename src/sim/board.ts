import type { Game } from "./game";
import type { Story } from "./story";
import type { Node } from "./text";
import type { Actor } from "./types";
import { GIFTS, has } from "./gifts";
import { FISH } from "./fish";

/**
 * What Hob needs. After the ending, the town is the thing you are building: each job costs scrip and something
 * that only comes from one of the things there are to do, and each stands in the square afterwards and does something.
 * flags gift_<id>, the same as the four small ones Una makes.
 */
export interface Job { id: string; name: string; /** What it is, and what it does. */ desc: string; scrip: number; items?: [string, number][]; /** Something you have to have done. */ after?: [string, (g: Game) => boolean]; x: number; z: number; f?: number; says: [string, string][] }
const F = (g: Game, k: string) => g.flags[k] ?? 0;
export const kinds = (g: Game) => FISH.filter((f) => !f.junk && F(g, "f_" + f.id)).length;
export const cardWins = (g: Game) => Object.keys(g.flags).reduce((s, k) => s + (k.startsWith("cw_") ? F(g, k) : 0), 0);
export const BOARD = { x: 132.4, z: 133.1, f: -0.25 };
export const JOBS: Job[] = [
  { id: "lamps", name: "Lamps on the four roads", desc: "Every brazier is already lit when a Long Night starts.", scrip: 25, items: [["wax", 2]], x: 128, z: 122, says: [["pip", "That's all four roads. You can see people coming now."], ["pip", "I know it's mostly not people."]] },
  { id: "kennel", name: "A kennel", desc: "Suet comes back from it with ideas. He bites harder, and twice as often.", scrip: 30, items: [["meat", 3]], x: 134.9, z: 129.9, f: 0.35, says: [["pip", "I've put his name on it."], ["pip", "And then there was room, so I put mine."]] },
  { id: "ring", name: "A boxing ring", desc: "Ropes, corners and a bell. Mags will stop fighting only you, and start selling tickets.", scrip: 35, after: ["beat Mags once, in the square", (g) => F(g, "magswins") > 0], x: 133.6, z: 161.4, says: [["mags", "Ropes! Actual ropes! I've been leaning on the rain barrel for three years."], ["mags", "Right. Wednesday. I've told everybody. I've told some people twice."]] },
  { id: "table", name: "A long table", desc: "Eat outside, all of you at once. Hob sits down to a hot meal before every Long Night.", scrip: 45, after: ["land three kinds of fish", (g) => kinds(g) >= 3], x: 122.4, z: 160.8, f: 0.04, says: [["bettany", "Sixteen can sit at it. There's forty-two of us. That isn't a mistake, love."], ["bettany", "That's so you have to budge up."]] },
  { id: "frame", name: "Glass over the turnips", desc: "They water themselves, and come up in half the time.", scrip: 45, after: ["pull three turnips", (g) => F(g, "pulled") >= 3], x: 123.2, z: 151, says: [["una", "Tam's glass. He said he never wanted to look at another sheet of it, and then he stood there and told me I was cutting it wrong."], ["una", "It's got a turnip in it. I think it suits it."]] },
  { id: "timber", name: "Green oak", desc: "What you build on the lanes takes half the wear, and is mended by morning.", scrip: 60, items: [["bogiron", 6]], x: 122.2, z: 125.6, says: [["una", "Pegged, not nailed. It'll come apart when I do."]] },
  { id: "wall", name: "A wall for the names", desc: "Everybody you have laid to rest is on it. From now on each of them leaves you a coal.", scrip: 60, after: ["lay twelve to rest", (g) => F(g, "rested") >= 12], x: 121, z: 129.8, f: 0.3, says: [["marrow", "All the ones you've told Pip about. He did the lettering. The N's are his own."], ["marrow", "I had a list too. It was shorter, and I never put it on a wall."]] },
  { id: "tower", name: "A watchtower", desc: "Nessa Brand sits up there on a Long Night with a bow and a flask, and does not miss.", scrip: 75, items: [["bogiron", 6]], after: ["hold a Long Night to dawn", (g) => F(g, "nights") > 0], x: 135.2, z: 124.2, f: -0.2, says: [["nessa", "From up there I can hit the gatepost at the pass."], ["nessa", "I'm not saying I have. I'm saying somebody should go and look at the gatepost."]] },
  { id: "hammer", name: "A trip hammer", desc: "Una can put one more edge on a tool than anybody has any business owning.", scrip: 90, items: [["bogiron", 8]], after: ["go four floors down the Hollow", (g) => F(g, "deepest") >= 4], x: 144.2, z: 138.6, f: -0.5, says: [["una", "Water, a wheel and a rock. It's taken me eleven years because I hadn't got a wheel."], ["una", "…Or water."]] },
  { id: "chime", name: "A chapel bell", desc: "Rung once on a Long Night, it stops every one of them where they stand.", scrip: 110, after: ["go eight floors down the Hollow", (g) => F(g, "deepest") >= 8], x: 120.7, z: 134, f: 0.2, says: [["none", "Sister Vesper has walked up from the marsh to see it hung. She has brought her own ladder."], ["vesper", "It isn't the old one. The old one can stay where it is. This has only ever been rung for dinner."], ["vesper", "Ring it on a bad night, and they stop. I think they're counting."]] },
  { id: "school", name: "A door for the school", desc: "Each of you is offered a temper. There is also a school.", scrip: 130, after: ["win five games of cards", (g) => cardWins(g) >= 5], x: 142.4, z: 149.6, f: -0.3, says: [["pip", "I've got the key. I've had it since I was four. I never told anybody, but there wasn't a door."], ["pip", "There's a door."], ["none", "Pip locks it, and unlocks it. Pip goes in, and comes out again. This goes on for some time."]] },
  { id: "boards", name: "A dancing floor", desc: "There was always a dance at midsummer. Ask Isolde Marrow about it when the boards are down.", scrip: 200, after: ["ten other things on this board", (g) => built(g) >= 10], x: 128, z: 146, says: [["marrow", "There was a dance, at midsummer. I stopped it the first year. It seemed a waste of lamp oil."], ["marrow", "Come and find me when it's getting dark. I've forgotten which foot."]] },
];
export const built = (g: Game) => GIFTS.filter((q) => has(g, q.id)).length + JOBS.filter((q) => q.id !== "boards" && has(g, q.id)).length;
export const ALL = GIFTS.length + JOBS.length;
export const boardOpen = (g: Game) => !!g.flags.ended && g.mapId === "vale";
const NAME: Record<string, string> = { scrip: "scrip", bogiron: "bog iron", wax: "wax", meat: "meat" };
const affords = (st: Story, q: Job) => st.has("scrip") >= q.scrip && (q.items ?? []).every(([k, n]) => st.has(k) >= n) && (!q.after || q.after[1](st.g));
export type Row = { id: string; name: string; desc: string; cost: string; ok: boolean; fresh?: boolean; done?: boolean };
/** What is on the board tonight: what you could do now, what you could do after something, and what is standing. */
export function jobs(st: Story): Row[] {
  const g = st.g, o: Row[] = []; for (const q of GIFTS) o.push({ id: "gift:" + q.id, name: q.name.replace(/^For Hob: ./, (s) => s.slice(-1).toUpperCase()), desc: q.desc, cost: `${q.price} scrip`, ok: st.has("scrip") >= q.price, done: has(g, q.id) });
  for (const q of JOBS) { const wait = q.after && !q.after[1](g); o.push({ id: "job:" + q.id, name: q.name, desc: wait ? `${q.desc} First: ${q.after![0]}.` : q.desc, cost: [`${q.scrip} scrip`, ...(q.items ?? []).map(([k, n]) => `${n} ${NAME[k]}`)].join(", "), ok: affords(st, q), done: has(g, q.id) }); }
  return o.filter((q) => !q.done).sort((a, b) => +b.ok - +a.ok).concat(o.filter((q) => q.done).map((q) => ({ ...q, ok: false, cost: "done", desc: q.desc })));
}
export function raise(st: Story, id: string, p: Actor) {
  const g = st.g, q = JOBS.find((y) => y.id === id); if (!q || has(g, id) || !affords(st, q)) { g.ev("deny", 0, 0); return; }
  if (st.unv) return; void p; st.unveil(q.x, q.z, () => {
    if (!affords(st, q)) return; st.give("scrip", -q.scrip); for (const [k, n] of q.items ?? []) st.give(k, -n); g.flags["gift_" + id] = 1; g.ev("built", q.x, q.z, { p: 3 }); st.people();
    st.later("job_" + id); if (id === "school") st.later("schoolday"); g.ev("save", 0, 0);
  }, id === "ring" ? 1.75 : id === "boards" ? 1.6 : id === "table" ? 1.2 : 1);
}
/** What cannot be walked through, once it is there. */
const SOLID: Record<string, [number, number, number][]> = { kennel: [[0, 0, 0.7]], table: [[-1.8, 0, 0.55], [-0.6, 0, 0.55], [0.6, 0, 0.55], [1.8, 0, 0.55]], wall: [[-1.2, 0, 0.35], [-0.4, 0, 0.35], [0.4, 0, 0.35], [1.2, 0, 0.35]], tower: [[-1, 0.9, 0.2], [1, 0.9, 0.2], [-1, -0.9, 0.2], [1, -0.9, 0.2]], hammer: [[-0.9, 0, 0.4], [0.4, 0, 0.4], [1.5, 0, 0.6]], chime: [[-0.85, 0, 0.3], [0.85, 0, 0.3]], school: [[-0.9, 0, 0.6], [0.7, 0.2, 0.5]] };
export function solidify(g: Game, done: Set<string>) {
  if (g.mapId !== "vale" || !g.flags.ended) return; const put = (id: string, x: number, z: number, f: number, L: [number, number, number][]) => { if (done.has(id)) return; done.add(id); for (const [a, b, cr] of L) g.map.addCollider({ t: "", x: x + Math.cos(f) * a + Math.sin(f) * b, z: z - Math.sin(f) * a + Math.cos(f) * b, r: 0, s: 1, seed: 0, cr, low: true }); };
  put("board", BOARD.x, BOARD.z, BOARD.f, [[-0.9, 0, 0.18], [0, 0, 0.18], [0.9, 0, 0.18]]); for (const q of JOBS) if (SOLID[q.id] && has(g, q.id)) put(q.id, q.x, q.z, q.f ?? 0, SOLID[q.id]!);
}
export const JNODES: Record<string, Node> = {};
for (const q of JOBS) JNODES["job_" + q.id] = { l: q.says };
JNODES.board_up = { l: [["none", "There is a board by the longhouse door that was not there yesterday."], ["marrow", "It's only a list. I asked them what they'd like. I'd never asked."], ["pip", "I said a school. I said it twice, so it's on there twice."], ["marrow", "It wants scrip, and it wants all the other things you go and do. There's no hurry. That's rather the point of it."]] };
JNODES.schoolday = { l: [["none", "There is a slate on the first desk. It says WHAT DID YOU LEARN, and there is a piece of chalk."]], do: (s) => { for (const p of s.g.players) s.offer(p); } };
/** The next thing worth walking over to the board for. */
export function boardLead(st: Story): string {
  const g = st.g, L = JOBS.filter((q) => !has(g, q.id)), can = L.filter((q) => affords(st, q)); if (can.length) return `You could put up ${low(can[0]!.name)} today.`; const w = L.find((q) => q.after && !q.after[1](g)); const s = L.find((q) => !q.after || q.after[1](g)); return s ? `${cap(low(s.name))} next: ${s.scrip} scrip${(s.items ?? []).map(([k, n]) => ` and ${n} ${NAME[k]}`).join("")}.` : w ? `${cap(low(w.name))}, when you ${w.after![0]}.` : "";
}
const low = (s: string) => s[0]!.toLowerCase() + s.slice(1), cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
