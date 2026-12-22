import type { Game } from "./game";
import { Actor, Ev } from "./types";
import { FISH } from "./fish";
import { HEROES } from "./data";

/** Pip keeps a list of everybody who went out and did not come back in. This is the other one. */
export type Tally = Record<string, number>;
export interface Entry { icon: string; text: string; w: number }
export interface Star { hero: string; text: string }

const num = (n: number) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][n] ?? String(n);
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${num(n)} times`);
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export class Account {
  /** The whole winter so far, and only since they last sat down. */
  all: Tally = {}; now: Tally = {};
  private add(k: string, n = 1) { this.all[k] = (this.all[k] ?? 0) + n; this.now[k] = (this.now[k] ?? 0) + n; }
  private top(k: string, n: number) { this.all[k] = Math.max(this.all[k] ?? 0, n); this.now[k] = Math.max(this.now[k] ?? 0, n); }
  tick(dt: number) { this.add("t", dt); }
  heard(g: Game, e: Ev) {
    const h = (id?: number) => { const a = id ? g.get(id) : undefined; return a?.pl ? a.pl.hero : ""; }, A = h(e.id), B = h(e.q);
    switch (e.k) {
      case "revive": if (A && B && A !== B) this.add(`up.${B}.${A}`); break; case "down": if (A) this.add("down." + A); break;
      case "coalcatch": if (A && B) this.add(`coal.${B}.${A}`); break; case "hug": this.add("hug"); break; case "dogsave": this.add("dog"); break;
      case "second": if (A && e.s !== "stir") this.add((e.s === "seen" ? "peek." : "nab.") + A); break; case "wrestle": if (e.p && A) this.add("arm." + A); break; case "caught": if (A && e.p && e.s && !FISH.find((f) => f.id === e.s)?.junk) { this.add("fish." + A); if (e.p > (this.now["big"] ?? 0)) this.now.bigk = FISH.findIndex((f) => f.id === e.s) * 10 + HEROES.findIndex((q) => q.id === A); if (e.p > (this.all["big"] ?? 0)) this.all.bigk = FISH.findIndex((f) => f.id === e.s) * 10 + HEROES.findIndex((q) => q.id === A); this.top("big", e.p); } break;
      case "deflect": if (A) this.add("lid." + A); break; case "slip": if (A) this.add("slip." + A); break; case "hearth": this.add("lit"); break; case "petdog": this.add("pet"); break;
      case "plunge": if (A) this.add("swim." + A); break; case "eggcatch": this.add("egg"); break; case "siegeend": if (e.p) this.add("night"); break; case "eat": this.add("eat"); break; case "winterend": this.add("wint"); break; case "ending": this.add(e.s === "kill" ? "endk" : "endh"); break; case "relay": case "combo": this.add("both"); break;
      case "hit": if (B && e.p === 2) this.add("big." + B); break;
    }
  }
  /** What is worth writing down, the best of it first, as somebody of nine would put it. */
  lines(g: Game, whole = false, most = 6): Entry[] {
    const T = whole ? this.all : this.now, o: Entry[] = [], P = g.players.map((p: Actor) => ({ h: p.pl!.hero, n: p.pl!.name })), nm = (h: string) => P.find((q) => q.h === h)?.n ?? HEROES.find((q) => q.id === h)!.name.split(" ")[0]!, v = (k: string) => Math.floor(T[k] ?? 0), add = (icon: string, w: number, text: string) => o.push({ icon, w, text });
    const pairs = (k: string) => Object.keys(T).filter((q) => q.startsWith(k + ".") && q.split(".").length === 3).map((q) => ({ a: q.split(".")[1]!, b: q.split(".")[2]!, n: T[q]! })).sort((a, b) => b.n - a.n), one = (k: string) => Object.keys(T).filter((q) => q.startsWith(k + ".") && q.split(".").length === 2).map((q) => ({ h: q.split(".")[1]!, n: T[q]! })).sort((a, b) => b.n - a.n), sum = (l: { n: number }[]) => l.reduce((s, q) => s + q.n, 0);
    const up = pairs("up"), dn = one("down"), coal = pairs("coal"), arm = one("arm"), fish = one("fish"), sw = one("swim"), two = P.length > 1;
    if (up[0]) { const back = up.find((q) => q.a === up[0]!.b && q.b === up[0]!.a); add("pair", 9, back ? `${nm(up[0].a)} got ${nm(up[0].b)} up ${times(up[0].n)}. ${nm(back.a)} got ${nm(back.b)} up ${times(back.n)}. So that's fair.` : `${nm(up[0].a)} got ${nm(up[0].b)} up ${times(up[0].n)}. ${nm(up[0].b)} owes ${nm(up[0].a)} a go.`); }
    if (!dn.length && !v("dog") && v("t") > 500) add("star", 8.5, two ? "Nobody fell over. I had the pencil ready and everything." : "Didn't fall over. I had the pencil ready and everything.");
    if (v("dog")) add("dog", 8.8, `Suet got ${dn.length > 1 ? "people" : nm(dn[0]?.h ?? P[0]!.h)} up ${times(v("dog"))}. He's a dog. He didn't have to.`);
    if (T.bigk !== undefined) { const f = FISH[Math.floor(T.bigk / 10)], h = HEROES[T.bigk % 10]; if (f && h) add("i_fish", 7.5, `${nm(h.id)} caught ${/^the /i.test(f.name) ? f.name : (/^[aeiou]/i.test(f.name) ? "an " : "a ") + f.name.toLowerCase()}. ${(v("big") / 1000).toFixed(1)} kilos. ${v("big") > 4000 ? "I drew it and ran out of paper." : "I drew it actual size."}`); }
    if (g.flags.split && two) { const W = g.players.find((p) => p.look + 1 === g.flags.arm_win), L = g.players.find((p) => p.look + 1 === g.flags.arm_lose); if (W && L) add("force", 8.9, `They fell out about the egg. ${W.pl!.name} won, by arm. ${L.pl!.name} says an arm isn't a reason.`); }
    if (arm.length) add("force", 7.8, arm[1] ? `Arm wrestling: ${nm(arm[0]!.h)} ${arm[0]!.n}, ${nm(arm[1].h)} ${arm[1].n}. ${nm(arm[1].h)} says it was the table.` : `${nm(arm[0]!.h)} won at arm wrestling, ${times(arm[0]!.n)}. The table is all right.`);
    if (coal.length) { const n = sum(coal); add("coal", 7, `${cap(num(n))} coal${n > 1 ? "s" : ""} thrown and caught. With HANDS. Mags says that's what the gloves are for.`); }
    { const pk = one("peek"), nb = one("nab"); if (pk.length || nb.length) { const w = nm((pk[0] ?? nb[0])!.h), n = sum(pk), k = sum(nb); add("eye", 6.9, `${w} looked at other people's cards ${n ? times(n) : ""}${n ? (k ? ", and got caught " + times(k) : ". Nobody saw except me") : "and got caught STRAIGHT away"}.`); } }
    if (v("hug")) add("body", 6.8, two ? `${cap(num(v("hug")))} hug${v("hug") > 1 ? "s" : ""}. They say it's for the warmth.` : "");
    if (sw[0]) add("dash", 7.2, `${nm(sw[0].h)} fell in the water ${times(sw[0].n)}. ${sw[1] ? `${nm(sw[1].h)} went in after.` : "On purpose? I didn't ask."}`);
    if (v("lit")) add("hearth", 6.5, `${cap(num(v("lit")))} hearth${v("lit") > 1 ? "s" : ""} lit. You can count them from the wall now. I do.`);
    if (v("egg") > 1) add("star", 7.4, `Threw the egg ${times(v("egg"))}. I am not to tell Marrow.`);
    if (v("endh")) add("star", 11, two ? "They took it HOME. I could hear her from the wall. Everybody could. Nobody was even scared." : "Took it HOME. I could hear her from the wall. Everybody could. Nobody was even scared."); if (v("endk")) add("star", 11, "It's spring. I asked how and everybody looked at their boots. I am leaving a space here.");
    if (v("night")) add("eye", 8, v("night") > 1 ? `Stood out in ${num(v("night"))} Long Nights so we could sit in.` : "Stood out in a Long Night so we could sit in.");
    if (v("wint")) add("eye", 9.2, v("wint") > 1 ? `Got through ${num(v("wint"))} whole winters. I am running out of wall to write them on.` : "Got through a WHOLE winter. That's one more than Mags said.");
    if (v("both") > 5) add("pair", 5.5, `Hit the same thing at the same time ${v("both")} times. Nobody told them to.`);
    if (v("eat")) add("i_meat", 4, `Had soup ${times(v("eat"))}. Bettany says that's not enough.`); if (v("pet") > 1) add("dog", 5, `Suet was stroked ${times(v("pet"))}. He says ${num(v("pet") + 1)}.`);
    return o.filter((q) => q.text).sort((a, b) => b.w - a.w).slice(0, most);
  }
  /** Everybody on the list gets a star, and it says what for. */
  stars(g: Game, whole = false): Star[] {
    const T = whole ? this.all : this.now, P = g.players.map((p) => p.pl!.hero), one = (k: string, h: string) => T[`${k}.${h}`] ?? 0, given = (k: string, h: string) => Object.keys(T).filter((q) => q.startsWith(`${k}.${h}.`)).reduce((s, q) => s + T[q]!, 0), used = new Set<string>();
    const L: [string, number, (h: string) => number, string][] = [["up", 1, (h) => given("up", h) * 5, "for getting people up"], ["lid", 1, (h) => one("lid", h) * 0.8, "for stopping things with a LID"], ["slip", 1, (h) => one("slip", h) * 0.8, "for not being where it landed"], ["big", 1, (h) => one("big", h) * 0.22, "for being LOUD"], ["fish", 1, (h) => one("fish", h) * 3, "for fish"], ["swim", 1, (h) => one("swim", h) * 2.5, "for swimming, in winter, in a coat"], ["coal", 1, (h) => given("coal", h) * 2, "for sharing"], ["arm", 1, (h) => one("arm", h) * 3, "for arms"], ["down", 1, (h) => one("down", h) * 1.6, "for getting up again"]];
    return P.map((h) => { let b = "for coming back in", bs = 0, bk = ""; for (const [k, , f, t] of L) { if (used.has(k)) continue; const s = f(h) - 0.6 * Math.max(0, ...P.filter((q) => q !== h).map(f)); if (s > bs) { bs = s; b = t; bk = k; } } if (bk) used.add(bk); return { hero: h, text: b }; });
  }
  get hours() { const m = Math.max(1, Math.round((this.now.t ?? 0) / 60)); return m; }
  save(): Tally { const o: Tally = {}; for (const k in this.all) o[k] = Math.round(this.all[k]! * 10) / 10; return o; }
  /** One thing for Pip to say when they come back another day. */
  recall(g: Game): string {
    const T = this.all, nm = (h: string) => g.players.find((p) => p.pl!.hero === h)?.pl!.name ?? ""; const up = Object.keys(T).filter((k) => k.startsWith("up.")).sort((a, b) => T[b]! - T[a]!)[0]; if (up && g.players.length > 1) { const [, a, b] = up.split("."); if (nm(a!) && nm(b!)) return `You're back! It's ${num(Math.floor(T[up]!))} now, times ${nm(a!)}'s got ${nm(b!)} up. I've got it written down. ${nm(b!)}'s not to feel bad.`; }
    if (T.dog) return `You're back! Suet's been by the door. He's got somebody up ${times(Math.floor(T.dog))} now and he wants to know if it's going to be a regular thing.`; if (T.big) return "You're back! I showed everybody the fish. The drawing of the fish. Mags said it was a boat."; if (T.lit) return `You're back! I can see ${num(Math.floor(T.lit))} fires from the wall. I counted them every night while you were asleep.`; return "";
  }
}

