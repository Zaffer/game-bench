// One running operation: owns the world, everyone in it, the camera and the scoreboard.
import * as THREE from 'three/webgpu';
import { World } from './world.js';
import { Combat } from './combat.js';
import { Fx, T, D } from './fx.js';
import { Cast } from './cast.js';
import { Player } from './player.js';
import { Support } from './support.js';
import { Drops } from './drops.js';
import { Director } from './director.js';
import { MissionRunner, dress } from './mission.js';
import { Hints } from './hints.js';
import { Weather } from '../gfx/weather.js';
import { U } from '../gfx/materials.js';
import { PU } from '../gfx/renderer.js';
import { mulberry, fmtNum, clamp, damp, lerp, dist, dist2, rnd, rndS } from '../core/util.js';

export const DIFF = {
  recruit: { name: 'Recruit', hp: 0.8, dmg: 0.6, rest: 1.35, nade: 0.5, lead: 0.2, spread: 1.4, tokens: 3, drop: 1.4, lives: 5, score: 0.7 },
  regular: { name: 'Regular', hp: 1, dmg: 1, rest: 1, nade: 1.1, lead: 0.5, spread: 0.92, tokens: 5, drop: 1, lives: 3, score: 1 },
  veteran: { name: 'Veteran', hp: 1.2, dmg: 1.4, rest: 0.78, nade: 1.6, lead: 0.75, spread: 0.7, tokens: 6, drop: 0.8, lives: 2, score: 1.6 },
};
const V3C = new THREE.Color(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), RAY = new THREE.Raycaster(), N2 = new THREE.Vector2();
let clipT = 0;

