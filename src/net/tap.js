// Game code never hears about the network. It asks for a muzzle flash, a radio line, a red lane on the ground, and a tap on
// those same calls writes down what was asked, so another machine can be asked for it too.
import { D } from '../game/fx.js';
import { T } from '../gfx/fx.js';

export const OP = { FX: 0, TPL: 1, EMIT: 2, LIGHT: 3, AT: 4, SHOT: 5, UI: 6, DECAL: 7, SHAKE: 8, WHITE: 9, FROM: 10, HUD: 11, RADIO: 12, BULLET: 13, NADE: 14, SHELL: 15, BOOM: 16, BREAK: 17, SOLID: 18, ADD: 19, REM: 20, SPAWN: 21, GONE: 22, RAG: 23, RISE: 24, GUN: 25, CALLED: 26, END: 27, ITEM: 28, TAKEN: 29, FADING: 30, BOSS: 31, LIGHTNING: 32, CHARGE: 33,
  RAIL: 40, CALL: 41, HIT: 42, ALERT: 43, FIRE: 44, USE: 45, DEAD: 46, CRUSH: 47,
  ADDS: 60, SET: 61, GIVE: 62, PLACE: 63, STAND: 64, HURT: 65, FEED: 66, OUCH: 67, PROMPT: 68, FALL: 69 };
const FXN = ['dust', 'muzzle', 'casing', 'impact', 'blood', 'pool', 'explosion', 'flame', 'fire', 'trail', 'ping', 'bend', 'scorch', 'step', 'groundHit', 'breakup'];
const QUIET = new Set(['step', 'groundHit', 'breakup']); // every machine makes these for itself, except under a player's own boots
const HUDN = ['objective', 'sub', 'progress', 'banner', 'callout', 'tip', 'float', 'hitmark', 'damage', 'clearPops', 'scorePop', 'style', 'deny', 'boss'];
const q2 = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
const plain = (o) => { if (o === null || typeof o !== 'object') return q2(o); const r = {}; for (const k in o) { const v = o[k]; if (typeof v === 'number') r[k] = q2(v); else if (typeof v === 'string' || typeof v === 'boolean') r[k] = v; } return r; };
const hex = (c) => (typeof c === 'string' ? parseInt(c.slice(1), 16) : 0), HEX = new Map();
export const colour = (n) => { let s = HEX.get(n); if (!s) HEX.set(n, (s = '#' + n.toString(16).padStart(6, '0'))); return s; };

export class Tap {
  // send(ev): to everyone. whisper(p, ev): to one player's machine only.
  constructor(g, { host, send, whisper }) {
    Object.assign(this, { g, host, send, whisper, off: host ? 0 : 1, to: null, tpl: new Map(), marks: [], beams: [], loops: [], undo: [], said: {} });
    this.effects(); this.sound(); this.time();
    if (host) this.screen();
  }
  quiet(fn) { this.off++; try { return fn(); } finally { this.off--; } }
  loud(fn) { if (!this.host) return fn(); const o = this.off; this.off = 0; try { return fn(); } finally { this.off = o; } }
  // p owns what follows. Readouts, clicks and shakes go to that player's screen and no other; what happens in the world is still for all.
  as(p, fn) { const t = this.to, o = this.off; this.to = p; if (!this.host && !p?.remote) this.off = 0; try { return fn(); } finally { this.to = t; this.off = o; } }
  all(fn) { const t = this.to, o = this.off; this.to = null; this.off = 0; try { return fn(); } finally { this.to = t; this.off = o; } }
  begin() { this.marks = []; this.beams = []; this.loops = []; }
  patch(o, k, fn) { const own = Object.hasOwn(o, k), old = o[k], f = old.bind(o); o[k] = (...a) => fn(f, ...a); this.undo.push(() => { if (own) o[k] = old; else delete o[k]; }); }
  close() { for (const f of this.undo.reverse()) f(); this.undo = []; }
  // Work put off until later keeps the owner and the volume it was asked for with.
  later(fn) { const o = this.off, t = this.to; return (...a) => { const o1 = this.off, t1 = this.to; this.off = o; this.to = t; try { return fn(...a); } finally { this.off = o1; this.to = t1; } }; }

