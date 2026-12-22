import type { Line } from "./sim/fish";
import type { Room } from "trystero";
import type { App } from "./main";
import { Game } from "./sim/game";
import { buildVale } from "./sim/map";
import { HEROES, KINDS } from "./sim/data";
import { makePlayer } from "./sim/player";
import { Actor, Ev, PlayerData, noCmd } from "./sim/types";
import { angDiff, clamp, dist, lerp, sat, wrap } from "./core/math";

/**
 * Online: the host's world is the only real one. It sends what is near you twenty times a second; you run your own
 * bearer at once, on your own machine, and see everyone else a tenth of a second late. Blows against someone far
 * away land only after their answer has had time to arrive, so a dodge on their screen is a dodge.
 */
const VER = 3, RATE = 1 / 20, LAG = 0.1, SEE = 36;
const HEAVY = ["slot", "hero", "name", "tool", "tools", "coat", "coats", "w", "workings", "tempers", "fits", "fitBag", "mods", "maxCoals", "maxDash", "ease", "kills", "downs", "pick", "revives"] as const;
const OWN = new Set(["swing", "dash", "lid", "throw", "cast", "shot", "charged", "slam", "hit", "empty", "stir", "heal"]);
const r2 = (n: number) => Math.round(n * 100) / 100, r1 = (n: number) => Math.round(n * 10) / 10;
const clean = (s: string) => s.replace(/</g, "‹").replace(/&(?!#?\w+;)/g, "+");
type Row = [id: number, x: number, z: number, face: number, act: string, mv: string, t: number, dur: number, hp: number, bits: number, alt: number, st: number[] | 0, extra?: any];
interface Snap { t: number; A: Map<number, Row>; L: Row[]; E: Ev[] }
interface Guest { id: string; p: Actor | null; known: Set<number>; parts: Record<string, string>; heavy: Map<number, string>; ev: Ev[]; ack: number; press: number; cmd: any; x: number; z: number; tp: number; ready: boolean; heatT: number; hx: number; hz: number }

const line = (q?: any[]): Line | undefined => (q ? { x: q[0], z: q[1], ph: q[2], t: q[3], next: q[4], id: q[5], g: q[6], d: q[7], ten: q[8], run: q[9], lure: q[10], best: !!q[11], wait: !!q[12], nibs: 0, help: 0 } : undefined);
export class Net {
  on = false; host = false; code = ""; status = ""; typed = new URLSearchParams(location.search).get("join")?.toUpperCase().slice(0, 6) ?? "";
  private room: Room | null = null; private tx: ((s: string, to?: string) => void) | null = null; private hx: ((b: Uint8Array, to?: string) => void) | null = null; private guests = new Map<string, Guest>(); private acc = 0;
  private hostId = ""; private me = 0; private snaps: Snap[] = []; private clock = 0; private off = 0; private tp = 0; private seq = 0; private timer = 0; private spent = 0; private lastCoals = 0; private sendT = 0; private tookT = 0; ping = 0;
  constructor(public app: App) {}
  private say(s: string) { this.status = s; (this.app.ui.any("online") as any)?.data.draw?.(); }

  /* ---- the road ---- */
  private async connect(code: string) {
    const { joinRoom } = await import("trystero"); if (!this.on || this.code !== code) return; const room = (this.room = joinRoom({ appId: "coalbearers:road", identity: "none" }, code)); const m = room.makeAction<string>("m"), h = room.makeAction<any>("h");
    this.tx = (s, to) => void m.send(s, to ? { target: to } : undefined).catch(() => {}); this.hx = (b, to) => void h.send(b, to ? { target: to } : undefined).catch(() => {});
    m.onMessage((s, c) => { try { this.got(JSON.parse(clean(String(s))), c.peerId); } catch (e) { console.warn("net", e); } }); h.onMessage((b, c) => { if (c.peerId === this.hostId) this.gotHeat(b instanceof Uint8Array ? b : new Uint8Array(b)); });
    room.onPeerJoin(({ peerId }) => { if (!this.host) this.tx?.(JSON.stringify({ k: "hi", v: VER }), peerId); }); room.onPeerLeave(({ peerId }) => this.gone(peerId));
  }
  open() { if (this.on) return; const start = () => { this.on = this.host = true; this.code = word(); this.say("Waiting on the road. The game goes on meanwhile."); this.connect(this.code).catch(() => this.fail("The road could not be opened. Are you online?")); }; if (this.app.state === "play") start(); else { this.app.ui.any("online")?.close(); const go = () => setTimeout(() => { start(); this.app.ui.online(); }, 900); if (this.app.hasSave()) { this.app.resume(); go(); } else this.app.ui.select("new", (h, d) => { this.app.newGame(h, d); go(); }); } }
  join(code: string) { if (this.on) return; this.on = true; this.host = false; this.code = code.toUpperCase(); this.hostId = ""; this.say("Looking for them. This can take a few breaths."); this.connect(this.code).catch(() => this.fail("The road is closed. Are you online?")); clearTimeout(this.timer); this.timer = window.setTimeout(() => { if (this.on && !this.hostId) this.fail("Nobody answered to that word. Check it with them and try again."); }, 40000); }
  private fail(s: string) { this.shut(); this.say(s); }
  private shut() { clearTimeout(this.timer); const r = this.room; this.on = this.host = false; this.room = null; this.tx = this.hx = null; this.hostId = ""; this.snaps = []; for (const g of this.guests.values()) this.drop(g); this.guests.clear(); this.status = ""; r?.leave().catch(() => {}); }
  leave() { if (!this.on) return; this.tx?.(JSON.stringify({ k: "bye" })); const guest = !this.host && this.app.game?.client; if (guest) this.keepMine(); setTimeout(() => {}, 0); this.shut(); if (guest && this.app.state === "play") this.app.toTitle(); }
  private gone(id: string) { if (this.host) { const g = this.guests.get(id); if (g) { this.drop(g); this.guests.delete(id); } this.count(); } else if (id === this.hostId) { this.keepMine(); this.shut(); if (this.app.game?.client) this.app.toTitle(); setTimeout(() => this.app.ui.toast("Their fire has gone out of sight."), 900); } }
  private drop(g: Guest) { const G = this.app.game; if (!g.p || !G) return; if (g.p.pl!.carryEgg) G.story.dropEgg(g.p); this.app.keep(g.p); G.removePlayer(g.p); this.app.ui.toast(`${g.p.pl!.name} has gone home.`); g.p = null; }
  private count() { const n = [...this.guests.values()].filter((g) => g.p).length; this.say(n ? `${n === 1 ? "One bearer has" : n + " bearers have"} found you.` : "Waiting on the road. The game goes on meanwhile."); }
  /** What a guest earned goes home with them, if they carry that bearer in their own winter too. */
  private keepMine() { const p = this.app.game?.players.find((q) => q.id === this.me); if (p) this.app.bringHome(p); }

  /* ---- messages ---- */
  private got(m: any, from: string) {
    if (this.host) {
      const G = this.app.game; if (!G) return; let g = this.guests.get(from);
      if (m.k === "hi") { if (m.v !== VER) { this.tx!(JSON.stringify({ k: "no", s: "One of you has an older copy of the game. Reload and try again." }), from); return; } if (G.players.length >= 4) { this.tx!(JSON.stringify({ k: "no", s: "Four already walk that road." }), from); return; } if (!g) this.guests.set(from, (g = { id: from, p: null, known: new Set(), parts: {}, heavy: new Map(), ev: [], ack: 0, press: 0, cmd: noCmd(), x: 0, z: 0, tp: 0, ready: false, heatT: 0, hx: 0, hz: 0 })); this.tx!(JSON.stringify({ k: "who", taken: G.players.map((p) => p.pl!.hero) }), from); }
      else if (m.k === "in" && g && !g.p) { const H = HEROES.find((h) => h.id === m.hero); if (!H || G.players.length >= 4) return; const p = this.app.joinHero(H.id, "", from); if (m.me && !this.app.roster.some((q) => q.hero === H.id)) try { G.story.applyPlayer(p, sane(m.me, p)); } catch { /* keep the plain bearer */ } g.p = p; g.x = p.x; g.z = p.z; g.ack = G.time; this.tx!(JSON.stringify({ k: "yes", id: p.id, map: G.mapId }), from); this.count(); }
      else if (m.k === "c" && g?.p) { g.cmd = { mx: num(m.m[0], 1), mz: num(m.m[1], 1), ax: num(m.m[2], 1), az: num(m.m[3], 1), aim: !!m.m[4], ad: num(m.m[5], 30), auto: !!m.m[6], b: m.b | 0 }; g.press |= m.p | 0; g.x = num(m.x, 300); g.z = num(m.z, 300); g.ack = num(m.h, 1e7); if (m.tp !== undefined && m.tp < g.tp) { g.x = g.p.x; g.z = g.p.z; } }
      else if (m.k === "rdy" && g) g.ready = true; else if (m.k === "a" && g?.p) G.story.ui(g.p, String(m.a), String(m.v ?? "")); else if (m.k === "bye") this.gone(from); return;
    }
    if (m.k === "who" && !this.hostId) { this.hostId = from; clearTimeout(this.timer); const ui = this.app.ui; ui.any("online")?.close(); const taken = (m.taken as string[]).map((h) => HEROES.findIndex((q) => q.id === h)); const p = ui.select("online", (h) => { this.tx?.(JSON.stringify({ k: "in", hero: h[0], me: this.app.mine(h[0]!) }), from); ui.toast("Walking over to them."); }, this.app.input.last.id, taken); const back = p.back; p.back = () => { back?.(); this.leave(); this.app.ui.title(); }; }
    else if (from !== this.hostId) return; else if (m.k === "no") { this.fail(m.s); } else if (m.k === "yes") this.begin(m.id); else if (m.k === "s") this.take(m); else if (m.k === "bye") this.gone(from);
  }
  private begin(id: number) { this.me = id; this.snaps = []; this.off = 0; this.tp = 0; const G = new Game(buildVale(), 1); G.client = true; G.noSpawn = true; G.me = id; this.app.enterNet(G); }
  ready() { this.tx?.(JSON.stringify({ k: "rdy" }), this.hostId); }
  send(a: string, v: string) { this.tx?.(JSON.stringify({ k: "a", a, v }), this.hostId); }

  /* ---- every frame ---- */
  /** Before the world steps. */
  frame(dt: number) {
    const G = this.app.game; if (!this.on || !G) return;
    if (this.host) { for (const g of this.guests.values()) if (g.p) { const pl = g.p.pl!; pl.cmd = { ...g.cmd, b: g.cmd.b | g.press }; g.press = 0; pl.lag = clamp(G.time - g.ack + LAG, 0.06, 0.4); } return; }
    if (G.client) this.show(dt);
  }
  /** After it has. */
  post(dt: number, evs: Ev[]) {
    const G = this.app.game; if (!this.on || !G || !this.tx) return;
    if (!this.host) { const p = G.players.find((q) => q.id === this.me); if (!p) return; const c = p.pl!.cmd; this.sendT -= dt; const press = c.b & ~this.seq; this.seq = c.b; if (press || this.sendT <= 0) { this.sendT = 1 / 40; this.tx(JSON.stringify({ k: "c", m: [r2(c.mx), r2(c.mz), r2(c.ax), r2(c.az), c.aim ? 1 : 0, r1(c.ad), c.auto ? 1 : 0], b: c.b, p: press, x: r2(p.x), z: r2(p.z), h: r2(this.clock), tp: this.tp }), this.hostId); } return; }
    for (const g of this.guests.values()) { const p = g.p; if (!p) continue; for (const e of evs) if (!e.x || dist(e.x, e.z, p.x, p.z) < SEE) g.ev.push(e);
      // They know best where their own feet are, unless something here moved them.
      const d = dist(p.x, p.z, g.x, g.z), held = p.act === "down" || p.frozen > 0 || p.pl!.grabbed || p.pl!.fish || (G.story.ride && G.story.ride.ph !== "come"); if (d > 5) { g.tp++; g.x = p.x; g.z = p.z; } else if (!held && G.map.walkable(g.x, g.z, 0.2)) { const k = p.act === "stagger" ? 0.1 : 0.4; p.x = lerp(p.x, g.x, k); p.z = lerp(p.z, g.z, k); } }
    this.acc += dt; if (this.acc < RATE) return; this.acc = Math.min(this.acc - RATE, RATE); for (const g of this.guests.values()) if (g.p && g.ready) this.snap(G, g);
  }

  /* ---- host: what one guest can see ---- */
  private snap(G: Game, g: Guest) {
    const p = g.p!, A: Row[] = [], N: any[] = [], st = G.story; for (const a of G.actors) {
      if (a.gone || a.sleep || (a.pl?.away) || (!a.pl && !a.boss?.active && dist(a.x, a.z, p.x, p.z) > SEE)) continue; if (!g.known.has(a.id)) { g.known.add(a.id); N.push({ id: a.id, kind: a.kind, team: a.team, look: a.look, scale: a.scale, name: a.name, npc: a.npc, carry: a.carry, max: a.max, pmax: a.pmax, owner: a.owner, r: a.r, lvl: a.lvl, boss: a.boss ? { id: a.boss.id, arena: a.boss.arena } : undefined }); }
      const s = [a.burn, a.wet, a.chill, a.frozen, a.crack, a.rime, a.panic, a.poise, a.lastHit < 9 ? a.lastHit : 9].map(r1), row: Row = [a.id, r2(a.x), r2(a.z), r2(a.face), a.act, a.mv, r2(a.t), r2(Math.min(a.dur, 999)), r1(a.hp), (a.dead ? 1 : 0) | (a.boss?.active ? 2 : 0) | (a.inv > 0.1 ? 4 : 0) | (a.stop > 0 ? 8 : 0), r2(a.alt), s.some((v, i) => (i === 7 ? v < a.pmax - 1 : i === 8 ? v < 9 : v)) ? s : 0];
      const X: any = {}; let any = false; if (a.pl) { const l = a.pl; X.p = [l.coals, r1(l.stir), r1(l.lid), r2(l.charge), l.last, l.combo, r2(l.hugT), l.grabbed, r1(l.downT), l.carryEgg ? 1 : 0, l.dashes, r1(l.cd[0]), r1(l.cd[1]), l.hugWith, l.mash]; const B: Record<string, number> = {}; for (const k in l.buffs) if (l.buffs[k]! > 0) B[k] = r1(l.buffs[k]!); X.b = B; if (l.fish) { const f = l.fish; X.f = [r2(f.x), r2(f.z), f.ph, r2(f.t), r2(f.next), f.id, f.g, r2(f.d), r2(f.ten), r2(f.run), r1(f.lure), f.best ? 1 : 0, f.wait ? 1 : 0]; } if (a === p) X.k = [r1(a.kx), r1(a.kz), g.tp]; any = true; } if (a.boss?.nodes) { X.n = a.boss.nodes.map((q) => [r2(q.x), r2(q.z), r2(q.r), r2(q.hot)]); any = true; } if (a.boss) { X.o = [a.boss.phase, a.boss.data.armor ?? 0]; X.m = r1(a.max); any = true; } if (a.squad) { X.q = a.squad.state; any = true; } if (a.say) { X.s = a.say.s; any = true; } if (a.carry) { X.c = a.carry; any = true; } if (any) row.push(X); A.push(row);
    }
    if (g.known.size > 900) g.known = new Set(A.map((r) => r[0]));
    const near = (q: { x: number; z: number }) => dist(q.x, q.z, p.x, p.z) < SEE; const m: any = { k: "s", t: r2(G.time), A }; if (N.length) m.N = N; const P = G.projs.filter(near).map((q) => [q.id, q.kind, r2(q.x), r2(q.z), r2(q.y), r1(q.vx), r1(q.vz), r1(q.vy), q.team, q.owner, r2(q.t), r1(q.life), q.rest ? 1 : 0, q.data ?? 0]), Z = G.zones.filter(near).map((q) => [q.id, q.kind, r2(q.x), r2(q.z), r1(q.r), r2(q.t), r1(q.dur), q.team, q.data ?? 0, q.owner]), I = G.items.filter(near).map((q) => [q.id, q.kind, r2(q.x), r2(q.z), r2(q.y), q.n, r1(q.t)]); if (P.length) m.P = P; if (Z.length) m.Z = Z; if (I.length) m.I = I; if (g.ev.length) m.E = g.ev; g.ev = [];
    // The slow things, only when they change.
    const F = st.hollow.floor, S: any = {}; const put = (k: string, v: unknown) => { const s = JSON.stringify(v ?? null); if (g.parts[k] !== s) { g.parts[k] = s; S[k] = v ?? null; } }; put("hol", F ? { d: st.hollow.depth, s: F.seed, w: F.twist, done: st.hollow.done, o: F.boxes.map((b) => (b.open ? 1 : 0)), g: F.plugs.map((b) => b.gone) } : null); put("flags", G.flags); put("lit", G.map.hearths.filter((h) => h.lit).map((h) => h.id)); put("clock", Math.round(G.clock * 50) / 50); put("storm", r1(G.storm)); put("dlg", st.dlg && { ...st.dlg, t: 0 }); put("card", st.card); put("shop", st.shop); put("cards", st.cards && { ...st.cards, T: st.cards.T && { ...st.cards.T, t: 0 } }); put("ride", st.ride && { ...st.ride, t: 0, leg: 0 }); put("egg", st.egg && { x: r2(st.egg.x), z: r2(st.egg.z), held: st.egg.held, y: r2(st.egg.y) }); put("siege", st.siege && { ...st.siege, t: Math.ceil(st.siege.t), hp: Math.round(st.siege.hp) }); put("duel", G.duel && { ...G.duel, t: Math.ceil(G.duel.t) }); put("boss", st.boss?.id ?? 0); put("arm", st.wrestle && { ...st.wrestle, v: r2(st.wrestle.v), t: Math.floor(st.wrestle.t * 2) / 2, next: 0, now: st.wrestle.now > 0 ? 1 : 0, over: st.wrestle.over > 0 ? 1 : 0 }); put("braz", st.braziers.map((b) => (b.lit ? 1 : 0))); put("plots", st.plots.map((q) => [q.stage, q.wet > 0 ? 1 : 0])); put("track", st.tracked); put("heat", [r2(G.heat.thaw), r2(G.heat.cold)]); if (Object.keys(S).length) m.S = S;
    const W: any = {}; let w = 0; for (const q of G.players) { const o: any = {}; for (const k of HEAVY) o[k] = (q.pl as any)[k]; o.max = q.max; const s = JSON.stringify(o); if (g.heavy.get(q.id) !== s) { g.heavy.set(q.id, s); W[q.id] = o; w++; } } if (w) m.W = W; m.L = G.players.map((q) => q.id); this.tx!(JSON.stringify(m), g.id);
    g.heatT -= RATE; if (g.heatT <= 0) { g.heatT = 0.25; this.sendHeat(G, g); }
  }
  private sendHeat(G: Game, g: Guest) { const H = G.heat, n = H.n, w = 60, h = 44, x0 = clamp((g.p!.x | 0) - 30, 0, n - w), z0 = clamp((g.p!.z | 0) - 22, 0, n - h), b = new Uint8Array(4 + w * h * 4); b[0] = x0; b[1] = z0; b[2] = w; b[3] = h; let o = 4; for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const i = (z0 + z) * n + x0 + x; b[o++] = sat((H.temp[i]! + 1) / 2.2) * 255; b[o++] = sat(H.snow[i]!) * 255; b[o++] = sat(H.map.water[i] ? H.ice[i]! : H.wet[i]!) * 255; b[o++] = sat(H.fire[i]!) * 255; } this.hx!(b, g.id); }

  /* ---- guest: put it on screen ---- */
  private gotHeat(b: Uint8Array) { const G = this.app.game; if (!G?.client) return; const H = G.heat, n = H.n, x0 = b[0]!, z0 = b[1]!, w = b[2]!, h = b[3]!; if (x0 + w > n || z0 + h > n || b.length < 4 + w * h * 4) return; let o = 4; for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const i = (z0 + z) * n + x0 + x; H.temp[i] = (b[o++]! / 255) * 2.2 - 1; H.snow[i] = b[o++]! / 255; const q = b[o++]! / 255; if (H.map.water[i]) H.ice[i] = q; else H.wet[i] = q; const f = b[o++]! / 255; H.fire[i] = f; if (f > 0.1) { H.burning.add(i); H.fuel[i] = 0.5; } else H.burning.delete(i); } H.dirty = true; }
  private take(m: any) {
    const G = this.app.game; if (!G?.client) return; const now = performance.now() / 1000; const o = m.t - now; if (!this.snaps.length || o > this.off || Math.abs(o - this.off) > 1) this.off = o; else this.off += (o - this.off) * 0.02; if (m.S) this.state(G, m.S);
    for (const n of m.N ?? []) if (!G.byId.has(n.id)) this.meet(G, n); for (const id in m.W ?? {}) { let p = G.byId.get(+id); if (!p) { p = makePlayer(G, m.W[id].hero, m.W[id].slot, m.W[id].name); G.byId.delete(p.id); p.id = +id; G.byId.set(p.id, p); G.actors.push(p); } if (!p.pl) { G.actors = G.actors.filter((a) => a.id !== +id); const q = makePlayer(G, m.W[id].hero, m.W[id].slot, m.W[id].name); q.id = +id; q.x = p.x; q.z = p.z; p = q; G.actors.push(p); G.byId.set(p.id, p); } const { max, ...pl } = m.W[id]; p.max = max; Object.assign(p.pl!, pl); if (!pl.pick) p.pl!.pick = undefined; if (!G.players.includes(p)) { G.players.push(p); G.players.sort((a, b) => a.pl!.slot - b.pl!.slot); if (p.id === this.me) this.app.seatNet(p); } }
    for (const p of G.players.slice()) if (!m.L.includes(p.id)) { this.app.ui.toast(`${p.pl!.name} has gone home.`); p.gone = true; G.players = G.players.filter((q) => q !== p); G.actors = G.actors.filter((q) => q !== p); G.byId.delete(p.id); }
    const A = new Map<number, Row>(); for (const r of m.A as Row[]) A.set(r[0], r); this.snaps.push({ t: m.t, A, L: m.A, E: m.E ?? [] }); if (this.snaps.length > 40) this.snaps.shift();
    const seen = new Set<number>(); for (const q of m.P ?? []) { seen.add(q[0]); let p = G.projs.find((e) => e.id === q[0]); if (!p) { p = { id: q[0], kind: q[1], x: q[2], z: q[3], y: q[4], vx: 0, vz: 0, vy: 0, team: q[8], owner: q[9], t: q[10], life: q[11], dmg: 0, r: 0.2, hits: [], heat: 0 }; G.projs.push(p); } else { p.x = lerp(p.x, q[2], 0.5); p.z = lerp(p.z, q[3], 0.5); p.y = lerp(p.y, q[4], 0.5); } p.vx = q[5]; p.vz = q[6]; p.vy = q[7]; p.rest = !!q[12]; p.data = q[13]; p.life = q[11]; p.team = q[8]; } G.projs = G.projs.filter((p) => seen.has(p.id));
    G.zones = (m.Z ?? []).map((q: any) => { const z = G.zones.find((e) => e.id === q[0]) ?? { id: q[0], kind: q[1], t: q[5] } as any; return Object.assign(z, { x: q[2], z: q[3], r: q[4], dur: q[6], team: q[7], data: q[8], owner: q[9] }); }); G.items = (m.I ?? []).map((q: any) => { const i = G.items.find((e) => e.id === q[0]) ?? { id: q[0], kind: q[1], vx: 0, vz: 0, vy: 0, y: q[4], x: q[2], z: q[3] } as any; i.t = q[6]; i.n = q[5]; i.x = lerp(i.x, q[2], 0.6); i.z = lerp(i.z, q[3], 0.6); i.y = q[4]; return i; });
  }
  private meet(G: Game, n: any) { const k = KINDS[n.kind]; const a: Actor = { id: n.id, kind: n.kind, team: n.team, x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0, face: 0, r: n.r, alt: 0, va: 0, hp: n.max, max: n.max, poise: n.pmax, pmax: n.pmax, pdelay: 0, act: "idle", mv: "", t: 0, dur: 0, stop: 0, inv: 0, flash: 0, hits: [], burn: 0, wet: 0, chill: 0, frozen: 0, crack: 0, rime: 0, panic: 0, speed: 0, phase: 0, dead: false, gone: false, name: n.name, look: n.look, npc: n.npc, carry: n.carry, lvl: n.lvl, owner: n.owner, lastHit: 99, lastBy: 0, y: 0, scale: n.scale, boss: n.boss ? { ...n.boss, phase: 0, t: 0, next: "", seq: 0, active: false, data: {} } : undefined } as Actor; void k; (a as any).fresh = true; G.actors.push(a); G.byId.set(a.id, a); if (a.kind === "dog") G.story.dog = a; }
  private state(G: Game, S: any) {
    const st = G.story, any = st as any; if ("hol" in S) { st.hollow.mirror(S.hol); G.actors = G.actors.filter((a) => a.pl); G.byId = new Map(G.actors.map((a) => [a.id, a])); } if (S.flags) G.flags = S.flags; if (S.heat) { G.heat.thaw = S.heat[0]; G.heat.cold = S.heat[1]; G.heat.rebase(); } if (S.lit) { let ch = false; for (const h of G.map.hearths) { const on = S.lit.includes(h.id); if (h.lit !== on) { h.lit = on; ch = true; } } if (ch) G.heat.rebase(); } if ("clock" in S) G.clock = S.clock; if ("storm" in S) G.storm = S.storm; for (const k of ["dlg", "card", "shop", "cards", "egg", "siege", "ride"]) if (k in S) any[k] = S[k]; if ("duel" in S) G.duel = S.duel; if ("boss" in S) any.mirrorBoss = S.boss; if ("arm" in S) st.wrestle = S.arm; if (S.braz) S.braz.forEach((b: number, i: number) => (st.braziers[i]!.lit = !!b)); if (S.plots) S.plots.forEach((q: number[], i: number) => { st.plots[i]!.stage = q[0]!; st.plots[i]!.wet = q[1] ? 1 : 0; }); if ("track" in S) st.tracked = S.track;
  }
  private show(dt: number) {
    const G = this.app.game!, now = performance.now() / 1000, rt = (this.clock = now + this.off - LAG); if (this.snaps.length < 2) return; G.time = Math.max(G.time, rt); while (this.snaps.length > 2 && this.snaps[1]!.t <= rt) { this.fire(G, this.snaps.shift()!); this.tookT = now; }
    const S0 = this.snaps[0]!, S1 = this.snaps[1]!, k = clamp((rt - S0.t) / Math.max(0.01, S1.t - S0.t), 0, 1.25); if (S0.E.length && rt >= S0.t) { this.fire(G, S0); }
    for (const a of G.actors) { const r0 = S0.A.get(a.id), r1_ = S1.A.get(a.id); if (a.pl && a.id === this.me) { this.mine(G, a, this.snaps[this.snaps.length - 1]!.A.get(a.id)); continue; } if (!r0) { if (!a.pl) { a.sleep = true; if (!this.snaps.some((q) => q.A.has(a.id))) a.gone = true; } continue; } a.sleep = false; const A = r0, B = r1_ ?? A, ox = a.x, oz = a.z, jump = dist(A[1], A[2], B[1], B[2]) > 4; const q = jump ? (k < 0.5 ? 0 : 1) : k; a.x = lerp(A[1], B[1], q); a.z = lerp(A[2], B[2], q); a.face = wrap(A[3] + angDiff(A[3], B[3]) * clamp(k, 0, 1)); a.alt = lerp(A[10], B[10], clamp(k, 0, 1)); a.act = A[4]; a.mv = A[5]; a.dur = A[7]; a.stop = A[9] & 8 ? 0.02 : 0; a.t = A[6] + (a.stop ? 0 : Math.max(0, rt - S0.t)); a.hp = A[8]; if (!(A[9] & 1)) a.dead = false; else a.dead = true; a.inv = A[9] & 4 ? 0.2 : 0; this.lay(a, A); a.y = G.map.height(a.x, a.z); if ((a as any).fresh) { (a as any).fresh = false; } else if (dt > 0) { const v = Math.min(12, dist(a.x, a.z, ox, oz) / dt); a.speed += (v - a.speed) * Math.min(1, dt * 14); a.phase += v * dt; a.vx = (a.x - ox) / dt; a.vz = (a.z - oz) / dt; } a.flash = Math.max(0, a.flash - dt * 7); }
    if (G.actors.some((a) => a.gone)) { for (const a of G.actors) if (a.gone) G.byId.delete(a.id); G.actors = G.actors.filter((a) => !a.gone); } const bid = (G.story as any).mirrorBoss; (G.story as any).bossOn = bid ? (G.byId.get(bid) ?? null) : null; if (G.story.dog?.gone) G.story.dog = null;
  }
  private lay(a: Actor, r: Row) { const s = r[11]; if (s) [a.burn, a.wet, a.chill, a.frozen, a.crack, a.rime, a.panic, a.poise, a.lastHit] = s as any; else { a.burn = a.wet = a.chill = a.frozen = a.crack = a.rime = a.panic = 0; a.poise = a.pmax; a.lastHit = 99; } const X = r[12]; if (a.boss) a.boss.active = !!(r[9] & 2); if (!X) return; if (X.p && a.pl && a.id !== this.me) this.light(a.pl, X); if (X.n && a.boss) a.boss.nodes = X.n.map((q: number[]) => ({ x: q[0], z: q[1], r: q[2], hot: q[3] })); if (X.o && a.boss) { a.boss.phase = X.o[0]; a.boss.data.armor = X.o[1]; a.max = X.m; } if (X.q) a.squad = { ...(a.squad ?? {}), state: X.q } as any; a.say = X.s ? { s: X.s, t: 1 } : undefined; a.carry = X.c ?? a.carry; }
  private light(l: PlayerData, X: any) { [l.coals, l.stir, l.lid, l.charge, l.last, l.combo, l.hugT, l.grabbed, l.downT] = X.p; l.carryEgg = !!X.p[9]; l.fish = line(X.f); l.hugWith = X.p[13]; l.buffs = { ...EMPTYB, ...X.b }; }
  /** My own bearer: the host decides what happens to me, I decide what I do. */
  private mine(G: Game, a: Actor, r?: Row) {
    if (!r) return; const X = r[12], l = a.pl!; if (!X?.p) return; const now = performance.now() / 1000; a.hp = r[8]; if (l.coals < this.lastCoals) this.spent = now; if (now - this.spent > 0.35) l.coals = X.p[0]; this.lastCoals = l.coals; l.stir = X.p[1]; l.grabbed = X.p[7]; l.hugT = X.p[6]; l.downT = X.p[8]; l.mash = X.p[14]; l.carryEgg = !!X.p[9]; if (l.fish && !X.f && a.act === "fish") G.setAct(a, "idle"); l.fish = line(X.f); if (l.lid - X.p[2] > 25) l.lid = X.p[2]; l.buffs = { ...EMPTYB, ...X.b }; const s = r[11]; if (s) { a.burn = s[0]!; a.chill = s[2]!; a.frozen = s[3]!; } else a.burn = a.chill = a.frozen = 0;
    const theirs = r[4]; if (theirs === "down" && a.act !== "down") { G.setAct(a, "down", 99); a.vx = a.vz = 0; } else if (a.act === "down" && theirs !== "down") { G.setAct(a, "idle"); a.inv = 1; } if (theirs === "stagger" && a.act !== "stagger" && r[6] < 0.2) G.setAct(a, "stagger", r[7]);
    if (X.k[2] !== this.tp) { this.tp = X.k[2]; a.x = r[1]; a.z = r[2]; a.vx = a.vz = a.kx = a.kz = 0; a.y = G.map.height(a.x, a.z); if (this.first) { this.first = false; this.app.view.cam.snap = true; } } else if (l.grabbed || theirs === "down" || a.frozen > 0) { a.x += (r[1] - a.x) * 0.3; a.z += (r[2] - a.z) * 0.3; } if (theirs === "stagger" && r[6] < 0.12 && Math.hypot(a.kx, a.kz) < 1) { a.kx = X.k[0]; a.kz = X.k[1]; }
  }
  first = true;
  private fire(G: Game, S: Snap) { for (const e of S.E) { if (e.k === "map") continue; if (OWN.has(e.k) && (e.id === this.me || e.q === this.me) && (e.k !== "hit" || e.q === this.me)) continue; if (e.k === "ouch" && e.id === this.me) { const p = G.byId.get(this.me); if (p) { p.flash = 1; p.lastHit = 0; p.stop = 0.05; } } if (e.k === "hit" || e.k === "dmg") { const v = G.byId.get(e.id ?? 0); if (v && e.k === "dmg") v.flash = 1; } G.events.push(e); } S.E = []; }
}
const EMPTYB = { cold: 0, quick: 0, veil: 0, strong: 0, fed: 0 };
const num = (v: unknown, m: number) => { const n = +(v as number); return Number.isFinite(n) ? clamp(n, -m, m) : 0; };
/** Nothing a stranger sends is trusted further than this. */
function sane(m: any, p: Actor) { const l = p.pl!, S = (a: any, n = 40) => (Array.isArray(a) ? a.filter((q) => typeof q === "string" && q.length < 24).slice(0, n) : []); return { hero: l.hero, slot: l.slot, name: l.name, tool: String(m.tool), tools: Object.fromEntries(Object.entries(m.tools ?? {}).slice(0, 9).map(([k, v]) => [k, clamp(Number(v) | 0, 1, 4)])), coat: String(m.coat), coats: S(m.coats), w: S(m.w, 2) as [string, string], workings: S(m.workings), tempers: S(m.tempers, 60), fits: S(m.fits, 3), fitBag: S(m.fitBag), ease: num(m.ease, 1) || 1, kills: 0, downs: 0, pick: undefined }; }
/** A word anyone can say aloud over a bad line. */
function word() { const C = "BDFGKLMNPRSTV", V = "AEIOU", r = (s: string) => s[(Math.random() * s.length) | 0]!; return r(C) + r(V) + r(C) + r(V) + r(C) + r(V); }
