import { angOf, dist } from "../core/math";
import type { Game } from "./game";
import type { Story } from "./story";
import type { Node } from "./text";
import { Actor } from "./types";
import { recalc } from "./player";

/**
 * The last round. Joss Wick at the pass had a partner, Corrie Sedge. They split the round and left each other tins.
 * Whichever tin you find first holds the first notes: the two of them wrote in order, and that is how you hear it.
 * flags: rt0..4 opened, rdseen, rtice / rtdig progress in hundredths, corrie 1 out of the drift, 2 at the pass hearth, rd_done.
 */
export const TINS: { x: number; z: number; px: number; pz: number }[] = [
  { x: 138, z: 204, px: 139.3, pz: 203.2 },
  { x: 79, z: 133.2, px: 80.4, pz: 132.4 },
  { x: 54, z: 213, px: 53, pz: 212.4 },
  { x: 156.4, z: 172.6, px: 149.6, pz: 180.4 },
  { x: 140.9, z: 96, px: 142.9, pz: 97.4 },
];
export const PLATES: [number, number][] = [[75.4, 131], [82.6, 131.4]];
export const DRIFT = { x: 84, z: 25 }, PASS = { x: 127.6, z: 230.6, f: -0.9 }, FIREWARD = { x: 131.4, z: 146, f: 0.4 };
export const tins = (g: Game) => TINS.filter((_, i) => g.flags["rt" + i]).length;
/** Two iron plates, one lock. Somebody standing on one with a pot of coals will warm it; so will a coal thrown on it, and it holds that for a while. */
export const plateHot = (g: Game, i: number) => !!((g.flags.rtpl ?? 0) & (1 << i));
const onPlate = (g: Game, i: number) => { const [x, z] = PLATES[i]!; return g.projs.some((q) => (q.kind === "coal" || q.kind === "ember" || q.kind === "slag") && q.rest && dist(q.x, q.z, x, z) < 1.35) || g.livePlayers().some((p) => p.pl!.coals > 0 && dist(p.x, p.z, x, z) < 0.95) || g.heat.at(x, z) > 0.15; };
type L = [string, string][];
const NOTES: L[] = [
  [["none", "A bearer's biscuit tin. There are notes folded inside the lid, in two different hands. Somebody has been careful to keep them in order."],
    ["corrie", "\"Joss. Two biscuits for the top of the road. One's for tomorrow. C.\""], ["joss", "\"Corrie. I've had both. It was tomorrow when I got here. J.\""], ["corrie", "\"I know you. That's why the third one's in your left pocket.\""]],
  [["none", "Another of their tins. Same two hands."],
    ["joss", "\"Why does this one take two people to open? J.\""], ["corrie", "\"So you'll have to wait for me.\""], ["joss", "\"What if there's only the one of us?\""], ["corrie", "\"Then it isn't the round, is it? It's just somebody out in the cold.\""]],
  [["none", "The ink has run on this one. Somebody has gone over it again, pressing hard."],
    ["corrie", "\"You were blue. You gave me your coat and you said the pot would keep you warm, and you were BLUE, Joss.\""], ["joss", "\"It's a very good pot.\""], ["corrie", "\"I've sewn your name in the collar. It's yours. It comes back to you. That's what a name's for.\""]],
  [["none", "This one was hidden from everybody but the two of them. You can see why."],
    ["corrie", "\"Put your pot down and look at the coals. They lean. All of them, every night, and always the same way, and it isn't the wind.\""], ["joss", "\"It's the wind.\""], ["corrie", "\"Something out past the Mere is pulling on every fire in this valley. Marrow knows. I'm going to ask her.\""], ["joss", "\"Corrie. Don't ask Marrow. Eat something.\""]],
  [["none", "The seal on this one has never been broken. There is only one note in it, and only one hand."],
    ["joss", "\"You've gone up the old sledge road without me, then. North side. I went as far as I could see.\""], ["joss", "\"I've done your half. It's fine. I'm not angry. I'll be at the pass on Thursday, and I'll keep it lit until you come.\""], ["joss", "\"If I'm late, start without me.\""], ["none", "It was under three feet of ice, on a rope. She never got this one."]],
];
const HEROLINE: Record<string, string[]> = {
  maren: ["Twenty years I had a partner like that. You don't write it down. They did.", "She's telling him off. That's how you can tell."],
  odd: ["Three biscuits. She knew. She knew and she packed three.", "I'd like to meet them. I know. I'd still like to."],
  ines: ["You don't split a round. First thing they teach you.", "I've left notes like that. Nobody wrote back on them."],
  cob: ["I've read scripture with less in it.", "Two hands on one page. That's a marriage, whatever they called it."],
};
const rested = (s: Story) => s.F("joss_peace");
export const RNODES: Record<string, Node> = {
  rd_pole: { l: [["none", "A pole, with a red rag tied to it, where somebody would see it from the road. The tin that ought to be at the foot of it is not there."], ["none", "There is a scratch on the wood, at eye height. TOO MANY FOXES. MOVED IT. YOU KNOW HOW TO LOOK. C."], ["none", "The coals in your pot have all rolled over to one side."]] },
  rd_note: { do: (s) => s.round.opened(), l: (s) => NOTES[Math.max(0, Math.min(4, tins(s.g) - 1))]! },
  rd_knock: { do: (s) => { s.g.flags.rdknock = 1; s.g.ev("knock", DRIFT.x, DRIFT.z, { p: 1 }); }, l: [["none", "The runners of a sledge, upside down, and all the rest of it under the drift."], ["none", "You knock on the wood, feeling foolish. Twice."], ["none", "Something under the snow knocks back. Twice. And then it waits, like somebody with manners."]] },
  rd_out: { do: (s) => { s.g.flags.corrie = 1; s.people(); s.g.ev("snowburst", DRIFT.x, DRIFT.z); }, l: [["none", "You lift the edge of the sledge. There is a hollow under it the shape of one person, and in the middle of it, in a tin pot, cupped in two hands, there is one coal."], ["none", "It is the smallest lit coal you have ever seen. It has been breathed on for a very long time."], ["corrie", "You knocked. People don't, usually. They just walk over."], ["corrie", "Is it Thursday?"]],
    c: [{ t: "It's Thursday.", go: "rd_thu" }, { t: "We don't know what day it is.", go: "rd_wed" }, { t: "It's been two winters.", go: "rd_two" }] },
  rd_thu: { l: [["corrie", "Oh, good. I had it as Wednesday. I've had it as Wednesday for a while."]], go: "rd_how" },
  rd_wed: { l: [["corrie", "No. Nor me. After a while down there it's always Wednesday. I thought, well, that's all right. He's not expecting me till tomorrow."]], go: "rd_how" },
  rd_two: { l: [["corrie", "Two."], ["corrie", "I counted sleeps. I got to a hundred and I thought, that's just showing off, and I stopped."]], go: "rd_how" },
  rd_how: { l: [["corrie", "The sledge went over. It's a good sledge. One coal left, so I had a think about it. You can keep one alive if you never ask it for anything. You breathe on it. You say good morning."], ["corrie", "Have you come up from the pass? Only there's a man there. He'll be cross. He'll say he isn't."]], c: [{ t: "Tell her about Joss.", go: "rd_joss" }] },
  rd_joss: { l: (s) => [...(rested(s) ? [["none", "You tell her. That he was at the pass. That he was cold, and that somebody gave him a coal, and that he knelt down to it."], ["corrie", "…He'd have liked that. He'd have said thank you. Did he? No. No, he couldn't have."]] : [["none", "You tell her. That he was at the pass, in his own coat. That he came at you, and that you did not know who he was. Not until the collar."], ["corrie", "No. You wouldn't. He'd want me to say it's all right. So I've said it."]]) as L, ["corrie", "He was at the pass, though. He was where he said."], ["corrie", "Is it lit?"], ["none", "You tell her it is."], ["corrie", "Then I'd better get down there. I'm ever so late."]], go: "rd_go" },
  rd_go: { do: (s) => { s.g.flags.corrie = 2; s.g.ev("save", 0, 0); if (tins(s.g) >= 5) s.later("rd_last"); else { s.toast("Corrie Sedge has gone down to the Pass Hearth."); s.round.home(); } }, l: (s) => tins(s.g) >= 5 ? [["none", "She stands up. It takes some time, and she will not be helped, and then she will."]] : [["corrie", "He'll have left me one more. Wherever it was hardest to get to, so I'd know how cross he was. If you come across it, would you bring it down to me?"], ["none", "She stands up. It takes some time, and she will not be helped, and then she will."]] },
  rd_last: { do: (s) => s.round.done(), l: [["none", "You give her the last tin. She looks at the seal for a while before she breaks it."], ["corrie", "\"I'm not angry.\" Look at that. Look how hard he's pressed. He's gone through the paper."], ["corrie", "\"If I'm late, start without me.\""], ["corrie", "I never have. You ask anyone. Eleven years on that round, I never once started without him. I stood about in the snow like a gatepost."], ["none", "She folds it along his folds, and puts it in the left pocket."], ["corrie", "Here. This was his half. I've carried it long enough, and I can't be doing with two pots. You'll find it holds one more than it ought to."]] },
  co_wait: { l: (s) => [["corrie", ["It's a good fire, this. Bit of a draught from the left. That'll be where he sat.", "I'm just getting warm. Then I'll do the round. I'll do my half, anyway.", `There's ${5 - tins(s.g) === 1 ? "one tin" : `${["", "", "two", "three", "four", "five"][5 - tins(s.g)]} tins`} out there yet. Red rags. We used up a whole petticoat on them.`][(s.g.flags.cow = (s.g.flags.cow ?? -1) + 1) % 3]!]] },
  co_again: { l: (s) => { const L = [["corrie", "I set off on Thursday. I got as far as the bend, and I stood there a bit, out of habit. And then I went on."], ["corrie", "There's a biscuit in your left pocket. Don't look at me. Check."], ["corrie", "I do both halves now. It's not so far. It's only that there's nobody to blame for the biscuits."], ["corrie", "On a bad night I come down to Hob and stand by the big one. I throw straight, if you're ever short. Joss always said I threw like I was cross."], ["corrie", "They still lean, you know. The coals. Not so hard as they did."]] as L; const i = (s.g.flags.coa = (s.g.flags.coa ?? -1) + 1); return [L[i % (s.F("ended") ? 5 : 4)]!]; } },
};
export const RPEOPLE = { corrie: { name: "Corrie Sedge", role: "a bearer, still", col: 0xb8463c } };

