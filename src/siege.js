// Base defense: build defenses around the Great Lantern; the Gloam besieges Hearthmere in waves.
import { G } from './state.js';
import { Entity, addEntity, query, nearest } from './entity.js';
import { Mob } from './mobs.js';
import { hit, areaHit, shoot, tickStatus, isFoe } from './combat.js';
import { camera, rect, ellipse, line, isoBox, poly, shade, makeCanvas, outline, diamond, ellipseOutline } from './gfx.js';
import { burst, ring, wordText, particle, flashCircle, telegraph, embers } from './fx.js';
import { sfx, playMusic } from './audio.js';
import { ui, $, el } from './ui.js';
import { input, kp, kd } from './input.js';
import { has, pay } from './shops.js';
import { story } from './story.js';
import { game, xpToNext } from './game.js';
import { makeItem } from './items.js';
import { dropPickup } from './objects.js';
import { R, TAU, dist, clamp, screenDirToWorld } from './util.js';
import { setTimeoutG } from './skills.js';

export const STRUCTS = {
  wall: { n: 'Barricade', cost: { wood: 2 }, hp: 260, solid: 1, d: 'Blocks the path. The Gloam must break it or go around.' },
  spikes: { n: 'Spike Trap', cost: { wood: 2, ore: 1 }, hp: 999, d: 'Wounds and slows anything that walks over it.' },
  tower: { n: 'Arrow Tower', cost: { wood: 4, stone: 3 }, hp: 300, solid: 1, d: 'Shoots arrows at Gloam within 7 tiles.' },
  brazier: { n: 'Lantern Brazier', cost: { stone: 2, ember: 1 }, hp: 200, solid: 1, d: 'Burns nearby Gloam and strips their shroud.' },
  totem: { n: 'Frost Totem', cost: { stone: 3, ore: 1 }, hp: 220, solid: 1, d: 'Chills and slows all Gloam within 3 tiles.' },
};
const KEYS = Object.keys(STRUCTS);
const S = () => G.save;

