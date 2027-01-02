// A guest's end. Its own soldier is simulated here, in full and at once. Everything else is the host's fight, shown about a tenth of
// a second late so that it can be shown smoothly, and the two meet in three places: rounds fired here are judged over there, rounds
// fired over there are judged here if they are coming at this soldier, and the ground is the same ground.
import { Combat } from '../game/combat.js';
import { Soldier, ROLES } from '../game/enemies.js';
import { PlayerTank } from '../game/armor.js';
import { SoldierAnim } from '../gfx/soldier.js';
import { D } from '../game/fx.js';
import { Tap, Deck, OP, colour } from './tap.js';
import { pack, Tracks } from './pack.js';
import { STEP, MAN, HULL, CREW, DRAWN, manRead, hullRead, drawRow, crewRow, crewRead, Round, Nade, Blast, Shell } from './state.js';
import { clamp, damp, dist2, rndS } from '../core/util.js';

const c2 = (v) => Math.round((v ?? 0) * 100) / 100, tame = (s) => String(s ?? '').replace(/[<>&]/g, ''), THROWN = ['jets', 'pods', 'zones', 'smokes', 'flyers'], COUNT = ['shots', 'perfect', 'frags', 'dodges', 'close', 'rolls', 'taken', 'score'], out = { x: 0, z: 0, slow: 0 }, R = [];

export class GuestNet {
  constructor(link, g) {
    Object.assign(this, { link, g, queue: [], units: new Map(), stuff: new Map(), ev: [], sent: 0, got: 0, tally: {}, wait: 0, rt: 0, late: 0.1, jit: 0.02, men: new Tracks(STEP), hulls: new Tracks(STEP), drawn: new Tracks(STEP), crew: new Tracks(STEP), loot: new Tracks(STEP), still: new Map(), frame: null, next: null, marks: [], me: g.players[0], deck: new Deck(g), keys: Object.keys(g.cast.b), deep: 0 });
    g.net = this; this.tap = g.tap = new Tap(g, { host: false, send: (e) => this.ev.push(e), whisper() {} }); this.ground(); this.rules();
    const side = g.mission.side ? { ...g.mission.side, done: false } : null; g.runner = { obj: null, side, zones: [], m: g.mission, marker: () => this.marker(), update() {} };
  }
  watched() { return false; } past(u) { return u; } begin() {} tick() {} id() { return 0; }
  find(id) { return id < 0 ? this.g.players.find((p) => p.idx === -1 - id) : this.units.get(id); }
  // Run as this soldier: it is heard and seen by the others, and what it adds to the tally is the host's to count.
  own(fn) { const S = this.g.stats, b = COUNT.map((k) => S[k] ?? 0), best = S.best; try { return this.tap.as(this.me, fn); } finally { COUNT.forEach((k, i) => { const d = (S[k] ?? 0) - b[i]; if (d) this.tally[k] = (this.tally[k] ?? 0) + d; }); if (S.best > best) this.tally.best = S.best; } }

