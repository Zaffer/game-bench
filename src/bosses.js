// Boss fights: scripted, phase-based, heavily telegraphed.
import { G } from './state.js';
import { damage, heal, addStatus, spawnProj, spawnZone, addFx, burst, floater, part, moveEnt, shake, canAct } from './combat.js';
import { rand, randInt, chance, clamp, dist, angDiff, pick, TAU } from './util.js';
import { sfxAt, sfx } from './snd.js';
import { spawnMonster } from './monsters.js';
import { R } from './render.js';
const hero = (m) => (G.heroFor ? G.heroFor(m) : G.player); // couch co-op: bosses go for whichever hero is closer

// tiny timeline: steps = [[delaySeconds, fn], ...]
function seq(m, steps) { m.seq = { steps, i: 0, t: steps[0][0] }; }
function runSeq(m, dt) {
  const s = m.seq; if (!s) return false;
  s.t -= dt;
  while (m.seq === s && s.t <= 0) {
    s.steps[s.i][1](m);
    s.i++;
    if (s.i >= s.steps.length) { if (m.seq === s) m.seq = null; break; }
    s.t += s.steps[s.i][0];
  }
  return true;
}
const say = (m, text, col = '#f8c96a') => floater(m.x, m.y, text, col, { z: m.h + 14, life: 1.6, scale: 1 });
const angTo = (m, t) => Math.atan2(t.y - m.y, t.x - m.x);
const arenaPt = (m, rmin, rmax) => { for (let k = 0; k < 20; k++) { const a = rand(TAU), r = rand(rmin, rmax); const x = m.home[0] + Math.cos(a) * r, y = m.home[1] + Math.sin(a) * r; if (G.map.free(x, y, 0.4)) return [x, y]; } return [m.home[0], m.home[1]]; };
function phaseCheck(m, thresholds, fn) { const f = m.hp / m.maxHp; const want = 1 + thresholds.filter((t) => f <= t).length; if (want > m.phase) { m.phase = want; fn(m, want); return true; } return false; }
function roar(m, text) { sfxAt('bossRoar', m.x, m.y); shake(7); say(m, text, '#ff8a70'); addFx({ kind: 'ring', x: m.x, y: m.y, r0: 0.5, r: 7, col: '#ff8a70', life: 0.6, lw: 2 }); const p = hero(m); const d = dist(p.x, p.y, m.x, m.y) || 1; if (d < 5) { p.kx += ((p.x - m.x) / d) * 9; p.ky += ((p.y - m.y) / d) * 9; } }
function summon(m, id, n, rmin = 3, rmax = 6, o = {}) { for (let i = 0; i < n; i++) { const [x, y] = arenaPt(m, rmin, rmax); const c = spawnMonster(id, x, y, Math.max(1, m.level - 1), { aggro: true, noLoot: true, summoned: true, hpMult: o.hp || 0.6 }); if (c) { c.xp = Math.round(c.xp * 0.3); c.minionOf = m; burst(x, y, 6, ['#8a52c4', '#ffffff'], 12, 3); } } sfxAt('summon', m.x, m.y); }
const minions = (m) => G.ents.filter((e) => e.minionOf === m && !e.dead && !e.gone);