class Struct extends Entity {
  constructor(d) {
    super('struct', d.x + 0.5, d.y + 0.5);
    this.d = d; this.sk = d.t; this.team = 0; this.hittable = STRUCTS[d.t].solid ? true : false; this.r = 0.42;
    this.maxHp = STRUCTS[d.t].hp * (1 + (S().build.watch || 0) * 0.25); this.hp = d.hp ?? this.maxHp; this.cd = 0; this.immovable = true; this.shadow = false; this.noBar = false;
    this.priority = 1.2;
    if (d.t === 'brazier') { this.light = 56; this.lightCol = '#ffb050'; }
    if (d.t === 'totem') { this.light = 30; this.lightCol = '#8ad8ff'; }
    if (STRUCTS[d.t].solid) G.level.setDyn(d.x, d.y, true);
  }
  update(dt) {
    if (this.dead) { this.remove = true; G.level.setDyn(this.d.x, this.d.y, false); const i = S().defenses.indexOf(this.d); if (i >= 0) S().defenses.splice(i, 1); burst(this.x, this.y, 6, 12, ['#8a5e36', '#5e4027'], 4, 0.5); siege.reflow(); return; }
    this.d.hp = this.hp;
    if (this.flashT > 0) this.flashT -= dt;
    if (this.hpBarT > 0) this.hpBarT -= dt;
    if (!G.siege || !G.siege.active) return;
    this.cd -= dt;
    const wmult = 1 + (S().build.watch || 0) * 0.25;
    const pl = G.players[0]; const wd = pl ? pl.stats.wd : 10;
    if (this.sk === 'tower' && this.cd <= 0) {
      const t = nearest(this.x, this.y, 7, (e) => e.type === 'mob' && e.team === 1 && !e.dead);
      if (t) { this.cd = 0.9; shoot(this, this.x, this.y, Math.atan2(t.y - this.y, t.x - this.x), { speed: 15, range: 8, look: 'arrow', z: 26, hit: { dmg: wd * 0.8 * wmult, elem: 'phys', src: this, kb: 1, tag: 'tower' } }); sfx('bow', this); }
    }
    if (this.sk === 'brazier' && this.cd <= 0) { this.cd = 1; query(this.x, this.y, 2.6, (e) => { if (e.type === 'mob' && e.team === 1 && !e.dead) { hit(e, { dmg: wd * 0.4 * wmult, elem: 'fire', src: this, tag: 'tower' }); if (e.st.shroud) e.st.revealed = 3; } }); }
    if (this.sk === 'totem' && this.cd <= 0) { this.cd = 0.5; query(this.x, this.y, 3, (e) => { if (e.type === 'mob' && e.team === 1 && !e.dead) { e.st.chill = 1; e.st.slow = 0.6; } }); }
    if (this.sk === 'spikes' && this.cd <= 0) { this.cd = 0.5; query(this.x, this.y, 0.6, (e) => { if (e.type === 'mob' && e.team === 1 && !e.dead) { hit(e, { dmg: wd * 0.5 * wmult, elem: 'phys', src: this, tag: 'tower' }); e.st.slow = 1; } }); }
  }
  render(ctx) { drawStruct(ctx, this.sk, this.x, this.y, 1, this.flashT > 0); }
  overlay(ctx) {
    if (this.hp >= this.maxHp || this.sk === 'spikes') return;
    const [sx, sy] = camera.toScreen(this.x, this.y, 30);
    rect(ctx, sx - 8, sy, 16, 2, '#3a2030'); rect(ctx, sx - 8, sy, Math.ceil(16 * this.hp / this.maxHp), 2, '#e0c060');
  }
}
export function drawStruct(ctx, k, x, y, a = 1, flash) {
  const [sx, sy] = camera.toScreen(x, y);
  ctx.globalAlpha = a;
  switch (k) {
    case 'wall':
      for (let i = 0; i < 4; i++) { const ox = -10 + i * 6; rect(ctx, sx + ox, sy - 16 + (i % 2) * 2, 4, 16, '#8a5e36'); rect(ctx, sx + ox, sy - 16 + (i % 2) * 2, 1, 16, '#a87a4a'); poly(ctx, [[sx + ox, sy - 16 + (i % 2) * 2], [sx + ox + 2, sy - 20 + (i % 2) * 2], [sx + ox + 4, sy - 16 + (i % 2) * 2]], '#c8a070'); }
      rect(ctx, sx - 11, sy - 9, 23, 2, '#5e4027');
      break;
    case 'spikes':
      for (let i = 0; i < 5; i++) { const ox = -8 + i * 4, oy = (i % 2) * 2 - 1; poly(ctx, [[sx + ox - 1, sy + oy], [sx + ox, sy + oy - 5], [sx + ox + 1, sy + oy]], '#9a9aa8'); }
      break;
    case 'tower':
      rect(ctx, sx - 6, sy - 26, 2, 26, '#6e4a2a'); rect(ctx, sx + 4, sy - 26, 2, 26, '#5e4027'); line(ctx, sx - 5, sy - 6, sx + 5, sy - 18, '#5e4027'); line(ctx, sx + 5, sy - 6, sx - 5, sy - 18, '#5e4027');
      rect(ctx, sx - 8, sy - 30, 16, 5, '#8a5e36'); poly(ctx, [[sx - 9, sy - 30], [sx, sy - 38], [sx + 9, sy - 30]], '#8c3a3a');
      break;
    case 'brazier':
      rect(ctx, sx - 2, sy - 12, 4, 12, '#55525c'); rect(ctx, sx - 6, sy - 15, 12, 4, '#6e6b76');
      ellipse(ctx, sx, sy - 17, 4, 3, '#ff6a2a'); ellipse(ctx, sx, sy - 18, 2, 2, '#ffe08a');
      if (G.siege && G.siege.active && Math.random() < 0.3) particle(x, y, 18, 0, 0, 10, '#ffb03a', 0.4, { float: true });
      break;
    case 'totem':
      rect(ctx, sx - 3, sy - 20, 6, 20, '#6f8aa5'); rect(ctx, sx - 3, sy - 20, 2, 20, '#8aa4bd'); poly(ctx, [[sx - 5, sy - 20], [sx, sy - 28], [sx + 5, sy - 20]], '#c8f0ff');
      rect(ctx, sx - 1, sy - 15, 2, 2, '#e8f8ff');
      break;
  }
  if (flash) { ctx.globalAlpha = 0.5; rect(ctx, sx - 8, sy - 24, 16, 24, '#ffffff'); }
  ctx.globalAlpha = 1;
}