  ground() {
    const g = this.g, w = g.world, t = this.tap; this.byId = new Map(w.obs.map((o) => [o.nid, o])); w.updateFlow = () => {}; w.hit = () => {};
    t.patch(w, '_insert', (f, o) => { if (this.guess) this.guess.push(o); f(o); this.byId.set(o.nid, o); }); t.patch(w, '_add', (f, ...a) => (this.deep ? f(...a) : {})); // rubble comes from the host, each piece where the host put it
    // Driving through a hedge cannot wait for the post: it breaks here first, and is numbered when the host agrees.
    t.patch(w, 'destroy', (f, o, dx = 0, dz = 0, ex = false) => { if (!o.alive) return; if (this.deep) return f(o, dx, dz, ex); if (t.to !== this.me || !this.me.vehicle || o.house) return; this.ev.push([OP.CRUSH, o.nid, c2(dx), c2(dz)]); this.guess = []; this.deep++; try { t.quiet(() => f(o, dx, dz, ex)); } finally { this.deep--; o.kids = this.guess; this.guess = null; } });
    g.on('destroyed', (o) => { if (o.type === 'lamp') { const l = g.lampPos?.find((q) => q.px === o.x && q.pz === o.z); if (l) l.off = 1; } });
  }
  rules() {
    const g = this.g, t = this.tap, C = g.combat, me = this.me, mine = () => t.to === me && !t.off;
    t.patch(C, 'bullet', (f, o) => { if (mine()) this.ev.push([OP.BULLET, 0, ...Round.out(o)]); return f(o); }); t.patch(C, 'grenade', (f, o) => { if (mine()) this.ev.push([OP.NADE, 0, ...Nade.out(o)]); return f(o); });
    t.patch(C, 'rail', (f, x, z, a, o) => { if (mine()) this.ev.push([OP.RAIL, c2(x), c2(z), Math.round(a * 1e4) / 1e4, o.range, c2(o.dmg), o.sid ?? 0]); return t.quiet(() => f(x, z, a, o)); });
    // Nothing goes off here until the host says it has.
    t.patch(C, 'explode', (f, x, z, o) => { if (mine()) this.ev.push([OP.BOOM, c2(x), c2(z), 0, ...Blast.out(o)]); }); C.queueBoom = () => {}; C.treeCrush = () => {}; t.undo.push(() => { delete C.queueBoom; delete C.treeCrush; });
    g.support.call = (id, x, z, a) => { this.ev.push([OP.CALL, id, c2(x), c2(z), c2(a)]); }; g.support.fly = () => {}; g.drops.add = () => ({}); g.drops.gun = () => {}; g.end = () => {};
    g.alertNear = (x, z, r) => { if (g.time - (this.alerted ?? -9) < 0.25) return; this.alerted = g.time; this.ev.push([OP.ALERT, c2(x), c2(z), r]); };
    g.onPlayerDead = () => { g.hud?.clearPops(); g.shake(0.8, null); const F = me.anim.fell ?? [0, 0, 0]; this.ev.push([OP.DEAD, c2(F[0]), c2(F[2]), typeof g.killer === 'string' ? g.killer : 0]); };
    for (const k of ['takeHit', 'hurt']) t.patch(me, k, (f, ...a) => this.own(() => f(...a)));
  }

  // -- the post ------------------------------------------------------------
  // Host time is guessed from when packets land; the picture runs behind it by enough to cover how unevenly they do.
  hear(P) { const now = performance.now() / 1000, a = P[0] - now; if (this.ahead === undefined || Math.abs(a - this.ahead) > 0.6) { this.ahead = a; if (!this.rt || Math.abs(P[0] - this.rt) > 1.5) this.rt = Math.max(0, P[0] - 0.1); } else { const d = a - this.ahead; this.ahead += d * 0.04; this.jit += (Math.abs(d) - this.jit) * 0.05; } const [t, , men, hulls, drawn, crew, loot] = P; this.men.put(t, men); this.hulls.put(t, hulls); this.drawn.put(t, drawn); this.crew.put(t, crew); this.loot.put(t, loot); this.queue.push(P); this.last = now; }
  whispered([n, mail]) { this.got = n; for (const e of mail) this.order(e); }
  clock(dt) { const now = performance.now() / 1000; this.late = damp(this.late, clamp(STEP + 0.02 + this.jit * 2.5, 0.065, 0.28), 1, dt); const want = now + (this.ahead ?? 0) - this.late, err = want - this.rt; this.rt = Math.abs(err) > 0.5 ? Math.max(this.rt, want) : this.rt + dt * (1 + clamp(err * 2, -0.25, 0.25)); }