export class Round {
  at = 0; private warm = 0; private hot = [0, 0]; private knockT = 3; private tossT = 6; private crackT = 0;
  constructor(private st: Story) {}
  private open(i: number) { const g = this.st.g; return !g.flags["rt" + i]; }
  /** Nobody has any business here while the egg is out or the bell is ringing. */
  private get idle() { const s = this.st; return s.g.mapId !== "vale" || !!s.siege || !!s.g.duel || !!s.winter.on; }
  usable(at: (id: string, kind: string, label: string, x: number, z: number, r: number, y?: number, bias?: number) => void, busy: boolean) {
    const g = this.st.g; if (this.idle || busy || g.flags.egg_out && !g.flags.ended) return;
    if (this.open(0) && (g.flags.rtice ?? 0) >= 100) at("rd:0", "look", "Open the tin", TINS[0]!.x, TINS[0]!.z, 1.8, 1);
    if (this.open(1) && g.flags.rtlock) at("rd:1", "look", "Open the tin", TINS[1]!.x, TINS[1]!.z, 1.8, 1);
    if (this.open(2)) at("rd:2", "look", "Open the tin", TINS[2]!.x, TINS[2]!.z, 1.7, 1);
    if (this.open(3)) { at("rd:3", "look", "Dig here", TINS[3]!.x, TINS[3]!.z, 1.7, 0.9); if (!g.flags.rdpole) at("rdpole", "look", "Look at the pole", TINS[3]!.px, TINS[3]!.pz, 1.9, 2); }
    if (this.open(4)) at("rd:4", "look", "Haul on the rope", TINS[4]!.x + 0.7, TINS[4]!.z + 0.4, 1.7, 1.2, -0.5);
    if (!g.flags.corrie) { if (!g.flags.rdknock) at("rdknock", "look", "Knock", DRIFT.x, DRIFT.z, 2.6, 1.5); else at("rddig", "look", "Dig", DRIFT.x, DRIFT.z, 2.6, 1.5); }
  }
  use(k: string, i: number, p: Actor) {
    const g = this.st.g; this.at = i; if (k === "rdpole") { g.flags.rdpole = 1; p.pl!.leanT = 0; this.st.say("rd_pole", null, p); return; }
    if (k === "rdknock") { this.st.say("rd_knock", null, p); return; } if (k === "rddig") { p.face = angOf(DRIFT.x - p.x, DRIFT.z - p.z); this.dig(9); g.ev("dig", DRIFT.x + g.rng.range(-0.8, 0.8), DRIFT.z + 0.6, { id: p.id }); return; }
    if (i === 4) { const q = TINS[4]!, pl = p.pl!; g.heat.add(q.x, q.z, 1.6, 0.9); pl.fish = { x: q.x, z: q.z, ph: "haul", t: 0, next: 0, nibs: 0, id: "tin", g: 9000, d: 1, ten: 0, run: -0.6, lure: 0, help: 0 }; p.face = angOf(q.x - p.x, q.z - p.z); p.vx = p.vz = 0; g.setAct(p, "fish", 9); g.ev("hook", q.x, q.z, { id: p.id }); this.st.toast2("rope", "Something heavy. Haul when it lets you."); return; }
    this.get(i, p);
  }
  /** A tin in the hand, however it was come by. */
  get(i: number, p: Actor) { const g = this.st.g; if (!this.open(i)) return; g.flags["rt" + i] = 1; g.flags.rdseen = 1; g.ev("treasure", TINS[i]!.x, TINS[i]!.z, { id: p.id }); this.who = p.id; this.st.say("rd_note", null, p); }
  private who = 0; private due: { t: number; f: () => void }[] = [];
  private soon(t: number, f: () => void) { this.due.push({ t, f }); }
  opened() { const st = this.st, g = st.g, n = tins(g); st.give("scrip", 2); st.give("bogiron", 1); const p = g.get(this.who); if (p?.pl) this.soon(1.2, () => g.bark(p, st.bag("rd_" + p.pl!.hero, HEROLINE[p.pl!.hero] ?? []), 4)); if (n === 5) { if (g.flags.corrie === 2) st.toast("That is the last of them. Corrie is waiting at the Pass Hearth."); else if (!g.flags.corrie) st.toast("The old sledge road, on the north side of the Mere. She went that way."); } g.ev("save", 0, 0); }
  private dig(n: number) { const g = this.st.g; if (g.flags.corrie) return; const v = Math.min(100, (g.flags.rtdig ?? 0) + n); g.flags.rtdig = Math.round(v * 10) / 10; if (v >= 100 && !this.st.dlg) this.st.say("rd_out", null); }
  done() { const g = this.st.g; g.flags.rd_done = 1; for (const p of g.players) if (!p.pl!.tempers.includes("k_joss")) { p.pl!.tempers.push("k_joss"); recalc(p); p.pl!.coals = p.pl!.maxCoals; } this.st.toast("Joss's half: every pot holds one more coal."); for (const p of g.players) g.ev("temper", p.x, p.z, { id: p.id }); g.ev("save", 0, 0); this.home(); }
  /** Off she goes. If nobody is looking she has already gone. */
  home() { this.st.people(); }
  people(at: Record<string, [number, number, number]>) { const c = this.st.g.flags.corrie; if (c === 1) at.corrie = [DRIFT.x - 0.4, DRIFT.z + 1.5, 0.2]; else if (c === 2) at.corrie = [PASS.x, PASS.z, PASS.f]; }
  talk() { const g = this.st.g; return g.flags.rd_done ? "co_again" : tins(g) >= 5 ? "rd_last" : "co_wait"; }
  leans() { return this.open(3) ? [TINS[3]!] : []; }
  lead(): { title: string; text: string; x: number; z: number; done: boolean } | null {
    const g = this.st.g, n = tins(g); if (!g.flags.rdseen && !g.flags.corrie) return null; const done = !!g.flags.rd_done, t = "The last round"; if (done) return { title: t, text: "She set off on Thursday.", ...PASS, done };
    if (n === 5 && !g.flags.corrie) return { title: t, text: "She went up the old sledge road, on the north side of the Mere, and she never got the last one.", ...DRIFT, done }; if (n === 5) return { title: t, text: "Corrie is at the Pass Hearth. The last tin is hers.", ...PASS, done };
    const p = g.players[0]!, o = TINS.map((q, i) => ({ q, i })).filter(({ i }) => this.open(i)).sort((a, b) => dist(a.q.px, a.q.pz, p.x, p.z) - dist(b.q.px, b.q.pz, p.x, p.z))[0]!.q; return { title: t, text: n ? `Two bearers left each other tins, and marked them with red rags. ${n} of 5 found.` : "A pole with a red rag on it. Somebody wanted it found.", x: o.px, z: o.pz, done };
  }
  step(dt: number) {
    const st = this.st, g = st.g, F = g.flags; for (let i = this.due.length - 1; i >= 0; i--) { const q = this.due[i]!; if ((q.t -= dt) <= 0) { this.due.splice(i, 1); q.f(); } } if (g.mapId !== "vale") return;
    if (st.siege) { this.stand(dt); return; } if (F.corrie === 2 && Math.floor(g.time) !== Math.floor(g.time - dt)) { const c = g.actors.find((a) => a.npc === "corrie" && !a.gone); if (c && dist(c.x, c.z, PASS.x, PASS.z) > 2 && !g.players.some((p) => dist(p.x, p.z, c.x, c.z) < 23)) { c.x = PASS.x; c.z = PASS.z; c.y = g.map.height(c.x, c.z); c.face = PASS.f; } } if (this.idle) return; const L = g.livePlayers();
    if (!F.rdseen) for (let i = 0; i < 5; i++) if (L.some((p) => dist(p.x, p.z, TINS[i]!.px, TINS[i]!.pz) < 9)) { F.rdseen = 1; st.toast("A red rag, tied to a pole. Somebody wanted that found."); }
    if (this.open(0) && (F.rtice ?? 0) < 100) { const h = g.heat.at(TINS[0]!.x, TINS[0]!.z); if (h > 0.2) { const was = F.rtice ?? 0; F.rtice = Math.min(100, Math.round((was + dt * 60 * Math.min(1, h * 1.3)) * 10) / 10); if (Math.floor(was / 12) !== Math.floor(F.rtice / 12)) g.ev("hiss", TINS[0]!.x, TINS[0]!.z); if (F.rtice >= 100) g.ev("built", TINS[0]!.x, TINS[0]!.z); } }
    if (this.open(1) && !F.rtlock && L.some((p) => dist(p.x, p.z, 79, 131) < 26)) { for (let i = 0; i < 2; i++) this.hot[i] = onPlate(g, i) ? 5 : Math.max(0, this.hot[i]! - dt); const a = this.hot[0]! > 0, b = this.hot[1]! > 0, v = +a + +b * 2; if (v !== (F.rtpl ?? 0)) { if (v > (F.rtpl ?? 0)) { const q = PLATES[a && !((F.rtpl ?? 0) & 1) ? 0 : 1]!; g.ev("brazier", ...q); } F.rtpl = v; } this.warm = a && b ? this.warm + dt : 0; if (a !== b && L.some((p) => dist(p.x, p.z, 79, 131) < 6)) st.toast2("plates", "Warm on one side, cold on the other. The lock wants both at once. A pot of coals will do it, or a coal."); if (this.warm > 0.35) { F.rtlock = 1; g.ev("built", TINS[1]!.x, TINS[1]!.z); st.toast("The lock lets go."); } }
    if (this.open(2)) { let n = 0; for (const p of L) if (g.map.isWater(p.x, p.z) && p.alt <= 0 && dist(p.x, p.z, TINS[2]!.x, TINS[2]!.z) < 5.2) n = Math.max(n, p.pl!.coals); if (n > 1) { const was = this.crackT; this.crackT += dt * (n > 3 ? 1.5 : 1); if (was <= 0) { g.ev("icecrack", TINS[2]!.x, TINS[2]!.z); st.toast("The ice is thin here, and a full pot is hot and heavy. It would bear one coal. Not more."); } if (Math.floor(was * 2) !== Math.floor(this.crackT * 2)) g.ev("icecrack", TINS[2]!.x, TINS[2]!.z); if (this.crackT > 1.7) { for (const p of L) if (p.pl!.coals > 1 && dist(p.x, p.z, TINS[2]!.x, TINS[2]!.z) < 5.2) g.heat.add(p.x, p.z, 2, 1.4); this.crackT = 0.6; } } else this.crackT = Math.max(0, this.crackT - dt * 0.5); }
    if (!F.corrie) { const near = L.some((p) => dist(p.x, p.z, DRIFT.x, DRIFT.z) < 22); if (near && (this.knockT -= dt) <= 0) { this.knockT = F.rdknock ? 3.4 : 6; g.ev("knock", DRIFT.x, DRIFT.z, { p: 0.7 }); } const h = g.heat.at(DRIFT.x, DRIFT.z); if (F.rdknock && h > 0.25) this.dig(dt * 22 * Math.min(1, h)); if ((F.rtdig ?? 0) >= 100 && !st.dlg) st.say("rd_out", null); }
  }
  /** On a bad night she stands by the big one, and nobody near it runs out. */
  private stand(dt: number) {
    const st = this.st, g = st.g; if (g.flags.corrie !== 2) return; let c = g.actors.find((a) => a.npc === "corrie" && !a.gone && dist(a.x, a.z, FIREWARD.x, FIREWARD.z) < 4); if (!c) { for (const a of g.actors) if (a.npc === "corrie") a.gone = true; c = st.settler("corrie", FIREWARD.x, FIREWARD.z, FIREWARD.f); this.tossT = 5; this.soon(1.5, () => c && g.bark(c, "I'm late. I know. You should have started without me.", 3.6)); }
    if (!c || st.siege!.phase !== "fight" || (this.tossT -= dt) > 0) return; const p = g.livePlayers().filter((q) => q.pl!.coals < 2 && dist(q.x, q.z, c!.x, c!.z) < 24).sort((a, b) => a.pl!.coals - b.pl!.coals)[0]; if (!p) { this.tossT = 1; return; }
    this.tossT = 9; c.face = angOf(p.x - c.x, p.z - c.z); g.ev("coalgift", c.x, c.z, { id: c.id, q: p.id }); this.soon(0.62, () => { if (p.act === "down" || p.pl!.coals >= p.pl!.maxCoals) return; p.pl!.coals++; g.ev("stir", p.x, p.z, { id: p.id }); }); if (g.rng.chance(0.4)) g.bark(c, ["Catch!", "Left hand! Other left!", "One for tomorrow!", "Don't eat it here!"][g.rng.int(0, 3)]!, 1.8);
  }
}