export const BOSS_AI = {
  // ---------------------------------------------------------------- Thornmother (rooted; kill her vines to starve her)
  boss_thorn: {
    update(m, dt, t, d) {
      m.faceR = t.x - t.y > m.x - m.y;
      phaseCheck(m, [0.5], () => { roar(m, 'THE ROOTS HUNGER'); m.moveCd = 1.2; });
      // living vines feed her
      const vines = minions(m).length;
      if (vines && m.hp < m.maxHp) { m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.002 * vines * dt); if ((m._ht = (m._ht || 0) - dt) <= 0) { m._ht = 2.2; say(m, 'VINES FEED HER', '#94c55c'); for (const v of minions(m)) addFx({ kind: 'bolt', x: v.x, y: v.y, x2: m.x, y2: m.y, col: '#94c55c', life: 0.3 }); } }
      if (runSeq(m, dt)) return;
      m.moveCd -= dt; if (m.moveCd > 0) return;
      const p2 = m.phase >= 2;
      const opts = [];
      if (d < 5.6) opts.push('sweep', 'sweep');
      opts.push('volley', 'roots');
      if (vines < (p2 ? 4 : 2)) opts.push('vines');
      if (p2) opts.push('rain', d > 3 ? 'inhale' : 'sweep');
      let mv = pick(opts); if (mv === m.lastMove) mv = pick(opts); m.lastMove = mv;
      const dm = m.dmg;
      if (mv === 'sweep') {
        const a = angTo(m, t);
        seq(m, [[0, () => { spawnZone({ shape: 'cone', x: m.x, y: m.y, ang: a, arc: 2.3, r: 5.4, delay: 0.85, dmg: dm * 1.3, elem: 'verdant', team: 1, src: m, kb: 8, heavy: true, status: ['poison', 4, dm * 0.06] }); sfxAt('telegraph', m.x, m.y); }],
          [p2 ? 1.0 : 99, () => spawnZone({ shape: 'cone', x: m.x, y: m.y, ang: a + Math.PI, arc: 2.3, r: 5.4, delay: 0.7, dmg: dm * 1.3, elem: 'verdant', team: 1, src: m, kb: 8, heavy: true })], [0.9, () => {}]].filter((s) => s[0] < 90));
        m.moveCd = p2 ? 0.9 : 1.5;
      } else if (mv === 'volley') {
        const steps = [];
        for (let b = 0; b < (p2 ? 4 : 3); b++) steps.push([b ? 0.42 : 0.3, () => { const a = angTo(m, hero(m)); for (let i = -3; i <= 3; i++) spawnProj({ x: m.x, y: m.y, z: 20, ang: a + i * 0.2, spd: 8.5, team: 1, src: m, dmg: dm * 0.42, elem: 'verdant', kind: 'thorn', life: 1.5, status: ['poison', 3, dm * 0.05] }); sfxAt('bow', m.x, m.y, { pitch: 0.7 }); }]);
        seq(m, steps); m.moveCd = 1.4;
      } else if (mv === 'roots') {
        const steps = [];
        for (let i = 0; i < (p2 ? 7 : 5); i++) steps.push([i ? 0.34 : 0.1, () => { const p = hero(m); spawnZone({ shape: 'circle', x: p.x + (p.moving ? Math.cos(p.facing) * 0.8 : 0), y: p.y + (p.moving ? Math.sin(p.facing) * 0.8 : 0), r: 1.35, delay: 0.8, dmg: dm * 0.8, elem: 'verdant', team: 1, src: m, kb: 3, status: ['root', 0.9, 0] }); }]);
        seq(m, steps); m.moveCd = 1.6;
      } else if (mv === 'vines') {
        seq(m, [[0.5, () => { say(m, 'RISE, MY CHILDREN', '#94c55c'); summon(m, 'vine', p2 ? 3 : 2, 3.5, 6, { hp: 1 }); }]]); m.moveCd = 1.8;
      } else if (mv === 'rain') {
        const steps = [];
        for (let i = 0; i < 12; i++) steps.push([i ? 0.16 : 0.2, () => { const [x, y] = i % 3 === 0 ? [hero(m).x, hero(m).y] : arenaPt(m, 1.5, 7); spawnZone({ shape: 'circle', x, y, r: 1.5, delay: 1.0, dmg: dm * 0.8, elem: 'verdant', team: 1, src: m, dur: 2.5, tick: 0.5, tickDmg: dm * 0.12, gcol: 'rgba(148,197,92,0.25)', partC: '#94c55c' }); }]);
        seq(m, steps); m.moveCd = 2.0;
      } else if (mv === 'inhale') {
        say(m, 'SHE INHALES — GET CLEAR', '#ff8a70'); sfxAt('gloam', m.x, m.y);
        const pull = spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 9, dmg: 0, team: 1, src: m, dur: 1.7, tick: 0.03, fx: false, gcol: 'rgba(148,197,92,0.06)', onTick: (e) => { const dd = dist(e.x, e.y, m.x, m.y) || 1; if (dd > 1.2 && !(e.iframes > 0)) moveEnt(e, ((m.x - e.x) / dd) * 5.2 * 0.03, ((m.y - e.y) / dd) * 5.2 * 0.03); } });
        seq(m, [[0.3, () => spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 3.6, delay: 1.5, dmg: dm * 1.6, elem: 'verdant', team: 1, src: m, kb: 10, heavy: true, boom: true })], [1.9, () => { pull.dead = true; }]]);
        m.moveCd = 1.8;
      }
    },
  },
  // ---------------------------------------------------------------- Old Brinemaw (armoured front; bait the charge into a wall)
  boss_brine: {
    update(m, dt, t, d, sp) {
      phaseCheck(m, [0.45], () => { roar(m, 'THE TIDE RISES'); summon(m, 'crabMire', 3, 3, 6); m.moveCd = 1.5; });
      if (m.state === 'charge') {
        m.stT += dt; m.moving = true;
        const hitWall = moveEnt(m, Math.cos(m.facing) * 15 * dt, Math.sin(m.facing) * 15 * dt);
        if (R.frame % 2 === 0) part(m.x, m.y, 1, rand(-2, 2), rand(-2, 2), 20, 0.4, '#7ab0a0', 2, 30);
        if (!m.chargeHit && dist(m.x, m.y, t.x, t.y) < m.r + t.r + 0.3) { m.chargeHit = true; damage(t, m.dmg * 1.7, { src: m, kb: 12, heavy: true, dir: [Math.cos(m.facing), Math.sin(m.facing)] }); }
        if (hitWall && m.stT > 0.15) {
          m.state = 'chase'; shake(9); sfxAt('explode', m.x, m.y, { pitch: 0.7 });
          if (!m.chargeHit) { addStatus(m, 'stun', 2.6, 0, null, true); m.dmgTakenMult = 1.6; say(m, 'EXPOSED!', '#f8e08a'); m.exposed = 2.6; }
          m.moveCd = 0.6; m.charges = (m.charges || 1) - 1;
          if (m.charges > 0 && m.chargeHit) m.moveCd = 0.2, m.forceCharge = true;
        } else if (m.stT > 1.3) { m.state = 'chase'; m.moveCd = 0.8; }
        return;
      }
      if (m.exposed > 0) { m.exposed -= dt; if (m.exposed <= 0) m.dmgTakenMult = 1; }
      m.guard = 0.45; m.guardUp = !m.seq && !(m.exposed > 0);
      if (runSeq(m, dt)) return;
      // turn + advance
      const want = angTo(m, t);
      m.facing += clamp(angDiff(m.facing, want), -2.2 * dt, 2.2 * dt); m.lockFace = true;
      m.faceR = Math.cos(m.facing) - Math.sin(m.facing) > 0;
      if (d > 2.6) m.approach(t.x, t.y, sp * (m.phase >= 2 ? 1.2 : 1), dt);
      m.moveCd -= dt; if (m.moveCd > 0) return;
      const dm = m.dmg, p2 = m.phase >= 2;
      const opts = [];
      if (d < 4) opts.push('slam', 'slam', 'ring'); else opts.push('charge', 'charge', 'bubbles');
      opts.push('bubbles', 'ring');
      let mv = m.forceCharge ? 'charge' : pick(opts); m.forceCharge = false;
      if (mv === m.lastMove && chance(0.6)) mv = pick(opts); m.lastMove = mv;
      if (mv === 'slam') {
        const a = angTo(m, t); m.facing = a;
        seq(m, [[0, () => { spawnZone({ shape: 'cone', x: m.x, y: m.y, ang: a, arc: 2.1, r: 4.0, delay: 0.75, dmg: dm * 1.4, team: 1, src: m, kb: 8, heavy: true }); sfxAt('telegraph', m.x, m.y); }],
          [0.95, () => { if (p2) spawnZone({ shape: 'cone', x: m.x, y: m.y, ang: a, arc: 3.4, r: 5.2, delay: 0.6, dmg: dm * 1.2, team: 1, src: m, kb: 8, heavy: true }); }], [p2 ? 0.9 : 0.4, () => {}]]);
        m.moveCd = 1.3;
      } else if (mv === 'charge') {
        const a = angTo(m, t); m.facing = a; m.charges = p2 ? 2 : 1;
        seq(m, [[0, () => { spawnZone({ shape: 'line', x: m.x, y: m.y, ang: a, len: 14, w: 2.6, delay: 0.95, dmg: 0, team: 1, src: m, fx: false }); sfxAt('bossRoar', m.x, m.y, { pitch: 1.3, vol: 0.7 }); }],
          [0.95, () => { m.state = 'charge'; m.stT = 0; m.chargeHit = false; }]]);
      } else if (mv === 'bubbles') {
        const steps = [];
        for (let i = 0; i < (p2 ? 11 : 8); i++) steps.push([i ? 0.14 : 0.3, () => { const p = hero(m); const tx = p.x + rand(-3, 3) * (i % 3 ? 1 : 0.2), ty = p.y + rand(-3, 3) * (i % 3 ? 1 : 0.2); spawnProj({ x: m.x, y: m.y, team: 1, src: m, dmg: dm * 0.9, elem: 'frost', kind: 'bubble', vx: 0, vy: 0, lob: { tx, ty, t: 1.05, h: 50 }, aoe: { r: 1.35 }, scale: 1.2, status: ['chill', 2, 0] }); spawnZone({ shape: 'circle', x: tx, y: ty, r: 1.35, delay: 1.05, dmg: 0, team: 1, src: m, fx: false }); sfxAt('splash', m.x, m.y, { vol: 0.4 }); }]);
        seq(m, steps); m.moveCd = 1.4;
      } else if (mv === 'ring') {
        seq(m, [[0, () => { say(m, 'TIDAL CRASH', '#86c9ea'); sfxAt('telegraph', m.x, m.y); for (let i = 0; i < 3; i++) spawnZone({ shape: 'ring', x: m.x, y: m.y, r: 2.6 + i * 2.3, w: 1.5, delay: 0.75 + i * 0.36, dmg: dm * 1.1, elem: 'frost', team: 1, src: m, kb: 5, fx: 'frost', col: 'rgba(134,201,234,0.12)', edge: 'rgba(194,230,245,0.8)', col2: 'rgba(134,201,234,0.0)' }); }], [0.75, () => { shake(6); sfxAt('splash', m.x, m.y); }], [1.0, () => {}]]);
        m.moveCd = 1.2;
      }
    },
  },
  // ---------------------------------------------------------------- Hoarfrost Warden
  boss_warden: {
    update(m, dt, t, d, sp) {
      m.faceR = t.x - t.y > m.x - m.y;
      phaseCheck(m, [0.66, 0.33], (mm, ph) => { roar(m, ph === 2 ? 'WINTER WAKES' : 'NO LIGHT. ONLY ICE.'); summon(m, 'wispFrost', 2, 3, 6); m.moveCd = 1.4; });
      if (runSeq(m, dt)) return;
      if (d > 2.8) m.approach(t.x, t.y, sp, dt);
      m.moveCd -= dt; if (m.moveCd > 0) return;
      const dm = m.dmg, ph = m.phase;
      const opts = ['icicles', 'shards'];
      if (d < 4.2) opts.push('slam', 'slam');
      if (ph >= 2) opts.push('beam', 'blizzard');
      let mv = pick(opts); if (mv === m.lastMove) mv = pick(opts); m.lastMove = mv;
      if (mv === 'slam') {
        seq(m, [[0, () => { spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 3.6, delay: 0.95, dmg: dm * 1.5, elem: 'frost', team: 1, src: m, kb: 8, heavy: true, boom: true, status: ['chill', 3, 0], dur: 5, tick: 0.6, tickStatus: ['chill', 2, 0], gcol: 'rgba(134,201,234,0.2)', partC: '#c2e6f5' }); sfxAt('telegraph', m.x, m.y); }], [1.5, () => {}]]);
        m.moveCd = 1.2;
      } else if (mv === 'icicles') {
        const a = angTo(m, t), n = ph >= 2 ? 5 : 3;
        seq(m, [[0, () => { for (let i = 0; i < n; i++) spawnZone({ shape: 'line', x: m.x, y: m.y, ang: a + (i - (n - 1) / 2) * 0.38, len: 10, w: 1.15, delay: 0.85, dmg: dm * 1.2, elem: 'frost', team: 1, src: m, kb: 4, status: ['chill', 3, 0] }); sfxAt('telegraph', m.x, m.y); }], [0.85, () => { sfxAt('shatter', m.x, m.y); shake(4); }], [0.5, () => {}]]);
        m.moveCd = 1.3;
      } else if (mv === 'shards') {
        const wave = (off) => () => { for (let i = 0; i < 14; i++) spawnProj({ x: m.x, y: m.y, z: 14, ang: off + (i / 14) * TAU, spd: 6.8, team: 1, src: m, dmg: dm * 0.8, elem: 'frost', kind: 'ice', life: 1.8, status: ['chill', 2, 0] }); sfxAt('frost', m.x, m.y); };
        const st = [[0.5, wave(0)], [0.5, wave(TAU / 28)]]; if (ph >= 3) st.push([0.5, wave(0)]);
        st.push([0.4, () => {}]); seq(m, st); m.moveCd = 1.2;
      } else if (mv === 'beam') {
        const a = angTo(m, t) + 1.2;
        const dir = chance(0.5) ? 1 : -1;
        seq(m, [[0, () => { say(m, 'FROST LANCE', '#c2e6f5'); spawnZone({ shape: 'line', x: m.x, y: m.y, ang: a, len: 11, w: 1.3, delay: 0.9, follow: m, dmg: dm * 0.8, elem: 'frost', team: 1, src: m, dur: 4.2, tick: 0.22, tickDmg: dm * 0.5, tickHit: true, tickStatus: ['chill', 2, 0], spin: -dir * (ph >= 3 ? 1.15 : 0.9), gcol: 'rgba(194,230,245,0.55)', gedge: 'rgba(255,255,255,0.9)' }); sfxAt('telegraph', m.x, m.y); }], [5.2, () => {}]]);
        m.moveCd = 1.0;
      } else if (mv === 'blizzard') {
        const steps = [[0, () => say(m, 'BLIZZARD', '#c2e6f5')]];
        for (let i = 0; i < 16; i++) steps.push([0.3, () => { const p = hero(m); const x = p.x + rand(-2.5, 2.5) * (i % 2), y = p.y + rand(-2.5, 2.5) * (i % 2); spawnZone({ shape: 'circle', x, y, r: 1.35, delay: 0.8, dmg: dm * 0.9, elem: 'frost', team: 1, src: m, status: ['chill', 2, 0] }); }]);
        seq(m, steps); m.moveCd = 1.5;
      }
    },
  },
  // ---------------------------------------------------------------- Aurel, the Lantern King
  boss_king: {
    onHurt(m) { },
    update(m, dt, t, d, sp) {
      m.faceR = t.x - t.y > m.x - m.y;
      const braz = (G.map.inter || []).filter((it) => it.kind === 'brazier' && it.king);
      if (phaseCheck(m, [0.6, 0.28], (mm, ph) => {
        m.seq = null;
        roar(m, ph === 2 ? 'THE GLOAM WITHIN' : 'LAST LIGHT');
        if (ph === 2) { m.sprKey = 'lanternking2'; m.lightCol = '#8a52c4'; G.map.dark = Math.min(0.9, G.map.dark + 0.08); }
        // snuff the braziers; the shield holds until two are relit
        for (const b of braz) { b.lit = false; b.light = 0; }
        m.immune = true; m.immuneMsg = 'GLOAM SHIELD'; m.shield = true;
        G.toast && G.toast('The braziers are snuffed! Relight two to break his shield.', 'warn');
        sfx('gloam'); summon(m, ph === 2 ? 'husk' : 'huskMage', 2, 3, 6);
        m.moveCd = 1.6;
      })) return;
      if (m.shield && braz.filter((b) => b.lit).length >= 2) {
        m.shield = false; m.immune = false; addStatus(m, 'stun', 3.2, 0, null, true); m.dmgTakenMult = 1.35; m.exposed = 3.2;
        say(m, 'SHIELD BROKEN!', '#f8e08a'); shake(8); sfx('shatter'); addFx({ kind: 'ring', x: m.x, y: m.y, r0: 0.5, r: 5, col: '#f8c96a', life: 0.6, lw: 3, light: 8 });
        m.seq = null;
      }
      if (m.exposed > 0) { m.exposed -= dt; if (m.exposed <= 0) m.dmgTakenMult = 1; }
      if (m.blinkA !== undefined) { m.alpha = m.blinkA; }
      if (runSeq(m, dt)) return;
      if (d > 2.4) m.approach(t.x, t.y, sp * (m.phase >= 3 ? 1.25 : 1), dt);
      m.moveCd -= dt; if (m.moveCd > 0) return;
      const dm = m.dmg, ph = m.phase;
      const opts = ['orbs', 'blink'];
      if (d < 4) opts.push('combo', 'combo', 'flare'); else opts.push('orbs', 'blink');
      if (ph >= 2) opts.push('spiral', 'pillars');
      if (ph >= 3) opts.push('cross', 'cross');
      if (m.shield) { opts.length = 0; opts.push('orbs', 'pillars', 'spiral'); }
      let mv = pick(opts); if (mv === m.lastMove) mv = pick(opts); m.lastMove = mv;
      const fast = ph >= 3 ? 0.8 : 1;
      if (mv === 'combo') {
        const st = [];
        for (let i = 0; i < 3; i++) {
          st.push([i ? 0.5 * fast : 0, () => { const p = hero(m); const a = angTo(m, p); m.facing = a; spawnZone({ shape: 'cone', x: m.x, y: m.y, ang: a, arc: i === 2 ? 3.0 : 2.0, r: i === 2 ? 4.2 : 3.4, delay: 0.46 * fast, follow: m, dmg: dm * (i === 2 ? 1.5 : 1.1), elem: ph >= 2 ? 'gloam' : 'phys', team: 1, src: m, kb: i === 2 ? 9 : 4, heavy: true, status: ph >= 2 ? ['wither', 4, 0] : null }); }]);
          st.push([0.46 * fast, () => { const p = hero(m); const a = angTo(m, p); m.kx += Math.cos(a) * 9; m.ky += Math.sin(a) * 9; sfxAt('swingHeavy', m.x, m.y); }]);
        }
        st.push([0.5, () => {}]); seq(m, st); m.moveCd = 1.1 * fast;
      } else if (mv === 'flare') {
        seq(m, [[0, () => { say(m, 'KNEEL', '#f8c96a'); spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 3.8, delay: 1.0, follow: m, dmg: dm * 1.6, elem: 'fire', team: 1, src: m, kb: 10, heavy: true, boom: true, status: ['burn', 4, dm * 0.2] }); sfxAt('telegraph', m.x, m.y); }], [1.5, () => {}]]);
        m.moveCd = 1.0 * fast;
      } else if (mv === 'blink') {
        seq(m, [[0, () => { m.blinkA = 0.2; m.untarget = true; m.invuln = 1; burst(m.x, m.y, 20, ['#8a52c4', '#f8c96a'], 16, 4); sfxAt('gloam', m.x, m.y); }],
          [0.4, () => { const p = hero(m); const a = p.facing + Math.PI; let nx = p.x + Math.cos(a) * 2, ny = p.y + Math.sin(a) * 2; if (!G.map.free(nx, ny, 0.5)) [nx, ny] = G.map.nearestFree(p.x, p.y, 3); m.x = nx; m.y = ny; m.blinkA = 1; m.alpha = 1; m.blinkA = undefined; m.untarget = false; m.invuln = 0; burst(m.x, m.y, 20, ['#8a52c4', '#f8c96a'], 16, 4); const aa = angTo(m, p); spawnZone({ shape: 'cone', x: m.x, y: m.y, ang: aa, arc: 2.4, r: 3.6, delay: 0.5 * fast, follow: m, dmg: dm * 1.4, elem: 'gloam', team: 1, src: m, kb: 7, heavy: true }); }],
          [0.9, () => {}]]);
        m.moveCd = 1.0 * fast;
      } else if (mv === 'orbs') {
        const vol = (n, spread) => () => { const a = angTo(m, hero(m)); for (let i = 0; i < n; i++) spawnProj({ x: m.x, y: m.y, z: 22, ang: a + (i - (n - 1) / 2) * spread, spd: 7.5, team: 1, src: m, dmg: dm * 0.85, elem: 'gloam', kind: 'gloamorb', life: 1.9, status: ['wither', 3, 0] }); sfxAt('magic', m.x, m.y); };
        seq(m, [[0.35, vol(5, 0.24)], [0.5 * fast, vol(6, 0.2)], ...(ph >= 2 ? [[0.5 * fast, vol(7, 0.2)]] : []), [0.4, () => {}]]);
        m.moveCd = 1.0 * fast;
      } else if (mv === 'spiral') {
        const st = [[0, () => say(m, 'DROWN IN DUSK', '#b783e6')]];
        const base = rand(TAU);
        for (let i = 0; i < 26; i++) st.push([0.12, () => { for (const o of [0, Math.PI]) spawnProj({ x: m.x, y: m.y, z: 22, ang: base + i * 0.36 + o, spd: 6, team: 1, src: m, dmg: dm * 0.7, elem: 'gloam', kind: 'gloamorb', life: 2.2 }); if (i % 3 === 0) sfxAt('magic', m.x, m.y, { vol: 0.4 }); }]);
        seq(m, st); m.moveCd = 1.2 * fast;
      } else if (mv === 'pillars') {
        const st = [];
        for (let i = 0; i < 6; i++) st.push([i ? 0.42 : 0.2, () => { const p = hero(m); spawnZone({ shape: 'circle', x: p.x, y: p.y, r: 1.5, delay: 0.9, dmg: dm * 1.1, elem: 'gloam', team: 1, src: m, status: ['wither', 4, 0], dur: 3, tick: 0.5, tickDmg: dm * 0.2, gcol: 'rgba(138,82,196,0.3)', partC: '#b783e6' }); }]);
        seq(m, st); m.moveCd = 1.2 * fast;
      } else if (mv === 'cross') {
        const a = rand(TAU), dir = chance(0.5) ? 1 : -1;
        seq(m, [[0, () => { say(m, 'THE LANTERN TURNS', '#f8c96a'); for (let i = 0; i < 4; i++) spawnZone({ shape: 'line', x: m.x, y: m.y, ang: a + i * (TAU / 4), len: 12, w: 1.2, delay: 1.0, follow: m, dmg: dm * 0.8, elem: 'fire', team: 1, src: m, dur: 5, tick: 0.22, tickDmg: dm * 0.5, tickHit: true, spin: dir * 0.75, gcol: 'rgba(248,201,106,0.5)', gedge: 'rgba(255,255,255,0.9)' }); sfxAt('telegraph', m.x, m.y); }], [6.2, () => {}]]);
        m.moveCd = 0.8;
      }
    },
  },
};
export { heal, randInt, canAct };