  update(raw) {
    const g = this.g, me = this.me; raw = Math.min(raw, 0.1); const dt = Math.min(raw, 0.05); this.clock(raw); g.dt = dt; g.time = this.rt; g.hsT = 0; g.fx.begin(); const c = g.input.poll(false)[0]; if (g.app.state !== 'play') g.input.idle(c);
    for (let i = g.timers.length - 1; i >= 0; i--) { const q = g.timers[i]; q.t -= dt; if (q.t <= 0) { g.timers.splice(i, 1); q.fn(); } }
    while (this.queue.length && this.queue[0][0] <= this.rt) this.apply(this.queue.shift()); this.next = this.queue[0] ?? null;
    for (const p of g.players) if (p.remote) { if (this.crew.at(p.idx, this.rt, CREW, R)) { p.ack = 1e9; const s = crewRead(R); p.take(s, true); const v = s.veh ? this.units.get(s.veh) : null; p.vehicle = v?.alive ? v : null; } p.update(dt); }
    if (g.bot) g.bot(me, c, dt); if (g.over && g.win) c.fire = c.grenade = false; if (c.usePress) this.ev.push([OP.USE]); me.wantUse = c.use; me.usePress = false; const fires = g.combat.fires.length; this.own(() => me.update(dt, c)); for (const f of g.combat.fires.slice(fires)) this.ev.push([OP.FIRE, c2(f.x), c2(f.z), f.r, f.t]); if (!me.dead) this.shoved(me); if (c.pause) g.app.pause();
    if (me.multT > 0 && me.dead) me.mult = 1; g.world.update(dt); g.roofs(dt); for (const u of this.units.values()) this.move(u, dt); this.pick(dt);
    g.combat.update(dt); g.support.update(dt); g.drops.show(dt); this.immediate(); if (this.asked) g.hud?.prompt('E', this.asked); if (this.boss?.alive) g.hud?.boss(this.boss); if (g.runner.side) g.hud?.side(g.runner.side);
    const k = g.cast; k.begin(); for (const p of g.players) p.draw(k); for (const u of this.units.values()) if (u.man && g.vis(u)) u.draw(k); this.paint(k, dt); if (me.vehicle) me.vehicle.draw(k); g.support.draw(k); g.drops.draw(k); k.end();
    for (const T of [this.men, this.hulls, this.drawn, this.crew, this.loot]) T.drop(this.rt); this.report(raw); g.present(raw, dt);
  }
  report(raw) {
    this.wait += raw; if (this.wait < 1 / 30 - 0.004) return; this.wait = Math.min(this.wait - 1 / 30, 1 / 30); const g = this.g, me = this.me, v = me.vehicle; const P = pack([Math.round(this.rt * 1e3) / 1e3, crewRow(me), this.ev, this.tally, this.got, [c2(g.cam.x), c2(g.cam.z)], v ? [c2(v.x), c2(v.z), Math.round(v.face * 1e3) / 1e3, Math.round(v.tface * 1e3) / 1e3, c2(v.speed), v.nid] : 0]); this.ev = []; this.tally = {}; this.link.report(P);
  }