// the Great Lantern as a target
class LanternTarget extends Entity {
  constructor() { super('struct', 100, 100); this.team = 0; this.hittable = true; this.r = 1.1; this.maxHp = this.hp = Math.round(2000 + G.players[0].hero.level * 200 + S().build.watch * 600); this.immovable = true; this.priority = 0.8; this.noBar = true; this.shadow = false; this.name = 'The Great Lantern'; }
  update(dt) {
    if (this.flashT > 0) this.flashT -= dt;
    if (this.dead && G.siege && G.siege.active) { siege.lose(); return; }
    // the Lantern's warmth sears Gloam that crowd it
    this.burnT = (this.burnT || 0) - dt;
    if (this.burnT <= 0 && G.siege && G.siege.active) {
      this.burnT = 1;
      const wd = G.players[0] ? G.players[0].stats.wd : 10;
      query(this.x, this.y, 2.6, (e) => { if (e.type === 'mob' && e.team === 1 && !e.dead) { hit(e, { dmg: wd * 0.5 * (1 + G.save.world.hearts.length * 0.25), elem: 'light', src: this, tag: 'tower' }); } });
    }
  }
  render() {}
  onHurt() { if (!this._warn || G.time - this._warn > 6) { this._warn = G.time; ui.toast('<span class="red">The Great Lantern is under attack!</span>', 1800); } }
  preventDeath() { return false; }
}

class Ally extends Entity {
  constructor(x, y) { super('ally', x, y); this.kind = 'guard'; this.team = 0; this.hittable = true; this.r = 0.3; this.maxHp = this.hp = 150 + G.players[0].hero.level * 25; this.cd = 0; this.speed = 3.2; this.name = 'Guard'; }
  update(dt) {
    tickStatus(this, dt);
    if (this.dead) { this.deathT += dt; if (this.deathT > 2) this.remove = true; return; }
    this.animT += dt; this.cd -= dt;
    const t = nearest(this.x, this.y, 8, (e) => e.type === 'mob' && e.team === 1 && !e.dead);
    if (!t) { this.pose = 'idle'; return; }
    const d = Math.hypot(t.x - this.x, t.y - this.y);
    this.facing = Math.atan2(t.y - this.y, t.x - this.x);
    if (d > 1.2) { this.pose = 'walk'; G.level.move(this, Math.cos(this.facing) * this.speed * dt, Math.sin(this.facing) * this.speed * dt); }
    else if (this.cd <= 0) { this.cd = 1; this.pose = 'atk'; this.poseFrame = 1; hit(t, { dmg: G.players[0].stats.wd * 0.6, elem: 'phys', src: this, kb: 1.5, poise: 8 }); setTimeout(() => (this.poseFrame = -1), 200); }
  }
}