  effects() {
    const g = this.g, fx = g.fx;
    FXN.forEach((k, i) => this.patch(fx, k, (f, ...a) => { if (!this.off && (!QUIET.has(k) || this.to)) { const b = a.map(plain); if (k === 'muzzle') b[4] = { color: a[4]?.color, flash: a[4]?.flash }; this.send([OP.FX, i, ...b]); } return this.quiet(() => f(...a)); }));
    const raw = (kind) => (f, ...a) => { if (!this.off) this.raw(kind, kind ? 0 : a[0], a[a.length - 2], a[a.length - 1]); return f(...a); }; this.patch(fx.p, 'emit', raw(0)); this.patch(fx.chunks, 'emit', raw(1));
    this.patch(fx.lights, 'flash', (f, x, y, z, c, ...r) => { if (!this.off) this.send([OP.LIGHT, q2(x), q2(y), q2(z), hex(c), ...r.map(q2)]); return f(x, y, z, c, ...r); });
    this.patch(fx, 'linger', (f, t, rate, fn, data) => f(t, rate, this.later(fn), data));
    this.patch(g.world.decals, 'add', (f, type, x, z, w, h, rot, c, a = 1) => { if (!this.off && (type !== D.PRINT || this.to)) this.send([OP.DECAL, type, q2(x), q2(z), q2(w), q2(h), q2(rot), hex(c), q2(a)]); return f(type, x, z, w, h, rot, c, a); });
    if (!this.host) return; // a player's own aiming aids are for that player alone, so only the simulation's marks are written down
    this.patch(fx.marks, 'add', (f, type, x, y, z, r, c, a = 1, p = 1, rot = 0, asp = 1) => { if (!this.off && !this.to) this.marks.push([type, q2(x), q2(y), q2(z), q2(r), hex(c), q2(a), q2(p), q2(rot), Math.round(asp * 1e4) / 1e4]); return f(type, x, y, z, r, c, a, p, rot, asp); });
    this.patch(fx.beams, 'add', (f, x0, y0, z0, x1, y1, z1, w, c, em = 4, tail = 1) => { if (!this.off && !this.to) this.beams.push([q2(x0), q2(y0), q2(z0), q2(x1), q2(y1), q2(z1), Math.round(w * 1e3) / 1e3, hex(c), q2(em), tail]); return f(x0, y0, z0, x1, y1, z1, w, c, em, tail); });
  }
  // A particle burst is mostly the same recipe every time: the recipe is sent once and by number after that.
  raw(kind, type, n, o) {
    const s = { k: kind, t: type }; for (const k in o) if (!'xyzg'.includes(k) && k !== 'dx' && k !== 'dz') s[k] = typeof o[k] === 'number' ? Math.round(o[k] * 1e3) / 1e3 : o[k]; if (o.dx !== undefined || o.dz !== undefined) s.dir = 1; if (o.g !== undefined) s.grd = 1;
    const key = JSON.stringify(s); let id = this.tpl.get(key); if (id === undefined) { if (this.tpl.size > 3000) return; this.tpl.set(key, (id = this.tpl.size)); this.send([OP.TPL, id, s]); }
    const e = [OP.EMIT, id, Math.round(n * 10) / 10, q2(o.x), q2(o.y), q2(o.z)]; if (s.grd) e.push(q2(o.g)); if (s.dir) e.push(q2(o.dx ?? 0), q2(o.dz ?? 0)); this.send(e);
  }
  sound() {
    const A = this.g.app.audio, rec = (op) => (...a) => { if (!this.off) this.send([op, ...a.map(q2)]); };
    const at = rec(OP.AT), shot = rec(OP.SHOT), own = {
      at: (...a) => { at(...a); A.at(...a); }, shot: (...a) => { shot(...a); A.shot(...a); },
      ui: (k, v) => { if (!this.host || (this.to && !this.to.remote)) return A.ui(k, v); if (this.to) return this.whisper(this.to, [OP.UI, k, q2(v)]); if (!this.off) this.send([OP.UI, k, q2(v)]); A.ui(k, v); },
      loopAt: (k, x, z, v) => { if (this.host && !this.off) this.loops.push([k, q2(x), q2(z), q2(v)]); A.loopAt(k, x, z, v); },
    };
    this.g.audio = facade(A, own); this.undo.push(() => { this.g.audio = A; });
  }
  time() { this.patch(this.g, 'after', (f, t, fn) => f(t, this.later(fn))); }
  // Host only: whatever the simulation writes on the host's screen is written on everyone's, or on the one screen it is about.
  screen() {
    const g = this.g, H = g.hud, own = {}; for (const k of HUDN) own[k] = (...a) => this.write(k, a, H);
    own.prompt = (k, t, p) => { if (p?.remote) p.asked = t; else H.prompt(k, t); }; own.bossIntro = (u) => { this.send([OP.BOSS, g.net.id(u), u.group ? u.group.map((v) => g.net.id(v)) : 0]); H.bossIntro(u); }; own.clearBoss = () => H.clearBoss(); own.weapon = (p) => { if (!p?.remote) H.weapon(p); };
    g.hud = facade(H, own); this.undo.push(() => { g.hud = H; });
    this.patch(g, 'radio', (f, who, text, dur) => { this.send([OP.RADIO, who, text, dur]); this.quiet(() => this.as(g.players[0], () => f(who, text, dur))); });
    this.patch(g, 'shake', (f, k, x, z, a) => { if (this.to?.remote) return this.whisper(this.to, [OP.SHAKE, q2(k)]); if (!this.to && !this.off) this.send([OP.SHAKE, q2(k), ...(x != null ? [q2(x), q2(z)] : [])]); f(k, x, z, a); });
    this.patch(g, 'flashWhite', (f, k) => { this.send([OP.WHITE, q2(k)]); f(k); });
  }
  write(k, a, H) {
    const p = this.to, i = HUDN.indexOf(k); if (!p?.remote) H[k](...a); if (p && !p.remote) return; if (!p && this.off) return; let b = a;
    const id = (u) => (u ? this.g.net.id(u) : 0);
    if (k === 'objective') { const o = a[0]; b = [{ kind: o.kind, text: o.text, sub: o.sub ?? '', hunt: o.hunt, at: o.kind === 'hold' || o.kind === 'reach' ? o.at : undefined, r: o.r }, a[1], a[2]]; } else if (k === 'float') b = [q2(a[0]), q2(a[1]), q2(a[2]), a[3], a[4], q2(a[5] ?? 1), id(a[6])]; else if (k === 'damage') b = [id(a[0]), Math.round(a[1]), !!a[2].crit]; else if (k === 'boss') { if (!a[0].isBoss) return; b = [id(a[0])]; } else if (k === 'scorePop') b = [];
    // lines that are written every frame travel only when they change
    if (['sub', 'progress', 'boss', 'tip'].includes(k)) { const w = p ? p.idx + k : k, s = JSON.stringify(b), now = this.g.time; if (k === 'tip' ? this.said[w]?.s === s && now - this.said[w].t < 0.3 : this.said[w]?.s === s) { this.said[w].t = now; return; } this.said[w] = { s, t: now }; } if (k === 'objective') { delete this.said.sub; delete this.said.progress; }
    const e = [OP.HUD, i, ...b.map(q2)]; if (p) this.whisper(p, e); else this.send(e);
  }
}
// Something that behaves as the original except for the calls it has its own version of.
function facade(o, own) { const f = new Map(); return new Proxy(o, { get(t, k) { if (Object.hasOwn(own, k)) return own[k]; const v = t[k]; if (typeof v !== 'function') return v; let b = f.get(k); if (!b || b.v !== v) f.set(k, (b = { v, b: v.bind(t) })); return b.b; }, set(t, k, v) { t[k] = v; return true; } }); }