  // -- things the host said happened ---------------------------------------
  apply(P) { this.frame = P; for (const e of P[1]) this.event(e); this.news(P[10]); }
  event(e, from = 0) {
    const g = this.g, w = g.world, C = g.combat, a = e.slice(1); if (e[0] === OP.FROM) { if (a[0] !== this.me.idx) this.event(a[1], a[0]); return; } if (this.deck.play(e, from)) return;
    switch (e[0]) {
      case OP.HUD: if (!g.over || a[0] === 3) this.said(a); return;
      case OP.RADIO: g.radio(tame(a[0]), String(a[1]), a[2] ?? undefined); return;
      case OP.BULLET: { const o = Round.in(a.slice(1)), u = this.find(a[0]); C.bullet({ ...o, owner: u ?? null }); if (u?.anim && o.kind !== 'f') u.anim.recoil = Math.min(u.isPlayer ? 1.6 : 1.2, u.anim.recoil + 0.6); return; }
      case OP.NADE: C.grenade({ ...Nade.in(a.slice(1)), owner: this.find(a[0]) ?? null }); return;
      case OP.SHELL: g.support.incoming(a[0], a[1], Shell.in(a.slice(2))); return;
      case OP.BOOM: { const o = { ...Blast.in(a.slice(3)), owner: this.find(a[2]) ?? undefined }; for (let L = C.nades, i = L.length - 1; i >= 0; i--) if (dist2(L[i].x, L[i].z, a[0], a[1]) < 2.2 && (L[i].t < 0.5 || L[i].impact)) L.splice(i, 1); Combat.prototype.explode.call(C, a[0], a[1], o); return; }
      case OP.BREAK: { const o = this.byId.get(a[0]); w.nid = a[1]; if (!o) return; if (!o.alive) { for (const k of o.kids ?? []) { k.nid = ++w.nid; this.byId.set(k.nid, k); } return; } this.deep++; try { w.destroy(o, a[2], a[3], a[4]); } finally { this.deep--; } return; }
      case OP.SOLID: w.nid = a[0]; w.solid(a[1], a[2], a[3], a[4], a[5], a[6], { mat: a[7] || undefined }); return;
      case OP.ADD: w.nid = a[0]; this.deep++; try { w._add(a[1], { x: a[2], z: a[3], rot: a[4], s: a[5] }); } finally { this.deep--; } return;
      case OP.REM: { const o = this.byId.get(a[0]); if (o?.alive) { w._remove(o); if (o.idx >= 0) w.batches[o.type]?.remove(o.idx); } return; }
      case OP.SPAWN: this.spawn(a[0], a[1]); return;
      case OP.GONE: this.gone(a[0]); return;
      case OP.RAG: { const u = this.units.get(a[0]); if (u?.anim) { if (!u.anim.rag) Soldier.prototype.pose.call(u, 0); u.anim.startRag(a[1], a[2], a[3], a[4], a[5]); } return; }
      case OP.RISE: { const u = this.units.get(a[0]); if (u?.anim?.rag) u.anim.riseFrom(a[1]); return; }
      case OP.GUN: { const u = this.units.get(a[1]); if (u?.anim) Object.getPrototypeOf(g.drops).gun.call(g.drops, a[0], u.anim.weapon.clone(), a[2], a[3]); return; }
      case OP.CALLED: g.support[THROWN[a[0]]].push(a[1]); return;
      case OP.ITEM: { const it = { nid: a[0], type: a[1], x: a[2], z: a[3], y: w.at(a[2], a[3]), t: rndS(6) + 6, life: 45, pop: 0, keep: a[4], id: a[5] || undefined }; this.stuff.set(a[0], it); g.drops.items.push(it); return; }
      case OP.BOSS: { const u = this.find(a[0]); if (!u) return; if (a[1]) { u.group = a[1].map((i) => this.find(i)).filter(Boolean); for (const q of u.group) q.group = u.group; } this.boss = u; g.hud?.bossIntro(u); return; }
      case OP.LIGHTNING: g.lightning = 1; return;
      case OP.END: this.finish(a[0]); return;
      default: this.order(e);
    }
  }
  said(a) { const g = this.g; if (a[0] === 0) { a[1].text = tame(a[1].text); g.runner.obj = a[1]; if (a[1].kind !== 'boss') this.boss = null; } this.deck.hud(a, (id) => this.find(id) ?? null); }
  // What the host hands to this soldier alone. It is not held back: it is about the present, not the picture.
  order(e) {
    const g = this.g, p = this.me, a = e.slice(1), top = (k, m) => { p[k] = clamp(p[k] + a[1], k === 'hp' ? 1 : 0, m); };
    this.tap.quiet(() => { switch (e[0]) {
      case OP.ADDS: if (a[0] === 'hp') { if (p.hp > 0) top('hp', p.maxHp); } else if (a[0] === 'plates') { top('plates', p.maxPlates); p.plateHp = 30; } else if (a[0] === 'frags') top('frags', Math.max(p.maxFrags, p.frags)); else if (a[0] === 'maxPlates') top('maxPlates', 9); else if (a[0] === 'charge') top('charge', 100); else if (a[0] === 'res' && p.guns[1]) p.guns[1].res = Math.max(0, p.guns[1].res + a[1]); return;
      case OP.CHARGE: p.addCharge(a[0]); return;
      case OP.GIVE: p.give(a[0]); return;
      case OP.PLACE: if (p.vehicle) { p.vehicle.driver = null; p.vehicle.shut = this.rt + 0.7; p.vehicle = null; } p.x = a[0]; p.z = a[1]; p.inv = 1.2; return;
      case OP.STAND: p.vehicle = null; p.spawn(a[0], a[1]); p.inv = 2.6; for (const L of [g.combat.bullets, g.combat.nades]) L.length = 0; g.support.shells = g.support.shells.filter((s) => s.team === 0); return;
      case OP.HURT: p.takeHit(a[0], { src: 'crush', owner: this.find(a[1]) ?? undefined, x: a[2], z: a[3], dx: a[4], dz: a[5], knock: a[6], team: 1 }); return;
      case OP.FEED: if (a[0] === 'keep') p.multT = Math.max(p.multT, 2.4); else this.own(() => g.feed(p, a[0])); return;
      case OP.OUCH: g.onPlayerHit(p, a[0], { owner: this.find(a[1]) ?? undefined, dx: a[2], dz: a[3], src: a[4] }); return;
      case OP.PROMPT: this.asked = a[0]; return;
      case OP.FALL: if (p.down) p.downT = 0; return;
      case OP.HUD: this.said(a); return;
      default: this.deck.play(e, 0);
    } });
  }
  news(n) {
    const g = this.g; if (!n) return; for (const k in n) { const v = n[k]; if (k === 'lives') g.lives = v; else if (k === 'wave') { g.wave = v ?? undefined; this.me.usedGhost = false; } else if (k === 'storm') { if (v !== null) g.stormT = v; } else if (k === 'night') { if (v !== null) g.nightT = v; } else if (k === 'lampK') { if (v !== null) g.lampK = v; } else if (k === 'intelT') g.intelT = v; else if (k === 'side') { if (g.runner.side) g.runner.side.done = v; } else if (k === 'killer') g.killer = v ? tame(v) : g.killer; else if (k === 'mines') { const old = g.support.mines; g.support.mines = v.map(([x, z, a]) => old.find((m) => m.x === x && m.z === z) ?? { x, z, a, t: 0 }); } else if (k === 'at') this.at = v.find((q) => q?.[0] === this.me.idx); else if (k === 'stats') { Object.assign(g.stats, v); } }
  }
  marker() { const q = this.at; if (!q || q.length < 3) return null; const u = q[5] ? this.units.get(q[5]) : null; return u?.alive ? u : { x: q[1], z: q[2], y: q[3], alt: q[4] }; }
  finish(win) {
    const g = this.g; if (g.over) return; g.over = true; g.win = win; g.hud?.clearBoss?.(); this.asked = null; if (win) { for (const k in g.cast.b) g.cast.b[k].noGhost = true; g.combat.clear(); g.support.shells.length = 0; if (!this.me.vehicle) g.cinema('win'); } g.after(3.6, () => g.app.results(g, win));
  }