/** One thing worth coming back for, in Pip's hand. Read straight out of what was saved, with nobody playing yet. */
export function dare(F: Record<string, number>, T: Tally, heroes: string[], pick: number): string {
  const nm = (h: string) => HEROES.find((q) => q.id === h)?.name.split(" ")[h === "cob" ? 1 : 0] ?? "Somebody", o: string[] = [], [a, b] = heroes, v = (k: string) => Math.floor(T[k] ?? 0);
  if (a && b) {
    const x = v("arm." + a), y = v("arm." + b); if (x || y) o.push(x === y ? `Arm wrestling is ${num(x)} all. That can't be right. Somebody settle it.` : `${nm(x > y ? b : a)} is ${num(Math.abs(x - y))} behind at arm wrestling. The table is free.`);
    const u = v(`up.${a}.${b}`), w = v(`up.${b}.${a}`); if (Math.abs(u - w) > 0) o.push(`${nm(u > w ? b : a)} owes ${nm(u > w ? a : b)} ${num(Math.abs(u - w))} getting-up${Math.abs(u - w) > 1 ? "s" : ""}. I am keeping count.`); if (!v(`coal.${a}.${b}`) && !v(`coal.${b}.${a}`)) o.push("You can throw a coal at your friend and they will CATCH it. With their hands. Try it.");
    if (v("peek." + a) || v("peek." + b) || F.dealt) o.push("When one of you is playing cards the other one can look. I didn't say it. You didn't hear it from me.");
  }
  if (F.met_pip) { const n = FISH.filter((f) => !f.junk && F["f_" + f.id]).length, all = FISH.filter((f) => !f.junk).length; if (!F.line) o.push("There's a stool by the mill pond, and a line, and nobody on it."); else if (n < all) o.push(`${cap(num(n))} fish drawn. ${cap(num(all - n))} to go. Some of them only come out when it's dark.`); else if (T.big) o.push(`The biggest fish is ${(v("big") / 1000).toFixed(1)} kilos. I have left room on the wall for a bigger one.`); }
  if (F.ended) { if (F.dancebest && F.dancebest < 42) o.push(`${F.dancebest} people danced. There are forty-two of us. I counted who didn't.`); if (F.nights) o.push(`You've stood ${num(F.nights)} Long Night${F.nights > 1 ? "s" : ""}. Mags has a bet on about the next one. I'm not allowed to say which way.`); if (F.deepest) o.push(`The Hollow goes further down than ${num(F.deepest)}. You can hear it.`); else o.push("There's a cave behind the North Watch and it BREATHES."); }
  else { if (F.met_marrow && !F.tam_done) o.push("Bettany still sets a place for Tam Orrin. It's the one with the good spoon."); if (F.met_marrow && !F.dagny_done) o.push("Nobody has asked Dagny Clinker yet. People say that's because of her hammer."); if (F.met_marrow && !F.vesper_told) o.push("There's a bell under the marsh and somebody still rings it. Go and see who."); if (F.egg_out) o.push("You left it out there. In the SNOW. Hurry up."); if (F.know_egg && !F.egg_out) o.push("You know what's in the hearth now. So do I. I was behind the door."); }
  if (!o.length) return ""; return `“${o[Math.abs(pick) % o.length]}” <i>Pip</i>`;
}