export class Game {
  constructor(app, opt) {
    Object.assign(this, { app, gfx: app.gfx, scene: new THREE.Group(), audio: app.audio, input: app.input, settings: app.settings, save: app.save, hud: opt.demo ? null : app.hud, demo: opt.demo });
    this.gfx.scene.add(this.scene); this.mode = opt.mode ?? 'campaign'; this.mission = opt.mission; this.diffId = opt.diff ?? 'regular'; this.diff = { ...DIFF[this.diffId] }; this.tokenBonus = -(opt.mission?.ease ?? 0); this.loadout = opt.loadout ?? { primary: 'carbine', special: null }; this.supports = opt.supports; this.coop = !!opt.coop; this.perks = {}; this.time = 0; this.players = []; this.friends = []; this.enemies = []; this.vehicles = []; this.wrecks = []; this.timers = []; this.handlers = {}; this.tr = 0; this.kx = this.kz = 0; this.hsT = 0; this.hsK = 1; this.budget = 0; this.cam = { x: 0, z: 0, y: 0, d: 29, want: 29 }; this.over = false; this.maxAlive = 34; this.lives = this.diff.lives;
    this.stats = { kills: 0, score: 0, shots: 0, hits: 0, taken: 0, perfect: 0, frags: 0, calls: 0, dc: 0, best: 1, deaths: 0, time: 0, dodges: 0, intel: 0 };
  }
  async load(progress) {
    const m = this.mission, L = m.look; this.gfx.look(L); progress?.(0.1); await tick(); this.fx = new Fx(this, this.scene); this.fx.dustCol = L.dust ?? '#a08a68'; this.combat = new Combat(this); this.support = new Support(this); this.drops = new Drops(this); this.director = new Director(this); progress?.(0.25); await tick();
    this.world = new World(this, m.level); progress?.(0.45); await tick(); m.build(this.world, this); dress(this.world, m, mulberry(1234 + (m.num ?? 9))); this.world.finalize(); progress?.(0.65); await tick(); this.cast = new Cast(this.scene, m.theatre); this.weather = new Weather(this.scene, L.weather, this.settings.quality); if (L.lamps) this.lamps = Array.from({ length: Math.max(2, L.lamps - (this.settings.quality < 2 ? 3 : 0)) }, () => { const l = new THREE.PointLight('#ffc27a', 0, 22, 1.25); this.scene.add(l); return l; }); progress?.(0.8); await tick();
    const [sx, sz] = m.start; this.cam.x = sx; this.cam.z = sz; this.checkpoint = [sx, sz]; if (!this.demo) this.camOverride = this.flyover();
    // warm every pipeline once so the first explosion does not hitch
    for (const k in this.cast.b) { this.cast.b[k].alloc(); this.cast.b[k].end(); this.cast.b[k].mesh.visible = true; } this.fx.begin(); this.fx.beams.add(0, -9, 0, 0, -9, 1, 0.1, '#fff'); this.fx.marks.add(0, 0, -9, 0, 1, '#fff'); this.fx.update(0.016, this.gfx.r); this.world.decals.flush(this.gfx.r); this.updateCam(0.016, true); await this.gfx.r.compileAsync(this.gfx.scene, this.gfx.cam); this.gfx.render(); progress?.(1); await tick();
  }
  // Slow pass over the ground while the briefing sheet is up.
  flyover() { const b = this.mission.level.bounds, zs = [this.mission.start[1], b[1] + 22]; let t = 0; return (dt) => { t += dt; const k = 0.5 - 0.5 * Math.cos(Math.min(t, 1e4) * 0.045); return [lerp(this.mission.start[0], (b[0] + b[2]) / 2, k) + Math.sin(t * 0.09) * 9, lerp(zs[0] - 6, zs[1], k), 40]; }; }
  deploy(loadout, supports) {
    this.loadout = loadout; this.supports = supports; this.camOverride = null; const m = this.mission, [sx, sz] = m.start; this.players.push(new Player(this, 0, sx, sz)); if (this.coop) this.players.push(new Player(this, 1, sx + 1.4, sz)); this.friends.push(...this.players); if (m.num === 1) this.players.forEach((p) => { p.charge = 45; }); this.time = 0; this.hud?.reset(this); new MissionRunner(this, m); this.hints = new Hints(this); this.world.updateFlow(0, 0, true); this.updateCam(0.016, true); this.cinema('drop');
  }
  score(win) { const s = this.stats, t = s.time, par = this.mission.par ?? 480, bonus = []; if (win) { bonus.push(['Under par', t < par ? Math.round((par - t) * 25) : 0]); bonus.push(['No redeployments', s.deaths ? 0 : 5000]); } const bet = win && this.mission.bet?.won(this); if (bet) bonus.push(['Side bet: ' + this.mission.bet.text.toLowerCase(), 8000]); if (win) bonus.push(['Accuracy', Math.round(clamp(s.hits / Math.max(1, s.shots)) * 3000)]); const score = s.score + bonus.reduce((a, b) => a + b[1], 0); const stars = win ? 1 + (s.deaths === 0 ? 1 : 0) + (t < par ? 1 : 0) : 0; return { score, stars, time: t, bonus, req: this.mode === 'endless' ? Math.min(2600, Math.round(score / 330)) + (this.mission.gauntlet && win ? 1200 : 0) : (win ? 700 : 100) + Math.min(2200, Math.round(score / 110)) + stars * 200 + s.intel * 100 + (bet ? 600 : 0) }; }
  // Weather front rolling over the level: k 0 clear, 1 can barely see the end of the street.
  storm(k) { this.stormT = k; }
  // Endless mode slides from dusk into night as the waves climb.
  night(k) { this.nightT = k; }
  flashWhite(k) { PU.white.value = Math.max(PU.white.value, k); }
  ambience(dt) {
    const L = this.mission.look, f = this.gfx.scene.fog; PU.white.value = damp(PU.white.value, 0, 3.2, dt);
    if (this.stormT !== undefined) { this.stormK = damp(this.stormK ?? 0, this.stormT, 0.55, dt); const k = this.stormK; const sno = L.weather === 'snow'; f.near = lerp(L.fog[1], sno ? 32 : 25, k); f.far = lerp(L.fog[2], sno ? 84 : 58, k); this.gfx.sun.intensity = L.sunI * lerp(1, sno ? 0.74 : 0.42, k); U.rim.value = lerp(L.rim ?? 1, sno ? 2.2 : 1.5, k); this.gfx.hemi.intensity = L.fill * lerp(1, 0.86, k); U.windAmt.value = lerp(L.windAmt, 2.4, k); this.audio.loop('wind', 'wind', 0.2 + k * 1.1); if (!this.front && k > 0.12) { this.front = new Weather(this.scene, L.weather === 'snow' ? 'blizzard' : 'sand', this.settings.quality); } this.front?.update(dt, this.cam);
      // the sky goes the colour of what is in it, and sheets of it blow through the frame
      const sand = L.weather !== 'snow'; this.gfx.hemi.color.set(L.sky).lerp(V3C.set(sand ? '#e08a3c' : '#c3d3e4'), k * 0.75); f.color.set(L.fog[0]).lerp(V3C.set(sand ? '#c07a3a' : '#b9c8d6'), k * 0.8); this.gfx.scene.background.copy(f.color); PU.contrast.value = lerp(L.contrast ?? 1.06, sand ? 1.22 : 1.14, k); if (sand) PU.sat.value = lerp(L.sat ?? 1.08, 1.28, k); if (Math.random() < k * 0.32) { const w = L.wind, gust = 0.75 + 0.25 * Math.sin(this.time * 0.7); this.fx.p.emit(T.DUST, 1, { x: this.cam.x - w[0] * 26 + rndS(8), y: this.cam.y + rnd(0.5, 2.5), z: this.cam.z + rndS(20), dx: w[0], dz: w[1], dy: 0.02, cone: 0.05, v0: 26 * gust, v1: 40 * gust, l0: 1.4, l1: 2.2, s0: 2.5, s1: 6.5, color: sand ? '#d98d48' : '#8ea2b6', g: this.cam.y - 3 }); } }
    if (this.nightT !== undefined) { this.nightK = damp(this.nightK ?? 0, this.nightT, 0.3, dt); const k = this.nightK; this.gfx.sun.intensity = L.sunI * lerp(1, 0.2, k); this.gfx.hemi.intensity = L.fill * lerp(1, 0.5, k); this.gfx.sun.color.set(L.sunCol).lerp(V3C.set('#6f8fd0'), k); f.color.set(L.fog[0]).lerp(V3C.set('#141a26'), k); this.gfx.scene.background.copy(f.color); PU.exposure.value = L.exposure * lerp(1, 1.25, k); this.torchK = k; }
    if (this.lightning > 0) { this.lightning -= dt * 2.2; const k = Math.max(0, this.lightning), fl = k > 0.82 || (k > 0.45 && k < 0.62) ? 1 : k * 0.35; this.gfx.sun.intensity = L.sunI + fl * 1.6; this.gfx.hemi.intensity = L.fill + fl * 3.2; }
    const bed = { rain: ['rain', 0.5], snow: ['wind', 0.32], motes: this.mission.id === 'coast' ? ['surf', 0.35] : ['wind', 0.14], ash: ['wind', 0.2] }[L.weather]; if (bed && this.stormT === undefined) this.audio.loop('bed', bed[0], bed[1]);
    if (this.lampPos && this.lamps) { const k = this.lampK = this.lampK ?? 1; const near = this.lampPos.filter((q) => !q.off).sort((a, b) => dist2(a.x, a.z, this.cam.x, this.cam.z) - dist2(b.x, b.z, this.cam.x, this.cam.z)); this.lamps.forEach((l, i) => { const q = near[i], s = q && dist2(q.x, q.z, this.cam.x, this.cam.z) < 900; if (s) { l.position.set(q.x, 6.4, q.z); l.intensity = damp(l.intensity, 62 * k * (k < 0.9 && Math.sin(this.time * 31 + i * 9) > 0.8 ? 0.35 : 1), 9, dt); } else l.intensity = damp(l.intensity, 0, 9, dt); }); }
  }
  // Smoke columns from anything wrecked near the camera, so the war looks older than the player.
  plumes(dt) {
    this.plT = (this.plT ?? 0) - dt; if (this.plT > 0) return; this.plT = 0.1; if (!this.pl) { this.pl = this.world.obs.filter((o) => /reck/.test(o.type)).map((o, i) => ({ x: o.x, z: o.z, k: (i * 0.618) % 1 })).filter((q) => q.k < 0.7); }
    const all = this.pl.concat(this.wrecks.filter((w) => w.char).map((w) => ({ x: w.x, z: w.z, k: 0.2 }))); for (const q of all) { if (Math.abs(q.x - this.cam.x) > 30 || Math.abs(q.z - this.cam.z) > 26) continue; const g = this.world.at(q.x, q.z); if (Math.random() < 0.55) this.fx.p.emit(T.SMOKE, 1, { x: q.x + rndS(0.5), y: g + 1, z: q.z + rndS(0.5), dy: 1, cone: 0.15, v0: 1, v1: 2.4, l0: 1.8, l1: 3.8, s0: 0.35, s1: 2.3 + q.k, color: '#33302e', em: 0.25, g }); if (q.k < 0.4) { this.fx.p.emit(T.FIRE, 1, { x: q.x + rndS(0.6), y: g + 0.6, z: q.z + rndS(0.8), dy: 1, cone: 0.15, v0: 0.6, v1: 1.8, l0: 0.35, l1: 0.8, s0: 0.25, s1: 0.65, color: '#ff7a22', em: 3.2, g }); if (Math.random() < 0.3) this.fx.lights.flash(q.x, g + 1.8, q.z, '#ff7a2a', 40 * rnd(0.6, 1.1), 11, 0.4, 0.2); } }
  }
  pickPerk(k) { this.perks[k] = 1; if (k === 'kev') this.players.forEach((p) => { p.maxPlates++; p.plates = p.maxPlates; }); if (k === 'mag') this.players.forEach((p) => { for (const G of [...p.guns, p.side]) if (G) { G.max = Math.round(G.w.mag * 1.4); G.mag = G.max; } }); this.app.perksDone(); this.runner.nextWave(); }
  perk(k) { return !!this.perks[k]; }
  on(e, fn) { (this.handlers[e] ??= []).push(fn); }
  emit(e, d) { this.handlers[e]?.forEach((f) => f(d)); }
  after(t, fn) { this.timers.push({ t, fn }); }
  radio(who, text, dur) { this.hud?.radio(who, text, dur); this.audio.say('radio'); if (this.hud) this.audio.murmur(who, text); }
  hitstop(t, k = 0.06) { if (this.settings.shake <= 0.01) return; this.hsT = Math.max(this.hsT, t); this.hsK = k; }
  shake(k, x, z, a) { let f = 1; if (x != null) f = clamp(1.25 - dist(x, z, this.cam.x, this.cam.z) / 26); this.tr = Math.min(1, this.tr + k * f * this.settings.shake); if (a !== undefined) { this.kx -= Math.sin(a) * k * 1.7 * this.settings.shake; this.kz -= Math.cos(a) * k * 1.7 * this.settings.shake; } if (k > 0.25 && f > 0.3) this.input.rumble(k * f, k * f, 180); }
  onScreen(x, z, pad = 0) { V.set(x, (this.world?.at(x, z) ?? 0) + 1, z).project(this.gfx.cam); const p = 1 + pad * 0.06; return Math.abs(V.x) < p && Math.abs(V.y) < p; }
  project(x, y, z) { V.set(x, y, z).project(this.gfx.cam); return [(V.x * 0.5 + 0.5) * innerWidth, (-V.y * 0.5 + 0.5) * innerHeight, V.z]; }
  mouseGround(y) { const m = this.input.mouse; N2.set((m.x / innerWidth) * 2 - 1, -(m.y / innerHeight) * 2 + 1); RAY.setFromCamera(N2, this.gfx.cam); const o = RAY.ray.origin, d = RAY.ray.direction, t = (y - o.y) / d.y; return { x: o.x + d.x * t, z: o.z + d.z * t }; }
  pathBudget() { if (this.budget <= 0) return false; this.budget--; return true; }
  alertNear(x, z, r) { const t = this.time; if (t - (this.lastAlert ?? -9) < 0.25) return; this.lastAlert = t; for (const e of this.enemies) if (e.alive && e.state !== 'fight' && dist2(e.x, e.z, x, z) < r * r) e.alert(x, z); else if (e.asleep && dist2(e.x, e.z, x, z) < r * r) e.asleep = false; }
  get aliveEnemies() { let n = 0; for (const e of this.enemies) if (e.alive) n++; return n; }

