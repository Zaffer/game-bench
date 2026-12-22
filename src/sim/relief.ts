import { angOf, dist, turnTo } from "../core/math";
import type { Game } from "./game";
import type { Story } from "./story";
import type { Choice, Node } from "./text";
import { Actor, Squad } from "./types";
import { travel } from "./ai";

/**
 * The North Watch. Five people were told to stand until somebody came and said their name. Nobody came.
 * Their sergeant wrote a roster. Read it, look at each of them, and tell them they can stop.
 * flags w0..w4: 0 still standing, 1 relieved, 2 gone.
 */
export const TABLE = { x: 210.6, z: 45.2 };
export const POSTS: { name: string; note: string; x: number; z: number; f: number }[] = [
  { name: "Ide Carrow", note: "Will not wear a hat. Says it sets an example.", x: 216.4, z: 60, f: 0.1 },
  { name: "Tobin Fell", note: "Nineteen. Borrowed my red scarf. Has not brought it back.", x: 209.6, z: 55.4, f: -0.7 },
  { name: "Ansa Reck", note: "Carries the guardhouse door. Will not discuss it.", x: 225.2, z: 53.6, f: 1 },
  { name: "Bram Wicken", note: "Sleeps standing up. Thinks I don't know.", x: 206, z: 39.6, f: -1.1 },
  { name: "Perrin Lusk", note: "Feeds the crow. Has been spoken to about the crow.", x: 227.6, z: 41.4, f: 0.9 },
];
const SEATS: [number, number, number][] = [[0, -0.98, 0], [-1.5, -0.98, 0.15], [1.5, -0.98, -0.15], [-2.5, 0.05, 0.75], [2.5, 0.05, -0.75]];
export const seatAt = (i: number) => ({ x: TABLE.x + SEATS[i]![0], z: TABLE.z + SEATS[i]![1], f: SEATS[i]![2] });
const W = (g: Game, i: number) => g.flags["w" + i] ?? 0;
export const relieved = (g: Game) => POSTS.filter((_, i) => W(g, i) === 1).length;
export const standing = (g: Game) => POSTS.filter((_, i) => !W(g, i)).length;
const here = (g: Game) => g.players.some((p) => dist(p.x, p.z, 216, 48) < 34);

