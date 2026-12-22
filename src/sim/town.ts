/** The rest of the forty-one. They have no lines to speak of, and a great deal to carry. */
import { TAU, angOf, dist, turnTo } from "../core/math"; import type { Game } from "./game"; import { Actor, Team } from "./types"; import { halt, travel } from "./ai"; import { ringAt } from "./ring"; import { BOARD } from "./board";

const HX = 128, HZ = 143, MAX = 9;
type Spot = { x: number; z: number; f?: number; load?: string };
/** Where there is something to fetch, and where there is somebody to stand beside. */
const FETCH: Spot[] = [{ x: 136, z: 138.4, load: "armlogs" }, { x: 111, z: 138.5, load: "armlogs" }, { x: 131, z: 152.6, load: "pail" }, { x: 129.6, z: 150, load: "pail" }, { x: 133.8, z: 148, load: "sack" }, { x: 137.2, z: 150.6, load: "sack" }, { x: 146.4, z: 148.4, load: "pail" }];
const LINGER: Spot[] = [{ x: 125, z: 143.2 }, { x: 131.2, z: 142.4 }, { x: 128.4, z: 145 }, { x: 125.6, z: 139 }, { x: 122.8, z: 153.4 }, { x: 127.2, z: 157 }, { x: BOARD.x + 0.6, z: BOARD.z + 1.8 }, { x: 134.4, z: 143.6 }];
/** By their job, not by their face: the same people come to the dance, and there they have partners. */
export const isTown = (a: Actor) => a.ai?.role === "town";
export const unnamed = (a: Actor) => !!a.npc && a.npc[0] === "v" && a.npc[1]! <= "9";

const SAY = {
  cold: ["Morning. If it is one.", "Mind the ice by the well. It's had me twice.", "Don't stand still. You'll set.", "It's my turn for the wood. It's always my turn for the wood.", "Is that a live one, in the pot? May I just… There. Thank you.", "We had a cow called Wednesday. That's all. I think about her.", "Eat something before you go. They all went off without eating something.", "I've got both gloves. They're not a pair, but I've both.", "You're taller than Pip said. Or it's the hat.", "I don't look at the wall. I say good night to it, but I don't look."],
  hope: ["There was a light on the east road. I stood and watched it till my tea froze.", "My sister's walking home. To her own house. With her own door.", "I heard a bird. I'm not saying what sort. I heard one.", "Bettany's put onion in. I didn't ask. You don't ask."],
  tam: ["Did you see him? Tam Orrin? Walking about? In a hat?", "I owed Tam for a barrel of russets. I'd got used to not owing it."],
  egg: ["So that's what it was.", "All those nights I sat with my back against it.", "Take it home. Go on. We've blankets.", "It looked at me. I think I said sorry. I hope I did."],
  spring: ["I've opened a window. On purpose.", "It's wet. Everything's wet. Isn't it grand.", "What's that smell? …Oh. It's mud. I'd forgotten mud.", "I've taken my hat off twice today, just to have a go.", "My knees have stopped predicting things.", "I met somebody from the next street. There's a next street."],
  winter: ["Here we go again, then. With wood in, this time.", "I've done this before. I know where I left the shovel.", "It's only a winter. You can say that now. It's only a winter."],
  grim: ["It's quiet, isn't it. Out there. I keep listening for it.", "Warm. Yes. Very warm."],
};