  onHit(u, dmg, i) {
    if (i.sid ? i.sid !== this.lastSid : false) { this.lastSid = i.sid; this.stats.hits++; } const big = u.isBoss || u.isVehicle; if (i.tick) return; if (i.owner?.isPlayer || i.src !== 'fire') { this.hud?.hitmark(u.hp <= 0); this.audio.ui(u.hp <= 0 ? 'kill' : 'hit', u.hp <= 0 ? 0.62 : 0.34); } if (this.settings.numbers) this.hud?.damage(u, dmg, i); if (big) this.hud?.boss(u); if ((u.isBoss || u.mounted || u.group) && i.team === 0) this.bossPay(u, Math.min(dmg, u.maxHp * 0.2), i.owner?.isPlayer ? i.owner : this.players[0]);
  }
  onKill(u, i) {
    if (u.plate) return;
    if (this.over) return;
    const s = this.stats, p = i.owner?.isPlayer ? i.owner : this.players[0]; if (!p) return; s.kills++; const near = dist(u.x, u.z, p.x, p.z), blast = i.blast || i.src === 'support' || i.src === 'blast'; const dc = blast && near < 7.5 && !p.vehicle; this.feed(p, dc || i.src === 'tackle' || (p.swapped ?? -9) > this.time - 2.5 ? 'style' : 'kill'); s.best = Math.max(s.best, p.mult); const base = (u.R?.score ?? 100) * (dc ? 3 : 1), pts = Math.round(base * (u.isBoss || base >= 3000 ? 1 + p.mult * 0.12 : p.mult) * this.diff.score); s.score += pts;
    p.addCharge((u.R?.charge ?? 4) * (dc ? 2.4 : 1) * (i.src === 'support' ? 0.35 : 1)); this.drops.roll(u); if (dc) { s.dc++; this.audio.ui('crit'); this.hud?.float(u.x, u.y + 2.1, u.z, `DANGER CLOSE ×3  +${pts}`, '#ffd23f', 1.4); } else this.hud?.float(u.x, u.y + 1.9, u.z, `+${pts}`, '#efe7cf', 0.8); this.hud?.scorePop(p);
    if (this.perk('vamp') && near < 5) p.heal(6); if (this.perk('scav') && Math.random() < 0.1 && p.plates < p.maxPlates) { p.plates++; p.plateHp = 30; this.hud?.float(p.x, p.y + 2.4, p.z, '+1 PLATE', '#bfe3f0', 0.9); } if (this.perk('dc') && blast) p.heal(2); if (this.perk('shrap') && blast && !u.isVehicle && !i.shrap && Math.random() < 0.6) this.combat.queueBoom(u.x, u.z, { r: 2.4, dmg: 60, team: 0, src: 'gl', owner: p, delay: 0.12 });
    if (u.scale > 1.1 || i.src === 'tackle') this.hitstop(0.05); this.multi(u, p); this.emit('kill', { u, i, dc }); if (this.players[1]) this.players.forEach((q) => q !== p && q.addCharge((u.R?.charge ?? 4) * 0.5));
  }
  // Several bodies in one breath earn a beat of slow motion and a callout.
  multi(u, p) { if (this.time - (this.mkT ?? -9) > 0.55) this.mk = 0; this.mkT = this.time; this.mk++; if (this.mk === 4) { this.hitstop(0.42, 0.28); this.audio.ui('crit', 0.8); } if (this.mk >= 4) { const n = this.mk; this.after(0.3, () => { if (this.mk !== n) return; if (n >= 6) this.stats.six = (this.stats.six ?? 0) + 1; const b = n * 250; this.stats.score += b; this.hud?.callout(`${['QUAD', 'FIVE', 'SIX', 'SEVEN', 'EIGHT'][n - 4] ?? n} AT ONCE`, `+${fmtNum(b)}`); p.addCharge(6); }); } void u; }
  // Plain kills carry the multiplier to x6. Above that it only climbs on style: danger close, perfect reloads,
  // close calls, tackles, fresh weapon swaps. The higher it is, the faster it wants to fall.
  feed(p, kind) { const cap = kind === 'style' ? 20 : 6; if (p.mult < cap) p.mult++; this.stats.best = Math.max(this.stats.best, p.mult); p.multT = Math.max(1.7, 3.6 - Math.max(0, p.mult - 6) * 0.13); if (kind === 'style' && p.mult > 6) this.hud?.style(p.mult); }
  // Damage to anything with a name pays by the slice and keeps the chain alive.
  bossPay(u, dmg, p) { u.owed = (u.owed ?? 0) + dmg; const slice = u.maxHp * 0.04; p.multT = Math.max(p.multT, 2.4); while (u.owed >= slice) { u.owed -= slice; const pts = Math.round(260 * p.mult * this.diff.score); this.stats.score += pts; p.addCharge(2.2); this.hud?.float(u.x, (u.y ?? 0) + (u.alt ?? 0) + 3, u.z, `+${pts}`, '#efe7cf', 0.7); this.hud?.scorePop(p); } }
  onPlayerHit(p, dmg, i) { this.shake(clamp(dmg * 0.012, 0.08, 0.5), null); this.audio.ui('hurt', clamp(0.25 + dmg * 0.014, 0.25, 0.8)); PU.hurt.value = Math.min(1, PU.hurt.value + dmg * 0.02); PU.chroma.value = Math.min(0.9, PU.chroma.value + dmg * 0.02); if (i) { this.hud?.hitFrom(p, i); this.killer = i.src === 'fire' ? 'fire' : i.owner?.name ?? i.owner?.role ?? i.kind ?? i.src; } p.mult = Math.max(1, p.mult - (dmg > 25 ? 1 : 0)); this.input.rumble(0.5, 0.3, 120); }
  // A roll started just as the round arrives buys a moment to think.
  onDodge(p) { this.stats.dodges++; if (p.rollT > 0.42 || this.time < (this.ccT ?? 0)) return; this.ccT = this.time + 2.5; const calm = this.perk('calm'); if (calm && p.gun.res > 0) { p.gun.mag = p.gun.max; p.cancelReload(); } this.stats.close = (this.stats.close ?? 0) + 1; this.hitstop(calm ? 0.65 : 0.3, 0.25); p.addCharge(6); this.feed(p, 'style'); this.stats.score += 150 * p.mult; this.audio.ui('perfect', 0.5); this.hud?.float(p.x, p.y + 2.3, p.z, 'CLOSE CALL', '#bfe3f0', 1.1); PU.chroma.value = 0.9; }
  onPlayerDead(p) {
    this.stats.deaths++; this.hitstop(0.5, 0.25); this.shake(0.8, null); if (this.players.some((q) => !q.dead)) return; const G = this.mission.gauntlet; if (this.mode === 'endless' && !G) return this.end(false); if (G) { if (this.lives > 2) this.lives = 2; this.stats.time += 20; } this.lives--; if (this.lives < 0) return this.end(false); this.hud?.banner('K I A', G ? `Twenty seconds on the clock. ${this.lives ? 'One more try' : 'Last try'}` : this.lives === 1 ? 'One redeployment left' : `${this.lives} redeployments left`, 2.6);
    this.after(2.8, () => { const [x, z] = this.checkpoint; this.combat.bullets.length = 0; this.combat.nades.length = 0; this.support.shells = this.support.shells.filter((s) => s.team === 0); for (const e of this.enemies) if (e.alive && !e.isBoss && dist2(e.x, e.z, x, z) < 120) { const s = this.world.spot(x, z, 14, 24, (a, b) => !this.world.los(a, b, x, z)); if (s) { e.x = s[0]; e.z = s[1]; e.path = null; } } this.players.forEach((q, i) => { q.spawn(x + i * 1.4, z); q.plates = q.maxPlates; q.inv = 2.6; q.frags = Math.max(2, q.frags); }); this.players.forEach((q) => { if (!this.friends.includes(q)) this.friends.push(q); }); this.fx.dust(x, z, 18, 1.4); });
  }
  onIntel() { this.stats.intel++; this.stats.score += 1500; this.radio('OVERLORD', 'Good find. Somebody will want to read that.'); }
  end(win) { if (this.over) return; this.over = true; this.win = win; if (win) { this.combat.bullets.length = this.combat.nades.length = this.combat.fires.length = 0; this.support.shells.length = 0; this.runner.zones.length = 0; this.director.queue.length = 0; for (const e of this.enemies) if (e.alive && !e.isVehicle) { e.burst = 0; e.tellT = -1; } if (!this.players[0]?.vehicle) this.cinema('win'); } this.audio.ui(win ? 'rankup' : 'fail', 0.9); this.hud?.banner(win ? 'MISSION COMPLETE' : 'MISSION FAILED', win ? this.mission.outro ?? '' : 'Command is pulling the plug.', 3.6); this.after(3.6, () => this.app.results(this, win)); }