const LOOK = [
  "Ice has grown straight up through the grey hair. There is no hat, and no sign that there ever was. One hand is held out flat, as if telling somebody to wait.",
  "A red scarf goes three times round and is frozen to the chin. It was knitted for somebody with a much thicker neck.",
  "There is a door on this one's arm. An ordinary door, with a handle. It has been hit a great many times, all on the one side.",
  "The frost has a lean to it. The chin is down, the boots are unlaced, and the whole weight is on the spear. It must have been comfortable.",
  "The pockets are turned out, and full of crumbs gone to ice. On the shoulder there is a crow. The crow is alive, and it does not think much of you.",
];
const RIGHT: string[][] = [
  ["The hand comes down. It takes a while. Something behind the ice looks past you, up the road, at everyone who is not coming, and then it looks at you.", "…You took your time."],
  ["The scarf cracks along every fold. There is a face under it, and it is very young, and it is trying to stand up straighter.", "Can I go in? Is it. Has it been my turn?"],
  ["The door is put down. It is leaned against nothing, carefully, and it falls over.", "It opens inwards. Nobody ever tried it. Eleven years, and nobody tried it."],
  ["Nothing. You say it again, louder. The spear slips, and one eye opens.", "I was awake."],
  ["The crow says something first.", "She's been fed. I've been feeding her. I know what I was told."],
];
const COME = ["They set the lantern down where you can reach it, and go to find the table.", "Behind the ice there is a breath, and then another one."];
const names = (): Choice[] => POSTS.map((q, i): Choice => ({ t: `"${q.name}. You're relieved."`, if: (s) => !!s.F("roster") && !W(s.g, i) && s.coalIn(), do: (s) => s.relief.call(i) }));
const talk = (k: number, L: string[][]): Node => ({ l: (s) => { const n = s.g.flags["cw" + k] ?? 0; s.g.flags["cw" + k] = n + 1; return L[n % L.length]!.map((t) => t.startsWith("*") ? ["none", t.slice(1)] : ["w" + k, t]); } });
export const WNODES: Record<string, Node> = {
  w_roster: { do: (s) => { s.g.flags.roster = 1; }, l: (s) => [["none", "The table is laid for five. The bowls have ice in them, level to the brim. There is a duty roster under the lamp, in a square and patient hand."], ...POSTS.map((q, i): [string, string] => ["none", `${q.name}. ${q.note}${W(s.g, i) === 1 ? " (Relieved.)" : W(s.g, i) === 2 ? " (There is a line through this one.)" : ""}`]), ["none", "At the bottom: POSTS CHANGE BY WHOEVER LOST AT CARDS. NOBODY COMES IN UNTIL THEY ARE CALLED IN BY NAME, WITH A COAL FOR THE LANTERN. THAT MEANS YOU, WICKEN."]] },
  w_look: { l: (s) => [["none", LOOK[s.relief.at]!], ...(s.F("roster") ? s.coalIn() ? [] : [["none", "The lantern at their feet is out, and there is no coal in your pot to put in it."] as [string, string]] : [["none", "They have been waiting for somebody to say something. You don't know what. There is a table by the Watch Hearth, and there are papers on it."] as [string, string]])], c: [...names(), { t: "Leave them standing." }] },
  w_right: { l: (s) => { const i = s.relief.at, [a, b] = RIGHT[i]!; return [["none", "You put the coal in the lantern."], ["none", a!], ["w" + i, b!], ["none", COME[(i + 1) % 2]!]]; } },
  w_wrong: { l: () => [["none", "You put the coal in the lantern, and say it. The name goes by them like weather."], ["none", "That is somebody else's name. Somebody else was meant to come in. The ice along the jaw lets go."]] },
  w_all: { do: (s) => { s.g.flags.relief_done = 1; s.g.flags.know_mother = 1; s.giveCoat("watch"); s.toast("The Watch will come down to Hob on a Long Night."); s.g.ev("save", 0, 0); }, l: (s) => { const n = relieved(s.g), f = POSTS.findIndex((_, i) => W(s.g, i) === 1), sp = "w" + f; return [["none", n === 5 ? "They sit the way people sit when it has been explained to them that they may. All five. Somebody moves the bowls along, and then moves them back." : `They sit. ${n === 1 ? "One bowl is moved" : "The bowls are moved"} along to close the gap, and then, after a moment, moved back. ${5 - n === 1 ? "One chair stays" : `${["", "", "Two", "Three", "Four"][5 - n]} chairs stay`} pushed in.`],
    [sp, "We saw it go by. The crate. On a sledge, lit from inside, with some people from Hob pulling, and one of them being sick. Nobody told us what it was. We put it in the log."], [sp, "And then SHE came. Four in the morning, over the top of the palisade like it was a doorstep. She never touched one of us. She was looking under things."], [sp, "I've had time to think about that. I'd say I've had eleven years."], ["none", "The hearth ticks. The ice in the bowls has gone to water, and somebody notices, and does not say so."], [sp, "We'll stop on, if it's all the same to you. Somebody ought to keep this lit, and we know how to do that. There's coats in the chest. Real ones. They won't hear you coming."]]; } },
  w_none: { do: (s) => { s.g.flags.relief_done = 1; }, l: [["none", "The table is laid for five. There is nobody left up here to call in."], ["none", "You put the roster back under the lamp, square to the edge, the way it was."]] },
  w_0: { ...talk(0, [["You don't have to salute.", "*You weren't."], ["I counted relief parties, at first. Then I counted crows. There was only the one crow."], ["Tell Isolde Marrow the North Watch has nothing to report. She'll know what I mean by it."], ["I'll wear one when it's cold."]]), c: [{ t: "\"There's a parcel for the North Watch.\"", if: (s) => !s.F("cake") && s.F("relief_done") && s.g.players.some((p) => p.pl!.hero === "ines"), go: "w_cake" }, { t: "Leave them to it." }] },
  w_1: talk(1, [["I had a birthday. I think I had eleven."], ["It's the sergeant's scarf. I keep meaning to."], ["Is there still a dance? At midsummer? Is there still a midsummer?"]]),
  w_2: talk(2, [["*The door is standing beside the table. There is a peg on it now, with a coat."], ["It was coming off anyway. That's all I'll say."], ["You knock on it if you want something. Go on."]]),
  w_3: talk(3, [["*Fast asleep. Sitting down, this time."], ["Mm? Yes. All quiet. Saw everything."], ["Best night's sleep I've ever had, that was. Bit long."]]),
  w_4: talk(4, [["She's called Private. She outranks me."], ["You haven't any bread? It isn't for me."], ["*The crow walks up the table, takes the pen out of the log, and leaves with it."]]),
  w_cake: { do: (s) => { s.g.flags.cake = 1; for (const p of s.g.players) p.hp = p.max; s.g.ev("lantern", TABLE.x, TABLE.z); }, l: [["none", "Ines takes it out of the bottom of the bag. The string is still tied. The label says NORTH WATCH, and THIS WAY UP, and it is the wrong way up."], ["w0", "…What is it?"], ["none", "It is a fruit cake. It has been walked over every hill in the vale for eleven years, and it is, if anything, better. Nobody says a word until it is gone. Ines looks at the string for some time, and then puts it in her pocket."], ["none", "It was the last one in the bag."]] },
};
export const WPEOPLE = Object.fromEntries(POSTS.map((q, i) => ["w" + i, { name: q.name, role: ["sergeant, the North Watch", "youngest, the North Watch", "the North Watch, and door", "the North Watch, mostly awake", "the North Watch, and crow"][i]!, col: [0x9fb6c8, 0xc8564a, 0x8a9a7a, 0x8f86a8, 0x5e6a80][i]! }]));

