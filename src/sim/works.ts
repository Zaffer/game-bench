import { dist } from "../core/math";
import type { Game } from "./game";
import type { Story } from "./story";
import type { Choice, Node } from "./text";
import type { Actor } from "./types";

/**
 * Things you can put up round Hob, with your own iron, and keep. Eight places on four lanes.
 * flags k0..k7: 0 bare, 1 stakes, 2 slag trough, 3 old stove. kh0..kh7: how much of it is left, 0 to 100.
 */
export const SPOTS: { x: number; z: number; r: number; lane: number }[] = [
  { x: 122.2, z: 125.6, r: 0, lane: 0 }, { x: 133.8, z: 125.6, r: 0, lane: 0 }, { x: 147.4, z: 135.8, r: Math.PI / 2, lane: 1 }, { x: 147.4, z: 140.8, r: Math.PI / 2, lane: 1 },
  { x: 125.4, z: 156.6, r: 0, lane: 2 }, { x: 130.4, z: 156.6, r: 0, lane: 2 }, { x: 106, z: 136.8, r: Math.PI / 2, lane: 3 }, { x: 106, z: 141.8, r: Math.PI / 2, lane: 3 },
];
export const WORKS = [null, { name: "stakes", iron: 2, scrip: 0 }, { name: "slag trough", iron: 3, scrip: 0 }, { name: "old stove", iron: 2, scrip: 3 }] as const;
/** What bracing costs, in bog iron. A braced thing wears at half the rate and does its job harder. */
export const BRACE = 3;
const B = (g: Game, i: number) => !!g.flags["kb" + i];
/** How many places on a road are filled with something still standing. */
export const filled = (g: Game, lane?: number) => SPOTS.reduce((n, s, i) => n + (((lane === undefined || s.lane === lane) && K(g, i) && HP(g, i) > 0) ? 1 : 0), 0);
/** Everything that is up but knocked about, worst first. */
export const worn = (g: Game) => SPOTS.map((_, i) => i).filter((i) => K(g, i) && HP(g, i) < 70).sort((a, b) => HP(g, a) - HP(g, b));
/** A line about the state of the roads, for whoever is about to ring the bell. */
export function roads(g: Game): string { const n = filled(g), w = worn(g).length, bare = [0, 1, 2, 3].filter((l) => !filled(g, l)); return !n ? `There is nothing on any of the four roads but ${g.flags.ended && !g.story.winter.on ? "ruts" : "snow"}. There are eight places round Hob where there could be something.` : `${n === 8 ? "All eight places on the roads are filled" : `${NUM[n]} of the eight places on the roads ${n === 1 ? "is" : "are"} filled`}${w ? `, and ${NUM[w]!.toLowerCase()} want${w === 1 ? "s" : ""} mending` : ""}.${bare.length && bare.length < 4 ? ` Nothing on ${bare.map((l) => LANE[l]).join(" or ")}.` : ""}`; }
const NUM = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
const K = (g: Game, i: number) => g.flags["k" + i] ?? 0, HP = (g: Game, i: number) => g.flags["kh" + i] ?? 0;
export const LANE = ["the north road", "the east gate", "the south pass", "the west lane"];
/** Is this point within the thing? It lies across the road: 4.6 long, 1.5 deep. */
const over = (i: number, a: { x: number; z: number }) => { const s = SPOTS[i]!, across = s.r ? Math.abs(a.z - s.z) : Math.abs(a.x - s.x), along = s.r ? Math.abs(a.x - s.x) : Math.abs(a.z - s.z); return across < 2.3 && along < 0.85; };