  update(raw) {
    raw = Math.min(raw, 0.05); let k = 1; if (this.hsT > 0) { this.hsT -= raw; k = this.hsK; } const dt = raw * k * (this.slow ?? 1); this.dt = dt; this.time += dt; this.budget = 5; U.time.value = this.time; if (!this.over && this.players.length) this.stats.time += dt;
    this.fx.begin(); const cs = this.players.length ? this.input.poll(this.coop) : [];
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); } }
    this.players.forEach((p, i) => { const c = cs[i]; if (this.bot) this.bot(p, c, dt); p.wantUse = c.use; p.usePress = c.usePress; if (this.over && this.win) { c.fire = c.grenade = false; } p.update(dt, c); }); if (cs[0]?.pause || cs[1]?.pause) this.app.pause();
    if (this.coop && this.players.length > 1 && this.players.every((p) => !p.dead)) { const [a, b] = this.players, dx = b.x - a.x, dz = (b.z - a.z) * 1.5, d = Math.hypot(dx, dz); if (d > 25) { const k = Math.min(1, (d - 25) * 0.5) * 0.5; for (const [p, q] of [[a, 1], [b, -1]]) { if (p.vehicle) continue; const nx = p.x + (dx / d) * k * q, nz = p.z + (dz / d) * k * q; if (this.world.walkable(nx, nz)) { p.x = nx; p.z = nz; } } this.hud?.tip('STAY TOGETHER', 0.3); } }
    this.world.update(dt); for (const e of this.enemies.slice()) e.update(dt); for (const f of this.friends.slice()) if (!f.isPlayer) f.update(dt); for (const v of this.vehicles.slice()) if (!v.driver) v.update(dt); for (const w of this.wrecks) if (w.crash !== undefined && !w.crashed) w.crashed = w.crashUpdate(dt);
    this.combat.update(dt); this.support.update(dt); this.drops.update(dt); this.director.update(dt); if (!this.over) this.runner?.update(dt); this.trains?.update(dt); this.tick?.(dt); this.hints?.update(raw); if (this.enemies.length > 160) this.enemies.splice(0, 0);
    // draw lists
    const c = this.cast; c.begin(); for (const p of this.players) p.draw(c); for (const e of this.enemies) if (this.vis(e)) e.draw(c); for (const f of this.friends) if (!f.isPlayer && this.vis(f)) f.draw(c); for (const v of this.vehicles) v.draw(c); for (const w of this.wrecks) w.draw(c); for (const b of this.director.bodies) if (!b.alive && !this.enemies.includes(b) && !this.friends.includes(b)) b.draw(c); this.support.draw(c); this.drops.draw(c); this.runner?.draw?.(c); this.trains?.draw(c); c.end();
    this.updateCam(raw); this.ambience(dt); if (dt > 0) this.plumes(dt); this.weather.update(dt, this.cam); this.fx.update(dt, this.gfx.r); this.world.decals.flush(this.gfx.r); if (this.players.length) this.adaptMusic(dt);
    const lp = this.players.find((p) => !p.dead) ?? this.players[0]; const hp = lp ? (lp.vehicle ? lp.vehicle.hp / lp.vehicle.maxHp : lp.hp / lp.maxHp) : 1; this.audio.frame(this.cam.x, this.cam.z, hp); PU.hurt.value = damp(PU.hurt.value, 0, 4, raw); PU.chroma.value = damp(PU.chroma.value, 0, 5, raw); PU.low.value = damp(PU.low.value, lp && !lp.dead ? clamp(1 - hp / 0.35) * 0.8 : lp ? 0.9 : 0, 4, raw); if (this.players.length) this.hud?.update(raw, this);
  }
  vis(e) { const l = this.look ?? this.cam; return (e.isBoss || Math.abs(e.x - l.x) < 36) && Math.abs(e.z - l.z) < 32; }
  adaptMusic(dt) { let n = 0; for (const e of this.enemies) if (e.alive && e.state === 'fight' && !e.asleep && dist2(e.x, e.z, this.cam.x, this.cam.z) < 900) n += e.isVehicle ? 4 : 1; const boss = this.enemies.some((e) => e.alive && e.isBoss); if (this.bossTune && !boss && !this.cine) { this.bossTune = false; this.audio.music.start(this.mission.music); } if (this.audio.music) this.audio.music.target = boss ? 3 : clamp(n * 0.28 + 0.5, 0.5, 2.6); void dt; }
  // Short camera beats: 'drop' at deploy, 'boss' when something with a name arrives, 'win' at the end.
  cinema(kind, o = {}) { if (this.demo) return; if (kind === 'boss' && this.audio.music) { this.audio.music.start('boss'); this.audio.music.i = 1.4; this.bossTune = true; } this.cine = { kind, t: 0, d: { drop: 1.9, boss: 2.6, win: 99 }[kind], ...o }; document.body.classList.toggle('cine', kind !== 'win'); document.body.classList.toggle('won', kind === 'win'); if (kind !== 'win') this.players.forEach((p) => { p.inv = Math.max(p.inv, 2.4); }); }
  updateCam(dt, snap) {
    const c = this.cam, P = this.players.filter((p) => !p.dead || this.players.every((q) => q.dead)); let tx = 0, tz = 0, want = 27; if (this.camOverride) { [tx, tz, want] = this.camOverride(dt); } else if (P.length) { for (const p of P) { if (p.fpv) { tx += p.fpv.x + p.fpv.vx * 0.25; tz += p.fpv.z + p.fpv.vz * 0.25; continue; } const lk = Math.min(1, dist(p.aimX, p.aimZ, p.x, p.z) / 16) * (p.vehicle ? 6.5 : 5.2); tx += p.x + Math.sin(p.aim) * lk * (p.dead ? 0 : 1) * (this.coop ? 0.4 : 1); tz += p.z + Math.cos(p.aim) * lk * (p.dead ? 0 : 1) * (this.coop ? 0.4 : 1); } tx /= P.length; tz /= P.length; if (P[0].vehicle) want = 35; if (P.length > 1) want = clamp(23 + dist(P[0].x, P[0].z, P[1].x, P[1].z) * 0.95, 27, 48); const bs = this.enemies.find((e) => e.isBoss && e.alive); if (bs) { want = Math.max(want, 38); const dx = bs.x - tx, dz = bs.z - tz, d = Math.hypot(dx, dz) || 1, k = Math.min(5, d * 0.24); tx += (dx / d) * k; tz += (dz / d) * k * (dz < 0 ? 1.15 : 0.8); } }
    want *= this.settings.zoom ?? 1; c.d = snap ? want : damp(c.d, want, 2.2, dt); c.x = snap ? tx : damp(c.x, tx, 5.5, dt); c.z = snap ? tz : damp(c.z, tz, 5.5, dt); const gy = this.world.at(c.x, c.z); c.y = snap ? gy : damp(c.y, gy, 4, dt);
    this.tr = Math.max(0, this.tr - dt * 1.7); this.kx = damp(this.kx, 0, 13, dt); this.kz = damp(this.kz, 0, 13, dt); clipT += dt * 24; const s = this.tr * this.tr, ox = s * 0.85 * wob(clipT, 1), oz = s * 0.85 * wob(clipT, 7), rz = s * 0.045 * wob(clipT, 13); let pit = this.pitch ?? 0.98, cdx = 0, cdz = 0, D0 = c.d; const q = this.cine; if (q) { q.t += dt; const k = clamp(q.t / q.d), e = k * k * (3 - 2 * k); if (q.kind === 'drop') { const p = P[0]; D0 = lerp(8.5, c.d, e); pit = lerp(0.42, pit, e); if (p) { cdx = (p.x - c.x) * (1 - e); cdz = (p.z - c.z) * (1 - e); } } else if (q.kind === 'boss' && q.u) { const w = Math.max(0, Math.sin(Math.min(1, k * 1.25) * Math.PI)) ** 0.7; cdx = (q.u.x - c.x) * 0.92 * w; cdz = (q.u.z - c.z) * 0.92 * w; D0 = lerp(c.d, 21, w); pit = lerp(pit, 0.6, w); this.slow = lerp(1, 0.22, w); } else if (q.kind === 'win') { const p = P[0], z = clamp(q.t / 2.2), y = z * z * (3 - 2 * z); D0 = lerp(c.d, 10, y); pit = lerp(pit, 0.45, y); if (p) { cdx = (p.x - c.x) * y; cdz = (p.z - c.z) * y; } } if (k >= 1 && q.kind !== 'win') { this.cine = null; this.slow = 1; document.body.classList.remove('cine'); } } this.look = { x: c.x + cdx, z: c.z + cdz }; const cam = this.gfx.cam, X = c.x + this.kx + ox + cdx, Z = c.z + this.kz + oz + cdz;
    cam.position.set(X, c.y + Math.sin(pit) * D0 + s * 0.4 * wob(clipT, 19), Z + Math.cos(pit) * D0); cam.up.set(0, 1, 0); cam.lookAt(X, c.y + 0.8, Z); cam.rotateZ(rz); cam.updateMatrixWorld(); this.gfx.follow(c.x + cdx, c.y, c.z - 1.5 + cdz);
    const f0 = P[0]; if (f0) U.focus.value.set(f0.x, f0.y + 0.9, f0.z); else U.focus.value.set(0, -999, 0); if (P[1]) U.focus2.value.set(P[1].x, P[1].y + 0.9, P[1].z); else U.focus2.value.set(c.x, -999, c.z);
    const t = this.gfx.torch, L = this.mission.look; const tk = L.torch ?? (this.torchK ?? 0) * 90; if (tk && f0 && !f0.dead) { t.intensity = tk; t.position.set(f0.x + Math.sin(f0.aim) * 0.4, f0.y + 1.75, f0.z + Math.cos(f0.aim) * 0.4); t.target.position.set(f0.x + Math.sin(f0.aim) * 9, f0.y + 0.4, f0.z + Math.cos(f0.aim) * 9); t.target.updateMatrixWorld(); } else t.intensity = 0;
  }
  dispose() { this.audio.quiet(); this.world?.dispose(); this.cast?.dispose(); this.weather?.dispose(); this.gfx.scene.remove(this.scene); this.scene.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); PU.hurt.value = PU.low.value = PU.chroma.value = 0; }
}
const wob = (t, s) => Math.sin(t * 1.1 + s * 3.1) * 0.5 + Math.sin(t * 2.3 + s * 7.7) * 0.35 + Math.sin(t * 3.7 + s) * 0.15;
const tick = () => new Promise((r) => setTimeout(r));
export { T, D };