// Plays back what another machine's tap wrote down. One set of recipes per sender.
export class Deck {
  constructor(g) { this.g = g; this.tpl = {}; }
  play(e, from) {
    const g = this.g, fx = g.fx, a = e.slice(1);
    switch (e[0]) {
      case OP.FX: { const k = FXN[a[0]]; if (k) fx[k](...a.slice(1).map((v) => (v === null ? undefined : v))); return true; }
      case OP.TPL: (this.tpl[from] ??= [])[a[0]] = a[1]; return true;
      case OP.EMIT: { const s = this.tpl[from]?.[a[0]]; if (!s) return true; const { k, t, dir, grd, ...o } = s; let i = 5; o.x = a[2]; o.y = a[3]; o.z = a[4]; if (grd) o.g = a[i++]; if (dir) { o.dx = a[i++]; o.dz = a[i++]; } const n = Math.min(a[1], 120); if (k) fx.chunks.emit(n, o); else if (t in LIVE) fx.p.emit(t, n, o); return true; }
      case OP.LIGHT: fx.lights.flash(a[0], a[1], a[2], colour(a[3]), ...a.slice(4)); return true;
      case OP.AT: g.audio.at(...a.map(und)); return true;
      case OP.SHOT: g.audio.shot(...a.map(und)); return true;
      case OP.UI: g.audio.ui(a[0], a[1] ?? undefined); return true;
      case OP.DECAL: g.world.decals.add(a[0], a[1], a[2], a[3], a[4], a[5], colour(a[6]), a[7]); return true;
      case OP.SHAKE: g.shake(a[0], a[1] ?? null, a[2]); return true;
      case OP.WHITE: g.flashWhite(a[0]); return true;
      default: return false;
    }
  }
  hud(a, find) { const g = this.g, H = g.hud, k = HUDN[a[0]], b = a.slice(1).map(und); if (!k) return; if (k === 'float') { b[6] = b[6] ? find(b[6]) : undefined; if (b[6] === null) b[6] = undefined; } else if (k === 'damage') { const u = find(b[0]); if (!u) return; return H.damage(u, b[1], { crit: b[2] }); } else if (k === 'boss') { const u = find(b[0]); if (u) H.boss(u); return; } else if (k === 'hitmark') g.hitT = g.time; H[k](...b); }
}
const und = (v) => (v === null ? undefined : v), LIVE = Object.fromEntries(Object.values(T).map((v) => [v, 1]));