export class Works {
  at = 0; new = false; private lit = SPOTS.map(() => 0); private spent = SPOTS.map(() => 0); private tick = 0; private zone = SPOTS.map(() => 0);
  constructor(private st: Story, private g: Game) {}
  /** Una does not build it for you. She tells you which way up it goes. */
  open() { return !!this.g.flags.met_una && this.g.mapId === "vale" && !this.g.flags.egg_out; }
  usable(at: (id: string, kind: string, label: string, x: number, z: number, r: number, y?: number, bias?: number) => void) {
    if (!this.open() || !this.g.map.hearths[1]?.lit) return; const siege = this.st.night.on; if (siege && siege.phase === "fight") return; SPOTS.forEach((s, i) => { const k = K(this.g, i); at("k:" + i, "build", !k ? "Shore up " + LANE[s.lane] : HP(this.g, i) < 60 ? "Mend the " + WORKS[k]!.name : "See to the " + WORKS[k]!.name, s.x, s.z, 2.4, 1.6, 0.5); });
  }
  use(i: number, p: Actor) { this.at = i; this.new = !this.g.flags.k_seen; this.g.flags.k_seen = 1; this.st.say("k_build", null, p); }
  build(k: number) { const g = this.g, W = WORKS[k]!; this.st.give("bogiron", -W.iron); if (W.scrip) this.st.give("scrip", -W.scrip); g.flags["k" + this.at] = k; g.flags["kh" + this.at] = 100; g.flags["kb" + this.at] = 0; g.flags["kt" + this.at] = 0; const s = SPOTS[this.at]!; g.ev("built", s.x, s.z, { p: k }); g.ev("save", 0, 0); if (!g.flags.built) { g.flags.built = 1; this.st.toast("It stays where you put it. Everything that comes at it wears it down a little."); } this.start(this.at); }
  mend() { const s = SPOTS[this.at]!; this.st.give("bogiron", -1); this.g.flags["kh" + this.at] = 100; this.g.ev("built", s.x, s.z, { p: 0 }); this.start(this.at); }
  mendAll() { const g = this.g; for (const i of worn(g)) { if (this.st.has("bogiron") < 1) break; this.st.give("bogiron", -1); g.flags["kh" + i] = 100; g.ev("built", SPOTS[i]!.x, SPOTS[i]!.z, { p: 0 }); this.start(i); } g.ev("save", 0, 0); }
  brace() { const s = SPOTS[this.at]!, g = this.g; this.st.give("bogiron", -BRACE); g.flags["kb" + this.at] = 1; g.flags["kh" + this.at] = 100; g.ev("built", s.x, s.z, { p: K(g, this.at) }); g.ev("save", 0, 0); this.stop(this.at); this.start(this.at); }
  pull() { const s = SPOTS[this.at]!; this.st.give("bogiron", B(this.g, this.at) ? 2 : 1); this.g.flags["k" + this.at] = 0; this.g.flags["kh" + this.at] = 0; this.g.flags["kb" + this.at] = 0; this.g.ev("built", s.x, s.z, { p: 0 }); this.stop(this.at); }
  private start(i: number) { if (this.st.night.on && K(this.g, i) === 3 && HP(this.g, i) > 0 && !this.zone[i]) { const s = SPOTS[i]!; this.zone[i] = this.g.zone("stove", s.x, s.z + 0.4, B(this.g, i) ? 4.4 : 3, 99999, null).id; } }
  private stop(i: number) { const z = this.g.zones.find((q) => q.id === this.zone[i]); if (z) z.t = z.dur + 1; this.zone[i] = 0; }
  begin() { SPOTS.forEach((_, i) => { this.zone[i] = 0; this.lit[i] = this.spent[i] = 0; this.start(i); }); }
  end() { SPOTS.forEach((_, i) => { this.stop(i); this.lit[i] = 0; }); }
  wave() { this.spent.fill(0); }
  private wear(i: number, n: number) { const g = this.g, k = "kh" + i, was = HP(g, i); if (g.flags.gift_timber) n *= 0.5; if (B(g, i)) n *= 0.5; g.flags[k] = Math.max(0, was - n); if (was > 0 && was - n <= 0) { const s = SPOTS[i]!; g.ev("collapse", s.x, s.z, { p: K(g, i) }); this.stop(i); this.st.toast(`The ${WORKS[K(g, i)]!.name} on ${LANE[s.lane]} has gone.`); } }
  /** It has had one of them. Pip keeps count, so it does. */
  private took(i: number) { this.g.flags["kt" + i] = (this.g.flags["kt" + i] ?? 0) + 1; }
  /** Someone lay down and slept by a stove. */
  rested(a: Actor) { SPOTS.forEach((s, i) => { if (K(this.g, i) === 3 && dist(a.x, a.z, s.x, s.z) < 3.4) this.wear(i, 9); }); }
  step(dt: number, foes: Actor[]) {
    const g = this.g; this.tick += dt; const beat = this.tick > 0.5; if (beat) this.tick = 0;
    for (let i = 0; i < SPOTS.length; i++) {
      const k = K(g, i), s = SPOTS[i]!; if (!k || HP(g, i) <= 0) continue;
      if (k === 1) for (const m of foes) { if (m.alt > 0.5 || !over(i, m)) continue; const e = Math.exp(-dt * 9); m.vx *= e; m.vz *= e; if (beat) { const was = m.dead; g.hurt(m, { dmg: B(g, i) ? 10 : 5, poise: B(g, i) ? 22 : 14, dx: 0, dz: 0, el: "iron", soft: m.kind === "ox" }); if (m.dead && !was) this.took(i); this.wear(i, m.kind === "ox" ? 14 : 2.4); } }
      else if (k === 2) {
        if (this.lit[i]! > 0) { this.lit[i]! -= dt; if (beat) for (let j = -2; j <= 2; j++) g.heat.add(s.x + (s.r ? 0 : j), s.z + (s.r ? j : 0), 1.1, 0.55); for (const m of foes) if (over(i, m)) { m.burn = Math.max(m.burn, 2.2); if (beat) { const was = m.dead; g.hurt(m, { dmg: B(g, i) ? 10 : 7, dx: 0, dz: 0, el: "fire", soft: true }); if (m.dead && !was) this.took(i); } } }
        else if (this.spent[i]! < (B(g, i) ? 2 : 1) && foes.filter((m) => over(i, m)).length >= 1) { this.spent[i]!++; this.lit[i] = 9; g.ev("flashover", s.x, s.z, { p: 2.4 }); this.wear(i, 12); }
      }
    }
  }
}
const can = (k: number) => (s: Story) => !K(s.g, s.works.at) && s.has("bogiron") >= WORKS[k]!.iron && s.has("scrip") >= WORKS[k]!.scrip;
const c = (k: number, t: string): Choice => ({ t, dyn: (s) => (can(k)(s) ? t : t + " Not enough for that yet."), if: (s) => !K(s.g, s.works.at), dim: (s) => !can(k)(s), do: (s) => s.works.build(k) });
export const KNODES: Record<string, Node> = {
  k_build: { l: (s) => { const i = s.works.at, k = K(s.g, i), L = LANE[SPOTS[i]!.lane]!, have = `You have ${s.has("bogiron")} bog iron and ${s.has("scrip")} scrip.`; return k ? [["none", HP(s.g, i) <= 0 ? `What is left of the ${WORKS[k]!.name}. It did what it was for. ${have}`: `The ${WORKS[k]!.name}, on ${L}. ${HP(s.g, i) > 90 ? "Sound." : HP(s.g, i) > 50 ? "Knocked about." : "It will not take another night like the last one."}${B(s.g, i) ? " Braced." : ""}${s.g.flags["kt" + i] ? ` It has had ${s.g.flags["kt" + i] === 1 ? "one" : s.g.flags["kt" + i]} of them.` : ""} ${have}`]] : !s.works.new ? [["none", `Room for something here, on ${L}. ${have}`]] : [["none", `They come in by ${L} on a Long Night, and there is room here to put something in their way. ${have}`], ["none", "Stakes, 2 iron: slows and cuts whatever crosses. A slag trough, 3 iron: goes up under the first of them, once a wave. An old stove, 2 iron and 3 scrip: the Hearthless stop at it to get warm, and so can you."]]; },
    c: [c(1, "Stakes. (2 iron) Slow them and cut them."), c(2, "A slag trough. (3 iron) Goes up under the first of them."), c(3, "An old stove. (2 iron, 3 scrip) The Hearthless stop at it."), { t: "Mend it. (1 iron)", if: (s) => !!K(s.g, s.works.at) && HP(s.g, s.works.at) < 95 && s.has("bogiron") > 0, do: (s) => s.works.mend() }, { t: "Mend everything.", dyn: (s) => `Mend everything that needs it. (${Math.min(s.has("bogiron"), worn(s.g).length)} iron)`, if: (s) => s.has("bogiron") > 1 && worn(s.g).length > 1, do: (s) => s.works.mendAll() }, { t: "Brace it.", dyn: (s) => `Brace it. (${BRACE} iron) ${["", "Longer stakes, iron tipped, and they last.", "Deep enough to go up twice a wave.", "A bigger fire, and more of them round it."][K(s.g, s.works.at)]}`, if: (s) => !!K(s.g, s.works.at) && HP(s.g, s.works.at) > 0 && !B(s.g, s.works.at) && s.has("bogiron") >= BRACE, do: (s) => s.works.brace() }, { t: "Take it down.", dyn: (s) => `Take it down. (${B(s.g, s.works.at) ? 2 : 1} iron back)`, if: (s) => !!K(s.g, s.works.at), do: (s) => s.works.pull() }, { t: "Leave it." }] },
};