export class Relief {
  at = 0; private foe: Actor | null = null; private post = 0;
  constructor(private st: Story) {}
  /** Where the Watch are, for whoever puts people in the world. */
  people(at: Record<string, [number, number, number]>) { const g = this.st.g; POSTS.forEach((q, i) => { const w = W(g, i); if (w === 2 || (this.foe && this.post === i)) return; const s = seatAt(i); at["w" + i] = w ? [s.x, s.z, s.f] : [q.x, q.z, q.f]; }); }
  usable(at: (id: string, kind: string, label: string, x: number, z: number, r: number, y?: number, bias?: number) => void, busy: boolean) {
    const g = this.st.g; if (busy || g.flags.egg_out) return; if (!g.flags.relief_done || !g.flags.roster) at("roster", "look", "Read what is on the table", TABLE.x, TABLE.z + 0.4, 2.3, 1.4, 0.2); POSTS.forEach((q, i) => { if (!W(g, i) && !(this.foe && this.post === i)) at("w:" + i, "look", "Look closer", q.x, q.z, 2.2, 2.3); });
  }
  use(k: string, i: number, p: Actor) { this.at = i; this.st.say(k === "roster" ? (relieved(this.st.g) + standing(this.st.g) === 0 ? "w_none" : "w_roster") : "w_look", null, p); if (k === "w") { const n = this.st.g.actors.find((a) => a.npc === "w" + i); if (n) p.face = angOf(n.x - p.x, n.z - p.z); } }
  /** Somebody said a name. */
  call(i: number) {
    const st = this.st, g = st.g, by = g.get(st.dlg?.by ?? 0) ?? g.players[0]!; if (by.pl!.coals > 0) by.pl!.coals--; else { const q = g.players.find((p) => p.pl!.coals > 0); if (q) q.pl!.coals--; } const n = g.actors.find((a) => a.npc === "w" + this.at), q = POSTS[this.at]!; g.ev("lantern", q.x + 0.7, q.z + 0.2);
    if (i === this.at) { g.flags["w" + i] = 1; g.ev("rested", q.x, q.z); if (n) { n.name = q.name; g.setAct(n, "watch", 1e9); } st.say("w_right", null); return; }
    g.flags.misnamed = (g.flags.misnamed ?? 0) + 1; this.waking = 1; st.say("w_wrong", null);
  }
  private waking = 0;
  private wake() {
    const g = this.st.g, i = (this.post = this.at), q = POSTS[i]!; for (const a of g.actors) if (a.npc === "w" + i) a.gone = true; g.actors = g.actors.filter((a) => !(a.npc === "w" + i)); const t = g.nearestPlayer(q.x, q.z); const S: Squad = { id: "posted", kind: "warden", members: [], state: "fight", t: 0, last: { x: q.x, z: q.z, t: g.time }, target: t?.id ?? 0, morale: 9, leader: 0, home: { x: q.x, z: q.z, r: 2 }, leash: 15, tokT: 0, bark: 0, start: 1 };
    const a = g.spawn("warden", q.x, q.z, { squad: S, lvl: 1, look: 1000 + i, name: "Somebody on watch", face: q.f }); a.ai = { role: "engage", roleT: 0, goal: { x: q.x, z: q.z }, cd: 0.9, think: 0, tx: 0, tz: 1, seen: 0, mem: {}, home: { x: q.x, z: q.z }, feint: 0, token: 0, pathT: 0, stuck: 0, aware: 2, mood: "", target: t?.id ?? 0 }; S.members.push(a); S.leader = a.id; g.squads.push(S); g.setAct(a, "alert", 0.7); g.ev("crack", q.x, q.z, { id: a.id }); g.ev("alert", q.x, q.z, { id: a.id, s: "warden" }); this.foe = a;
  }
  step(dt: number) {
    const st = this.st, g = st.g; if (g.client || g.mapId !== "vale") return; if (this.waking && !st.dlg) { this.waking = 0; this.wake(); }
    const f = this.foe; if (f) { if (f.dead) { g.flags["w" + this.post] = 2; this.foe = null; st.toast("Whoever that was, they are not on the roster any more."); } else if (f.gone || !g.players.some((p) => dist(p.x, p.z, f.x, f.z) < 26) || (f.squad!.state === "calm" && f.squad!.t > 1 && dist(f.x, f.z, f.squad!.home.x, f.squad!.home.z) < 2.5)) { f.gone = true; f.squad!.members = []; this.foe = null; st.people(); } }
    if (!here(g)) return;
    if (!g.flags.relief_done && !this.foe && !this.waking && !st.dlg && standing(g) === 0 && relieved(g) > 0 && g.map.hearths.find((h) => h.id === "watch")?.lit && POSTS.every((_, i) => { if (W(g, i) !== 1) return true; const a = g.actors.find((n) => n.npc === "w" + i); return a?.act === "seat"; }) && g.players.some((p) => dist(p.x, p.z, TABLE.x, TABLE.z) < 9 && p.pl!.combatT > 3)) st.say("w_all", null);
    void dt;
  }
}
/** Stand where you were told, or go and sit down. True for anybody who is on the Watch. */
export function onWatch(g: Game, a: Actor, dt: number): boolean {
  if (a.npc?.[0] !== "w" || a.npc.length !== 2) return false; const i = +a.npc[1]!, w = W(g, i), b = a.ai!; if (!w) { a.vx = a.vz = 0; a.x = b.home.x; a.z = b.home.z; a.face = POSTS[i]!.f; if (a.act !== "watch") g.setAct(a, "watch", 1e9); return true; }
  const s = seatAt(i), d = dist(a.x, a.z, s.x, s.z); if (a.act === "seat") { a.vx = a.vz = 0; a.x = s.x; a.z = s.z; const p = g.story.talkingTo(a) ? g.nearestPlayer(a.x, a.z) : null; a.face = turnTo(a.face, p ? angOf(p.x - a.x, p.z - a.z) * 0.6 : s.f, 4 * dt); return true; }
  if (g.story.dlg) { a.vx = a.vz = 0; return true; } b.mem.go = (b.mem.go ?? 0) + dt; if (d < 0.7 || b.mem.go > 22 || !here(g)) { g.setAct(a, "seat", 1e9); return true; } if (a.act !== "idle") g.setAct(a, "idle"); travel(g, a, s.x, s.z + (d < 2 ? 0 : -0.4), 1.7, dt, 0.4, true); return true;
}
/** The Watch turns out: who comes down the hill on a Long Night. */
export const turnout = (g: Game) => POSTS.map((q, i) => ({ ...q, i })).filter((q) => g.flags.relief_done && W(g, q.i) === 1);
export const isWatch = (a: Actor) => a.npc?.length === 2 && a.npc[0] === "w";