export class Town {
  private t = 2; private deck: Record<string, number> = {}; private quiet = 0; private doors: Spot[] = [];
  constructor(private g: Game) {}
  private get here() { return this.g.actors.filter((a) => isTown(a) && !a.gone); }
  clear() { for (const a of this.here) a.gone = true; }
  private findDoors() { const g = this.g; for (const p of g.map.props) if (/^(house|house2|longhouse|cottage)$/.test(p.t) && dist(p.x, p.z, HX, HZ) < 26) { const o = (p.bz ?? 2) * p.s + 0.75, q = g.solid(p.x + Math.sin(p.r) * o, p.z + Math.cos(p.r) * o); this.doors.push({ x: q.x, z: q.z, f: p.r }); } }
  /** More of them come out as the hearths come back; fewer after dark; all of them to see the fire go. */
  private want() { const g = this.g, F = g.flags, c = g.clock, lit = g.map.hearths.filter((h) => h.lit && !h.great).length, night = c > 21.5 || c < 6; if (F.egg_out && !F.ended) return MAX; const n = F.ended && !g.story.winter.on ? MAX : 2 + lit; return Math.min(MAX, night ? 1 + (n >> 2) : n); }
  step(dt: number) {
    const g = this.g; if (g.client) return; if (g.mapId !== "vale" || g.story.ball.on || g.story.prologue || g.story.card) { if (this.t !== -1) { this.clear(); this.t = -1; } return; } if (this.t === -1) this.t = 0.5;
    this.quiet -= dt; if ((this.t -= dt) > 0) return; this.t = 1.4; if (!g.players.some((p) => dist(p.x, p.z, HX, HZ) < 60)) { this.clear(); return; } if (!this.doors.length) this.findDoors(); if (g.story.siege) return;
    const H = this.here, seen = (x: number, z: number) => g.players.some((p) => dist(p.x, p.z, x, z) < 15); if (H.length >= this.want()) return;
    let i = 0; while (H.some((a) => a.npc === "v" + i)) i++; if (i >= MAX) return; const fresh = !H.length || !seen(HX, HZ), d = this.doors[(i * 3 + Math.floor(g.rng.next() * 2)) % this.doors.length]!, w = g.rng.pick([...FETCH, ...LINGER]), s = fresh && g.rng.chance(0.7) && !seen(w.x, w.z) ? w : d; const q = g.solid(s.x + g.rng.range(-0.8, 0.8), s.z + g.rng.range(-0.4, 0.8));
    const a = g.spawn("npc", q.x, q.z, { npc: "v" + i, team: Team.Folk, name: "", r: 0.3, face: s.f ?? g.rng.range(0, TAU), scale: i === 4 || i === 7 ? 0.74 : 1 }); a.ai = { role: "town", roleT: 0, goal: { x: q.x, z: q.z }, cd: 0, think: 0, tx: 0, tz: 1, seen: 0, mem: { leg: 0, wait: g.rng.range(0.2, 3), pace: g.rng.range(1.25, 1.9) }, home: { x: d.x, z: d.z }, feint: 0, token: 0, pathT: 0, stuck: 0, aware: 0, mood: "", target: 0 }; if (fresh) this.t = 0.05;
  }
  /** One of them, for one step. */
  walk(a: Actor, dt: number) {
    const g = this.g, b = a.ai!, m = b.mem, F = g.flags; a.inv = 1; const go = (s: Spot, load: string) => { b.goal = { x: s.x + g.rng.range(-0.5, 0.5), z: s.z + g.rng.range(-0.3, 0.5) }; m.leg = (m.leg ?? 0) + 1; m.went = 0; m.there = 0; m.idle = 0; m.ck = 0; a.mv = load; };
    const p = g.nearestPlayer(a.x, a.z), pd = p ? dist(p.x, p.z, a.x, a.z) : 99;
    // Indoors, and quickly.
    if (g.story.siege || g.near(a.x, a.z, 9, (e) => e.team === Team.Cold && !e.dead && !e.sleep && e.act !== "watch").length) { let d = this.doors[0]!; for (const q of this.doors) if (dist(q.x, q.z, a.x, a.z) < dist(d.x, d.z, a.x, a.z)) d = q; a.mv = ""; m.leg = 9; if (travel(g, a, d.x, d.z, 3.6, dt, 0.9) || (m.fled = (m.fled ?? 0) + dt) > 9) a.gone = true; return; } m.fled = 0;
    // Something to look at.
    const ring = g.duel ? ringAt(g) : null, egg = F.egg_out && !F.ended ? { x: 128, z: 141 } : null, at = ring ?? egg; if (at) { const n = +a.npc![1]!, k = -2.5 + n * 0.62, R = ring ? 9.6 : 6.4, x = at.x + Math.sin(k) * R, z = at.z + Math.cos(k) * R * 0.86; a.mv = ""; m.leg = 0; m.wait = 3; if (m.set || travel(g, a, x, z, 2.6, dt, 0.9)) { m.set = 1; halt(a, dt); a.face = turnTo(a.face, angOf(at.x - a.x, at.z - a.z), 5 * dt); if (egg && pd < 3.4) this.talk(a); } return; } m.set = 0;
    if (pd < 2.5 && (m.said ?? 0) < g.time) this.talk(a);
    if ((m.stand ?? 0) > 0) { m.stand! -= dt; halt(a, dt); if (p) a.face = turnTo(a.face, angOf(p.x - a.x, p.z - a.z), 7 * dt); return; }
    m.went = (m.went ?? 0) + dt; if ((m.ck = (m.ck ?? 0) + dt) > 0.8) { m.idle = Math.hypot(a.x - (m.lx ?? 0), a.z - (m.lz ?? 0)) < 0.25 ? 1 : 0; m.lx = a.x; m.lz = a.z; m.ck = 0; } const near = dist(a.x, a.z, b.goal.x, b.goal.z);
    if (m.there || travel(g, a, b.goal.x, b.goal.z, m.pace!, dt, 0.7) || m.idle && m.went > 1 && near < 2.4 || m.went > 26) { m.there = 1;
      halt(a, dt); if (m.leg! >= 3) { a.gone = true; return; } if ((m.wait! -= dt) > 0) { if (m.leg === 0 || !a.mv) a.face = turnTo(a.face, angOf(HX - a.x, 141 - a.z), 1.6 * dt); return; } m.wait = g.rng.range(1.5, 5);
      if (m.leg === 0) { const s = g.rng.pick(FETCH); go(s, ""); m.next = FETCH.indexOf(s); } else if (m.leg === 1) { const s = g.rng.chance(0.6) ? g.rng.pick(LINGER) : { x: b.home.x, z: b.home.z }; go(s, FETCH[m.next ?? 0]?.load ?? ""); m.wait = g.rng.range(3, 9); } else go(g.rng.pick(this.doors), "");
    }
  }
  private talk(a: Actor) {
    const g = this.g, m = a.ai!.mem, F = g.flags; if (this.quiet > 0 || g.story.dlg || g.players.some((p) => p.pl!.use && dist(p.x, p.z, a.x, a.z) < 7) /* not across what they are reading */ || g.story.winter.on && g.rng.chance(0.4)) return; const lit = g.map.hearths.filter((h) => h.lit && !h.great).length;
    const k: keyof typeof SAY = g.story.winter.on ? "winter" : F.end_kill ? (g.rng.chance(0.5) ? "grim" : "spring") : F.ended ? "spring" : F.egg_out ? "egg" : F.tam_home && g.rng.chance(0.3) ? "tam" : lit > 2 && g.rng.chance(0.5) ? "hope" : "cold", L = SAY[k], i = this.deck[k] ?? Math.floor(g.rng.next() * L.length); this.deck[k] = i + 1;
    g.bark(a, L[i % L.length]!, 3.6); m.said = g.time + 40; m.stand = 2.6; this.quiet = 14;
  }
}