  // -- the copies ------------------------------------------------------------
  spawn(id, s) {
    const g = this.g; if (this.units.has(id)) this.gone(id); let u;
    if (s.m) { const K = ROLES[s.r]; if (!K) return; u = Object.create(Soldier.prototype); Object.assign(u, { man: 1, R: K, r: K.r ?? 0.42, h: 1.8, scale: K.scale ?? 1, anim: new SoldierAnim(s.a), seed: s.sd, stepD: 0, throwT: -1, reload: -1, tellT: -1, stag: 0, burnT: 0, dropIn: 0, canTackle: !K.noTackle, deadT: 0 }); } else {
      u = Object.create(s.pt ? PlayerTank.prototype : Hull.prototype); Object.assign(u, { kind: s.k, r: s.rr, h: s.hh, scale: s.sc, isBoss: !!s.b, isVehicle: !!s.v, mounted: s.mo, plate: s.p, air: !!s.a, rail: s.rl, isConvoy: !!s.cv, introZ: s.iz, introY: s.iy, introD: s.di, R: {}, canTackle: false, pitch: 0, roll: 0, wheel: 0, recoil: 0, smokeT: 0, trackD: 0, speed: 0, tface: 0, alt: 0, fireT: 0, coaxT: 0, isPlayerTank: !!s.pt, driver: null, house: !!s.hs }); if (s.ms) u.mounts = s.ms.map((i) => this.units.get(i)).filter(Boolean); }
    Object.assign(u, { g, nid: id, team: s.t, role: s.r, name: s.n, title: s.tt, x: s.x, z: s.z, y: s.y ?? g.world.at(s.x, s.z), up: 0, vx: 0, vz: 0, face: 0, hp: s.h, maxHp: s.h, alive: true, flash: 0, state: 'fight' }); u.takeHit = (d, i) => this.struck(u, d, i); this.units.set(id, u); (s.pt ? g.vehicles : s.t ? g.enemies : g.friends).push(u);
  }
  gone(id) { const g = this.g, u = this.units.get(id); if (!u) return; u.alive = false; this.units.delete(id); for (const L of [g.enemies, g.friends, g.vehicles, g.wrecks]) { const i = L.indexOf(u); if (i >= 0) L.splice(i, 1); } if (this.me.vehicle === u) { this.me.vehicle = null; u.driver = null; } }
  // A blow landed here is a guess, shown as a flash; the host decides. Shoulders and tracks are the exception: contact is judged by whoever makes it.
  struck(u, d, i) { if (i.owner !== this.me && this.tap.to !== this.me) return; if (this.tap.to === this.me && (i.src === 'tackle' || i.src === 'crush')) this.ev.push([OP.HIT, u.nid, c2(d), i.src, c2(i.x), c2(i.z), c2(i.dx), c2(i.dz), c2(i.knock), c2(i.stagger)]); u.flash = Math.max(u.flash, 0.6); if (u.anim) u.anim.flinch = Math.min(1, u.anim.flinch + 0.2); }
  move(u, dt) {
    const g = this.g, w = g.world; u.flash = Math.max(0, u.flash - dt * 7);
    if (u.man) {
      const wasHide = u.throwing, wasLoad = u.loading, a = u.anim; if (!this.men.at(u.nid, this.rt, MAN, R)) return; manRead(u, R); if (u.lit !== u.was) { if (u.lit > (u.was ?? 0)) { u.flash = Math.max(u.flash, u.lit); a.flinch = Math.min(1, a.flinch + 0.3); } u.was = u.lit; } u.y = w.at(u.x, u.z) + u.up;
      if (!u.alive) { u.deadT += dt; if (a.rag) a.stepRag(dt, (x, z) => { const h = w.push(x, z, 0.2, out); return h && !h.low ? [out.x - x, out.z - z] : null; }); return; }
      if (u.floored && a.rag) { a.stepRag(dt); a.gripInHand(); return; } if (a.rag) a.riseFrom(0.45); if (u.throwing && !wasHide) u.throwT = 0; if (u.loading && !wasLoad) u.reload = 0;
      const s = Math.hypot(u.vx, u.vz); u.stepD += s * dt; if (u.stepD > 1.5) { u.stepD = 0; if (s > 2 && g.onScreen(u.x, u.z)) { g.fx.step(u.x, u.z, s * 0.6); w.decals.add(D.PRINT, u.x + rndS(0.12), u.z + rndS(0.12), 0.09, 0.17, Math.atan2(u.vx, u.vz), w.def.printCol ?? '#1d1610', w.def.printA ?? 0.3); } } u.pose(dt); return;
    }
    if (!this.hulls.at(u.nid, this.rt, HULL, R)) return; const f = R[7], seat = R[11] - 1, me = this.me;
    if (u.isPlayerTank) {
      if (f & 256 && !(u.trackT > 0)) u.trackT = 4.5; else if (!(f & 256)) u.trackT = 0; if (f & 512 && !(u.jamT > 0)) u.jamT = 2.6; else if (!(f & 512)) u.jamT = 0; u.mined = !!(f & 128);
      if (seat === me.idx && !me.vehicle && !me.dead && !(u.shut > this.rt)) { hullRead(u, R); u.y = w.at(u.x, u.z); u.driver = me; me.vehicle = u; me.rolling = false; me.rollT = -1; me.cancelReload(); g.audio.at('door', u.x, u.z); } else if (seat !== me.idx && me.vehicle === u && !(u.boarded > this.rt)) { me.vehicle = null; u.driver = null; }
      if (me.vehicle === u) { u.hp = R[6]; u.alive = !!(f & 1); return; } u.driver = seat >= 0 && seat !== me.idx ? g.players.find((p) => p.idx === seat) ?? null : null;
    }
    hullRead(u, R); u.y = w.at(u.x, u.z) + u.up; if (!u.alive && !u.sunk) { u.sunk = 1; for (const L of [g.enemies, g.friends, g.vehicles]) { const i = L.indexOf(u); if (i >= 0) L.splice(i, 1); } } if (u.wreck && !g.wrecks.includes(u)) { u.char = 1; g.wrecks.push(u); }
  }
  pick() { for (const [id, it] of this.stuff) { if (!this.loot.at(id, this.rt, 'lls', R) || this.loot.m.get(id).gone <= this.rt) { this.stuff.delete(id); const L = this.g.drops.items, i = L.indexOf(it); if (i >= 0) L.splice(i, 1); continue; } it.x = R[0] / 100; it.z = R[1] / 100; it.life = R[2] ? 4 : 45; } }
  paint(cast, dt) { const look = this.g.look ?? this.g.cam, mine = this.me.vehicle?.nid; for (const [id, q] of this.drawn.m) { if (mine && id >> 4 === mine) continue; const r0 = q.s[q.s.length - 1].r; if (!this.drawn.at(id, this.rt, DRAWN(r0[0]), R)) continue; if (Math.abs(R[2] / 100 - look.x) > 46 || Math.abs(R[4] / 100 - look.z) > 42) continue; let v = this.still.get(id); if (!v) this.still.set(id, (v = {})); drawRow(cast, this.keys, v, R, dt); } }
  // The host's warnings on the ground, its beams and its engines, as of the packet being shown. Marks slide to where the next one has them.
  immediate() {
    const g = this.g, P = this.frame, N = this.next; if (!P) return; const u = N ? clamp((this.rt - P[0]) / (N[0] - P[0])) : 0, same = (a, b, c) => b && a[c] === b[c] && dist2(a[c === 7 ? 0 : 1], a[c === 7 ? 2 : 3], b[c === 7 ? 0 : 1], b[c === 7 ? 2 : 3]) < 9, mix = (a, b, L) => { const o = a.slice(); for (const i of L) o[i] = a[i] + (b[i] - a[i]) * u; return o; };
    P[7].forEach((m, i) => { const b = N?.[7].length === P[7].length ? N[7][i] : null, a = same(m, b, 5) && m[0] === b[0] ? mix(m, b, [1, 2, 3, 4, 6, 7]) : m; g.fx.marks.add(a[0], a[1], a[2], a[3], a[4], colour(a[5]), a[6], a[7], a[8], a[9]); });
    P[8].forEach((m, i) => { const b = N?.[8].length === P[8].length ? N[8][i] : null, a = same(m, b, 7) ? mix(m, b, [0, 1, 2, 3, 4, 5]) : m; g.fx.beams.add(a[0], a[1], a[2], a[3], a[4], a[5], a[6], colour(a[7]), a[8], a[9]); }); for (const l of P[9]) g.audio.loopAt(...l);
  }
  // Things that move push this soldier out of the way, here, where it can be felt at once.
  shoved(p) {
    if (p.vehicle) return; const w = this.g.world, to = (x, z) => { w.push(x, z, p.r, out); p.x = out.x; p.z = out.z; };
    for (const u of this.units.values()) { if (u.man || !u.alive || u.air || u.mounted || u.role === 'mare' || u.role === 'ministry' || u.role === 'turret' || !(u.isVehicle)) continue; const dx = p.x - u.x, dz = p.z - u.z; if (Math.abs(dx) > 11 || Math.abs(dz) > 11) continue;
      if (u.role === 'behemoth') { const c = Math.cos(u.face), s = Math.sin(u.face), lx = dx * c - dz * s, lz = dx * s + dz * c, ex = 3 + p.r - Math.abs(lx), ez = 7 + p.r - Math.abs(lz); if (ex > 0 && ez > 0) { let ax = 0, az = 0; if (ex < ez) ax = Math.sign(lx || 1) * ex; else az = Math.sign(lz || 1) * ez; to(p.x + ax * c + az * s, p.z - ax * s + az * c); } continue; }
      if (u.rail) { if (Math.abs(dx) < 5.6 + p.r && Math.abs(dz) < 1.62 + p.r && !u.plate) to(p.x, u.z + Math.sign(dz || 1) * (1.64 + p.r)); continue; } if (u.plate) continue;
      const r = u.isConvoy ? 2.1 : u.r * 0.8 + p.r, d = Math.hypot(dx, dz) || 0.01; if (d < r && (u.team || u.isConvoy)) to(u.x + (dx / d) * r, u.z + (dz / d) * r); }
  }
  left(seat) { const g = this.g, p = g.players.find((q) => q.idx === seat); if (!p || !p.remote) return; g.players = g.players.filter((q) => q !== p); g.friends = g.friends.filter((q) => q !== p); }
  close() { this.tap.close(); }
}
class Hull { alert() {} update() {} draw() {} }