export const siege = {
  init() {
    if (G.level !== G.overworld) return;
    for (const e of G.entities) if (e.type === 'struct') e.remove = true;
    for (const d of S().defenses) addEntity(new Struct(d));
  },
  reflow() { if (G.siege) G.level.buildFlow([[99, 99], [100, 99], [99, 100], [100, 100]], 6); },
  bellMenu(p) {
    const w = S().world;
    if (G.siege) return;
    if (!w.flags.siegeTalked && !w.flags.siegeDone) { ui.dialog([{ who: 'Siege Bell', text: 'A heavy bronze bell. Ringing it would call the village to arms — but there’s nothing to fight. Yet.' }]); return; }
    const story1 = !w.flags.siegeDone;
    const night = S().endgame.nights + 1;
    ui.confirm(story1 ? 'Ring the bell and face the Gloam? (5 waves. Build defenses first with Hobb — the Gloam marches on the Great Lantern.)' : `Ring the bell for Gloam Night ${night}? Waves grow stronger each night; rewards grow too.`, () => this.start(story1 ? 'story' : 'night'));
  },
  siegeMenu() { this.bellMenu(G.players[0]); },
  start(kind) {
    const w = S().world;
    const night = S().endgame.nights;
    const waves = kind === 'story' ? 5 : 5 + Math.min(10, Math.floor(night / 2));
    G.siege = { kind, wave: 0, waves, active: true, breakT: 6, alive: [], lvl: Math.max(game.zoneLevel(100, 100) + 2, G.players[0].hero.level) + (kind === 'night' ? Math.floor(night / 2) : 0), hud: '', saveDay: G.dayTime };
    G.dayTime = 0.95;
    ui.closeAll();
    this.lantern = addEntity(new LanternTarget());
    G.targetables = [this.lantern, ...G.entities.filter((e) => e.type === 'struct' && e.hittable && e !== this.lantern)];
    if (S().build.watch >= 1) { addEntity(new Ally(98, 103)); addEntity(new Ally(103, 98)); }
    this.reflow();
    sfx('bell'); playMusic('siege');
    camera.addShake(3);
    ui.areaBanner(kind === 'story' ? 'The Night the Gloam Came' : `Gloam Night ${night + 1}`, 'Defend the Great Lantern');
    for (const p of G.players) { p.hp = p.maxHp; p.hero.flask.charges = p.hero.flask.max; }
    if (kind === 'story') setTimeout(() => ui.dialog([{ who: 'Sera (a voice on the wind)', text: 'Apprentice. You shouldn’t have come back. Let the dark in — it only wants to be warm.' }]), 1500);
  },
  update(dt) {
    const s = G.siege;
    if (!s || !s.active) return;
    // refresh targetables (structures may be built/destroyed)
    G.targetables = [this.lantern, ...G.entities.filter((e) => e.type === 'struct' && e.hittable && !e.dead && e !== this.lantern)];
    s.alive = s.alive.filter((m) => !m.dead && !m.remove);
    if (s.breakT > 0) {
      s.breakT -= dt;
      if (s.breakT <= 0) { this.spawnWave(); s.waveT = 0; }
    } else if ((s.waveT = (s.waveT || 0) + dt) > 110 && s.alive.length && !s.spawning) {
      for (const m of s.alive) { m.remove = true; burst(m.x, m.y, 10, 8, ['#2a1f38', '#9b7bd0'], 3, 0.4); }
      s.alive = []; ui.toast('The last stragglers flee into the night.');
    } else if (!s.alive.length && !s.spawning) {
      if (s.wave >= s.waves) { this.win(); return; }
      s.breakT = 12;
      if (this.lantern) this.lantern.hp = Math.min(this.lantern.maxHp, this.lantern.hp + this.lantern.maxHp * 0.15);
      ui.toast(`Wave ${s.wave} repelled! The Lantern recovers. Next wave in 12s.`);
      sfx('quest');
    }
    // siege mobs path with flow field
    for (const m of s.alive) {
      if (m.state !== 'chase' && m.state !== 'strafe') continue;
      const t = m.target;
      const near = t && Math.hypot(t.x - m.x, t.y - m.y) < 3.5;
      if (!near && !m.flowPatched) {
        m.flowPatched = true;
        const orig = m.moveToward.bind(m);
        m.moveToward = (tx, ty, dt2, mult) => {
          const tt = m.target;
          if (tt && Math.hypot(tt.x - m.x, tt.y - m.y) < 3.5) return orig(tx, ty, dt2, mult);
          const fd = G.level.flowDir(m.x, m.y);
          if (fd) return orig(m.x + fd[0], m.y + fd[1], dt2, mult);
          return orig(tx, ty, dt2, mult);
        };
      }
    }
    const lh = this.lantern ? Math.max(0, Math.round(this.lantern.hp / this.lantern.maxHp * 100)) : 0;
    s.hud = `<div class="gold">${s.kind === 'story' ? 'The Gloam Siege' : 'Gloam Night'} — Wave ${Math.max(1, s.wave)}/${s.waves}</div><div>Great Lantern: <span class="${lh < 35 ? 'red' : 'green'}">${lh}%</span> • Gloam left: ${s.alive.length}</div>${s.breakT > 0 ? `<div class="dim">Next wave in ${Math.ceil(s.breakT)}s</div>` : ''}`;
  },
  spawnWave() {
    const s = G.siege;
    s.wave++;
    s.spawning = true;
    const pool = s.wave < 2 ? ['shade', 'bandit'] : s.wave < 4 ? ['shade', 'bandit', 'wolf'] : ['shade', 'sentinel', 'wolf', 'bandit'];
    const n = (s.kind === 'story' ? 3 : 5) + s.wave * 2 + (G.players.length - 1) * 2 + (s.kind === 'night' ? S().endgame.nights : 0);
    const dirs = [Math.atan2(-1, -1), Math.atan2(-1, 1), Math.atan2(1, -1), Math.atan2(1, 1)].sort(() => R() - 0.5).slice(0, s.wave >= 3 ? 3 : 2);
    ui.toast(`<span class="purple">Wave ${s.wave}</span>: the Gloam approaches from ${dirs.length} directions!`);
    sfx('roar');
    for (let i = 0; i < n; i++) {
      const a = dirs[i % dirs.length] + (R() - 0.5) * 0.4, d = 19 + R() * 3;
      const [x, y] = G.level.findFree(100 + Math.cos(a) * d, 100 + Math.sin(a) * d, 3);
      const id = pool[Math.floor(R() * pool.length)];
      const elite = s.wave === s.waves && i === 0;
      setTimeoutG(i * 0.35, () => {
        if (!G.siege) return;
        const m = addEntity(new Mob(id === 'wolf' && s.wave >= 4 ? 'brute' : id, x, y, s.lvl, { hostile: true, fadeIn: true, aggroR: 99, leashR: 999, rank: elite ? 2 : 0, affixes: elite ? ['gloam', 'swift'] : id === 'shade' ? [] : (R() < 0.3 ? ['gloam'] : []) }));
        m.aggro(this.lantern);
        m.target = this.lantern;
        s.alive.push(m);
        burst(x, y, 8, 10, ['#2a1f38', '#9b7bd0'], 3, 0.5);
        if (i === n - 1) s.spawning = false;
      });
    }
  },
  onKill(t) {},
  win() {
    const s = G.siege;
    s.active = false;
    sfx('levelup'); playMusic('village');
    ui.areaBanner('Hearthmere Stands', s.kind === 'story' ? 'The Gloam retreats into the night' : `Gloam Night ${S().endgame.nights + 1} survived`);
    const p = G.players[0];
    const lv = s.lvl;
    for (let i = 0; i < 12; i++) dropPickup(100, 102, { gold: 10 + lv * 3 });
    dropPickup(100, 102, { item: makeItem(lv + 1, p.hero.calling, { rarity: s.kind === 'night' && R() < 0.3 ? 3 : 2 }) });
    if (s.kind === 'night') { S().endgame.nights++; S().endgame.bestNight = Math.max(S().endgame.bestNight, S().endgame.nights); for (const q of G.players) game.giveXp(q.hero, xpToNext(q.hero.level) * 0.5, q); }
    this.cleanup();
    story.onSiegeWon(s.kind === 'story');
    game.save();
  },
  lose() {
    const s = G.siege;
    if (!s || !s.active) return;
    s.active = false;
    ui.areaBanner('The Lantern Falters', 'The Gloam slips away at dawn. Rebuild and try again.');
    sfx('die');
    for (const e of G.entities) if (e.type === 'mob' && e.team === 1) e.remove = true;
    this.cleanup();
  },
  fail() { this.lose(); },
  cleanup() {
    const s = G.siege;
    G.siege = null; G.targetables = null;
    if (this.lantern) this.lantern.remove = true;
    for (const e of G.entities) if (e.type === 'ally') e.remove = true;
    G.dayTime = 0.27;
    G.level.flow = null;
  },

  // ---------------- build mode ----------------
  enterBuild() {
    if (G.level !== G.overworld) return;
    const p = G.players[0];
    const B = this.build = G.buildCursor = { k: 0, x: Math.floor(p.x + 2), y: Math.floor(p.y), mt: 0 };
    G.paused = false;
    const L = ui.pushLayer(this.buildBar(), { keepGame: true, onBack: () => this.exitBuild() });
    L.onTab = (d) => { B.k = (B.k + d + KEYS.length) % KEYS.length; this.updateBar(); };
    L.onDir = (dir) => { const [dx, dy] = { up: [-1, -1], down: [1, 1], left: [-1, 1], right: [1, -1] }[dir]; if (input.lastDevice === 'pad' || input.lastDevice === 'kb') { B.x += Math.sign(dx) * (dir === 'up' || dir === 'down' ? 1 : 1) * (dir === 'left' ? 0 : 1) * 0; } this.moveCursor(dir); return true; };
    this.buildLayer = L;
    G.buildMode = true;
    this.updateBar();
    ui.toast('Build: move cursor (WASD / D-pad / mouse) • Q/E or LB/RB change • Enter/A/click place • X/Delete remove • Esc/B finish', 7000);
  },
  moveCursor(dir) {
    const B = this.build;
    if (dir === 'up') { B.x--; B.y--; } else if (dir === 'down') { B.x++; B.y++; } else if (dir === 'left') { B.x--; B.y++; } else if (dir === 'right') { B.x++; B.y--; }
    const d = dist(B.x, B.y, 100, 100);
    if (d > 13) { const a = Math.atan2(B.y - 100, B.x - 100); B.x = Math.round(100 + Math.cos(a) * 13); B.y = Math.round(100 + Math.sin(a) * 13); }
  },
  buildBar() {
    const bar = el('div', 'box dark buildbar');
    bar.style.cssText = 'position:absolute;left:50%;bottom:calc(var(--u)*4);transform:translateX(-50%);display:flex;gap:calc(var(--u)*2);align-items:center;flex-wrap:wrap;justify-content:center;max-width:98vw;padding:calc(var(--u)*3)';
    $('#ui').appendChild(bar);
    bar.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { this.build.k = +b.dataset.k; this.updateBar(); } if (e.target.closest('[data-place]')) this.place(); if (e.target.closest('[data-exit]')) this.exitBuild(); };
    return bar;
  },
  updateBar() {
    const bar = this.buildLayer.root, B = this.build;
    const m = S().mats;
    const S0 = STRUCTS[KEYS[B.k]];
    bar.innerHTML = KEYS.map((k, i) => `<button class="btn ${i === B.k ? 'primary' : ''}" data-k="${i}">${STRUCTS[k].n}</button>`).join('') +
      `<button class="btn primary" data-nav data-place data-default="1">Place</button><button class="btn" data-nav data-exit>Done</button>` +
      `<div style="flex-basis:100%;text-align:center"><span class="gold">${S0.n}</span> <span class="dim">(${Object.entries(S0.cost).map(([a, b]) => `${b} ${a}`).join(', ')})</span> — ${S0.d}<br><span class="dim">You have: wood ${m.wood}, stone ${m.stone}, ore ${m.ore}, ember ${m.ember}</span></div>`;
  },
  valid(x, y) {
    if (dist(x + 0.5, y + 0.5, 100, 100) > 13.5 || dist(x + 0.5, y + 0.5, 100, 100) < 2.2) return false;
    if (!G.level.walkable(x, y)) return false;
    if (S().defenses.some((d) => d.x === x && d.y === y)) return false;
    for (const e of G.entities) if ((e.type === 'obj' || e.isPlayer) && Math.floor(e.x) === x && Math.floor(e.y) === y) return false;
    if (G.level.g(x, y) === 13) return false;
    return true;
  },
  place() {
    const B = this.build, k = KEYS[B.k];
    if (!this.valid(B.x, B.y)) { sfx('deny'); return; }
    if (!pay(STRUCTS[k].cost)) return;
    const d = { x: B.x, y: B.y, t: k };
    S().defenses.push(d);
    addEntity(new Struct(d));
    sfx('build'); burst(B.x + 0.5, B.y + 0.5, 4, 8, ['#8a5e36', '#c8a070'], 3, 0.4);
    if (G.siege) this.reflow();
    this.updateBar();
  },
  removeAt() {
    const B = this.build;
    const i = S().defenses.findIndex((d) => d.x === B.x && d.y === B.y);
    if (i < 0) return;
    const d = S().defenses[i];
    const e = G.entities.find((x) => x.type === 'struct' && x.d === d);
    if (e) { e.remove = true; G.level.setDyn(d.x, d.y, false); }
    S().defenses.splice(i, 1);
    // refund half
    for (const [m, v] of Object.entries(STRUCTS[d.t].cost)) S().mats[m] += Math.ceil(v / 2);
    sfx('uiBack'); this.updateBar();
  },
  exitBuild() {
    if (!this.buildLayer) return;
    this.buildLayer.root.remove(); ui.popLayer(this.buildLayer); this.buildLayer = null; G.buildMode = false; this.build = null; G.buildCursor = null;
  },
  // called every frame from render overlay
  drawCursor(ctx) {
    const B = this.build; if (!B) return;
    // mouse hover moves cursor
    if (input.lastDevice === 'kb' && input.mouse.moved) {
      const [wx, wy] = camera.screenToWorld(input.mouse.x, input.mouse.y);
      B.x = Math.floor(wx); B.y = Math.floor(wy); input.mouse.moved = false;
    }
    if (input.mouse.lp && !ui.top?.root.contains(document.elementFromPoint(0, 0))) {}
    const ok = this.valid(B.x, B.y);
    const [sx, sy] = camera.toScreen(B.x + 0.5, B.y + 0.5);
    ctx.globalAlpha = 0.45; diamond(ctx, sx, sy, 16, 8, ok ? '#6ad06a' : '#e04040'); ctx.globalAlpha = 1;
    drawStruct(ctx, KEYS[B.k], B.x + 0.5, B.y + 0.5, ok ? 0.7 : 0.35);
    ctx.globalAlpha = 0.25; ellipseOutline(ctx, camera.toScreen(100, 100)[0], camera.toScreen(100, 100)[1], 13.5 * 16, 13.5 * 8, '#ffd36b'); ctx.globalAlpha = 1;
  },
  buildInput() {
    if (!this.build) return;
    if (kp('KeyX') || kp('Delete')) this.removeAt();
    if (input.mouse.lp) { const el2 = document.elementFromPoint(0, 0); this.place(); }
    if (input.mouse.rp) this.removeAt();
    for (let i = 0; i < 4; i++) { const p = input.pads[i]; if (p && p.buttons[2] && !(input.padPrev[i] || [])[2]) this.removeAt(); }
  },
};
