// Callings, skills and talents.
import { G } from './state.js';
import { hit, areaHit, coneHit, lineHit, shoot, zone, isFoe, applyElem } from './combat.js';
import { query, nearest } from './entity.js';
import { slash, ring, flashCircle, burst, sparks, telegraph, beam, particle, wordText, addFx, embers } from './fx.js';
import { camera, ellipse, line, rect } from './gfx.js';
import { sfx } from './audio.js';
import { R, TAU, clamp } from './util.js';

export const CALLINGS = {
  vanguard: {
    name: 'Vanguard', weapon: 'sword', role: 'Melee bruiser. Breaks enemy poise, shrugs off blows.',
    lore: 'A shield-bearer of the old Warden order. Stands where the dark is thickest.',
    base: { hp: 130, armor: 20, move: 4.2 }, kinds: ['vanguard', 'vanguard2'],
    tips: 'Chain 3 basic attacks — the third is a heavy blow that staggers. Hold Bulwark to block, release to bash.',
  },
  ranger: {
    name: 'Ranger', weapon: 'bow', role: 'Mobile archer. Traps, frost and lightning.',
    lore: 'A tracker of the wilds who learned to shoot by lantern-light.',
    base: { hp: 100, armor: 8, move: 4.5 }, kinds: ['ranger', 'ranger2'],
    tips: 'Keep your distance. Frost Trap + Storm Arrow on Wet foes is devastating.',
  },
  arcanist: {
    name: 'Arcanist', weapon: 'staff', role: 'Elemental caster. Combines fire, frost and storm into reactions.',
    lore: 'A scholar of the Ember Hearts who learned the dark is just light waiting.',
    base: { hp: 90, armor: 5, move: 4.3 }, kinds: ['arcanist', 'arcanist2'],
    tips: 'Mix elements! Fire on frozen = MELT, Storm on burning = OVERLOAD, Frost on Wet = FREEZE.',
  },
};

// ---------- skills ----------
export const SKILLS = {
  // VANGUARD
  dash: { calling: 'vanguard', name: 'Rending Dash', lvl: 1, cost: 15, cd: 5, elem: 'phys', icon: 'dash', desc: 'Dash through enemies, slashing everything in your path for 160% damage. Invulnerable while dashing.',
    use(p, a) {
      const d = Math.min(4.2, Math.max(2.5, a.dist));
      const x0 = p.x, y0 = p.y;
      p.startDash(a.ax, a.ay, d, 0.18, () => {
        const set = new Set();
        lineHit(x0, y0, p.x, p.y, 0.9, p, p.hit(1.6, 'phys', { poise: 25, kb: 2, tag: 'skill', skill: 'dash' }), set);
        if (p.has('v_phoenix') && 0) {}
      });
      slash(p.x + a.ax * d / 2, p.y + a.ay * d / 2, Math.atan2(a.ay, a.ax), 1.2, 0.6, '#d8dce8', 0.2);
      sfx('swingHeavy');
      return 0.22;
    } },
  bulwark: { calling: 'vanguard', name: 'Bulwark', lvl: 2, cost: 10, cd: 6, elem: 'phys', icon: 'shield', hold: true, desc: 'Raise your shield, blocking all frontal attacks and reflecting projectiles. Release (or after 1.5s) to bash for 120% damage and heavy stagger. Blocking a blow empowers the bash.',
    use(p, a) { p.startBlock(a); return 0; } },
  whirl: { calling: 'vanguard', name: 'Whirlwind', lvl: 4, cost: 30, cd: 8, elem: 'phys', icon: 'whirl', desc: 'Spin for 1.6s, hitting all nearby enemies for 60% damage four times a second. You can move while spinning.',
    use(p, a) { p.startWhirl(); return 0; } },
  brand: { calling: 'vanguard', name: 'Emberbrand', lvl: 6, cost: 25, cd: 14, elem: 'fire', icon: 'brand', desc: 'Ignite your blade for 8s: attacks deal +60% as fire and burn. Releases a fire nova for 100% damage.',
    use(p, a) {
      p.buffs.brand = 8 + (p.has('v_brand') ? 4 : 0);
      const r = 2.2 * (p.has('v_brand') ? 1.5 : 1);
      areaHit(p.x, p.y, r, p, p.hit(1.0, 'fire', { kb: 3, poise: 15, tag: 'skill', skill: 'brand' }));
      flashCircle(p.x, p.y, r, '#ff8a3a', 0.3); ring(p.x, p.y, r, '#ffb03a', 0.4); embers(p.x, p.y, 16);
      sfx('fire'); camera.addShake(2);
      return 0.3;
    } },
  split: { calling: 'vanguard', name: 'Earthsplitter', lvl: 9, cost: 40, cd: 12, elem: 'phys', icon: 'split', desc: 'Leap to a target location and slam the ground for 300% damage in a wide area, sending out a shockwave. Massive stagger.',
    use(p, a) {
      const d = Math.min(5, a.dist);
      let tx = p.x + a.ax * d, ty = p.y + a.ay * d;
      [tx, ty] = G.level.findFree(tx, ty, 2);
      p.startLeap(tx, ty, 0.45, () => {
        const r = 2.5;
        areaHit(p.x, p.y, r, p, p.hit(3.0, p.has('v_whirlfire') ? 'fire' : 'phys', { poise: 80, kb: 6, heavy: true, tag: 'skill', skill: 'split' }));
        const dirs = p.has('v_split') ? [0, TAU / 3, -TAU / 3] : [0];
        for (const off of dirs) {
          const ang = Math.atan2(a.ay, a.ax) + off;
          const set = new Set();
          for (let i = 1; i <= 5; i++) {
            const sx = p.x + Math.cos(ang) * i * 1.1, sy = p.y + Math.sin(ang) * i * 1.1;
            setTimeoutG(i * 0.06, () => { areaHit(sx, sy, 0.9, p, p.hit(1.2, 'phys', { poise: 20, tag: 'skill' }), { set }); burst(sx, sy, 2, 5, ['#9b7b55', '#6b5a42', '#c8b890'], 3, 0.5); });
          }
        }
        flashCircle(p.x, p.y, r, '#e8d8b0', 0.25); ring(p.x, p.y, r + 0.5, '#e8d8b0', 0.4);
        burst(p.x, p.y, 2, 24, ['#9b7b55', '#6b5a42', '#c8b890'], 6, 0.7);
        camera.addShake(7); sfx('boom'); G.hitstop = Math.max(G.hitstop, 0.08);
      });
      telegraph({ type: 'circle', x: tx, y: ty, r: 2.5 }, 0.45, '#e8d8b0');
      return 0.6;
    } },
  // RANGER
  volley: { calling: 'ranger', name: 'Volley', lvl: 1, cost: 15, cd: 4, elem: 'phys', icon: 'volley', desc: 'Loose a fan of 5 arrows, each dealing 80% damage.',
    use(p, a) {
      const fire = () => {
        const n = p.has('r_volley') ? 7 : 5, spread = 0.9;
        const base = Math.atan2(a.ay, a.ax);
        for (let i = 0; i < n; i++) {
          const ang = base - spread / 2 + spread * i / (n - 1);
          shoot(p, p.x, p.y, ang, { speed: 15, range: 9, look: 'arrow', pierce: p.has('r_volley') ? 1 : 0, hit: p.hit(0.8, p.legend('rimestring') ? 'frost' : 'phys', { kb: 1.5, poise: 6, tag: 'skill', skill: 'volley' }) });
        }
        sfx('bow');
      };
      fire();
      if (p.legend('galeweaver')) setTimeoutG(0.25, fire);
      return 0.25;
    } },
  trap: { calling: 'ranger', name: 'Frost Trap', lvl: 2, cost: 15, cd: 6, elem: 'frost', icon: 'trap', desc: 'Toss a trap that arms after a moment. When an enemy steps on it, it explodes for 120% frost damage and freezes enemies.',
    use(p, a) {
      const d = Math.min(6, a.dist);
      const tx = p.x + a.ax * d, ty = p.y + a.ay * d;
      p.traps = (p.traps || []).filter((t) => t.life > 0);
      const max = p.has('r_traps') ? 3 : 2;
      while (p.traps.length >= max) { const t = p.traps.shift(); t.life = 0; }
      shoot(p, p.x, p.y, 0, { lob: true, tx, ty, lobDur: 0.35, look: 'orb', col: '#8ad8ff', trail: '#c8f0ff', onEnd: () => placeTrap(p, tx, ty) });
      sfx('bow');
      return 0.2;
    } },
  vault: { calling: 'ranger', name: 'Vault', lvl: 4, cost: 10, cd: 6, elem: 'phys', icon: 'vault', desc: 'Backflip away, dropping caltrops that slow enemies. Your next shot within 2s is a guaranteed critical hit.',
    use(p, a) {
      const r = p.has('r_caltrops') ? 2 : 1.4;
      zone(p.x, p.y, r, 4, p, { kind: 'poison', every: 0.5, tick: (e) => { e.st.slow = Math.max(e.st.slow || 0, 0.8); if (p.has('r_caltrops')) applyElem(e, 'frost', 1, {}); }, dps: p.stats.wd * 0.25, elem: 'phys' });
      p.startDash(-a.ax, -a.ay, 3.5, 0.25, null, true);
      p.forceCrit = true; p.buffs.vault = 2;
      sfx('dodge');
      return 0.25;
    } },
  storm: { calling: 'ranger', name: 'Storm Arrow', lvl: 6, cost: 25, cd: 7, elem: 'storm', icon: 'storm', desc: 'Fire a crackling arrow that pierces all enemies for 260% storm damage, then chains to 2 more foes.',
    use(p, a) {
      shoot(p, p.x, p.y, Math.atan2(a.ay, a.ax), { speed: 20, range: 14, look: 'bolt', col: '#c8a0ff', pierce: 99, chain: 2 + (p.has('r_charged') ? 2 : 0), light: 40, trail: '#c8a0ff', hit: p.hit(2.6, 'storm', { poise: 25, kb: 2, tag: 'skill', skill: 'storm' }) });
      sfx('zap'); camera.addShake(1.5);
      return 0.3;
    } },
  rain: { calling: 'ranger', name: 'Rain of Arrows', lvl: 9, cost: 40, cd: 14, elem: 'phys', icon: 'rain', desc: 'Darken the sky over a target area: arrows rain down for 3s, hitting everything inside for 35% damage every 0.3s.',
    use(p, a) {
      const d = Math.min(7, a.dist);
      const tx = p.x + a.ax * d, ty = p.y + a.ay * d, r = 2.8;
      const elem = p.has('r_tempest') ? 'storm' : 'phys';
      const z = zone(tx, ty, r, 3, p, { kind: 'light', every: 0.3, dps: p.stats.wd * 0.35 / 0.3 * p.dmgMult(elem, 'rain'), elem, noReact: false });
      z.tick2 = 0;
      const orig = z.tick;
      z.tick = (dt, f) => { orig(dt, f); for (let i = 0; i < 3; i++) { const ang = R() * TAU, rr = Math.sqrt(R()) * r; const x = tx + Math.cos(ang) * rr, y = ty + Math.sin(ang) * rr; particle(x, y, 40 + R() * 20, 0, 0, -120, elem === 'storm' ? '#c8a0ff' : '#e8e0c8', 0.35, { g: 0, drag: 0, size: 1 }); } };
      sfx('bow');
      return 0.3;
    } },
  // ARCANIST
  fireball: { calling: 'arcanist', name: 'Fireball', lvl: 1, cost: 18, cd: 2, elem: 'fire', icon: 'fireball', desc: 'Hurl a fireball that explodes for 180% fire damage in an area, igniting enemies.',
    use(p, a) {
      const big = p.legend('ninthsun') ? 1.5 : 1;
      const explode = (x, y, scale) => {
        const r = 1.6 * big * scale;
        areaHit(x, y, r, p, p.hit(1.8 * scale, 'fire', { kb: 3, poise: 18, tag: 'skill', skill: 'fireball' }));
        flashCircle(x, y, r, '#ff8a3a', 0.25); ring(x, y, r, '#ffb03a', 0.3); burst(x, y, 8, 14, ['#ffb03a', '#ff6a2a', '#fff0a0'], 5, 0.5);
        if (p.legend('ninthsun')) zone(x, y, r * 0.8, 3, p, { kind: 'fire', dps: p.stats.wd * 0.3 * p.dmgMult('fire'), elem: 'fire', light: 30, lightCol: '#ff7a2a' });
        sfx('fire', { x, y }); camera.addShake(2);
      };
      shoot(p, p.x, p.y, Math.atan2(a.ay, a.ax), { speed: 11, range: 9, look: 'fireball', size: big, col: '#ffb03a', trail: '#ff6a2a', light: 50, lightCol: '#ff8a3a', r: 0.25,
        hit: p.hit(0.3, 'fire', { tag: 'skill', noStatus: true }),
        onEnd: (pr) => {
          explode(pr.x, pr.y, 1);
          if (p.has('a_fireball')) for (let i = 0; i < 3; i++) { const ang = pr.ang + Math.PI + (i - 1) * 0.8; shoot(p, pr.x, pr.y, ang, { speed: 8, range: 2.5, look: 'fireball', size: 0.6, col: '#ffb03a', trail: '#ff6a2a', hit: p.hit(0.1, 'fire', { tag: 'skill', noStatus: true }), onEnd: (q) => explode(q.x, q.y, 0.5) }); }
        } });
      sfx('cast');
      return 0.3;
    } },
  nova: { calling: 'arcanist', name: 'Frost Nova', lvl: 2, cost: 20, cd: 7, elem: 'frost', icon: 'nova', desc: 'Blast frost around you for 100% damage, knocking enemies back and heavily chilling them.',
    use(p, a) { frostNova(p, p.x, p.y, 2.6, 1.0); return 0.3; } },
  blink: { calling: 'arcanist', name: 'Blink', lvl: 4, cost: 12, cd: 5, elem: 'storm', icon: 'blink', desc: 'Teleport up to 5 tiles. Leaves a crackling spark behind that shocks nearby foes for 80% storm damage.',
    use(p, a) {
      const d = Math.min(5, Math.max(2, a.dist));
      let tx = p.x, ty = p.y;
      for (let s = 0.25; s <= d; s += 0.25) { const nx = p.x + a.ax * s, ny = p.y + a.ay * s; if (!G.level.blocked(nx, ny, p.r)) { tx = nx; ty = ny; } }
      const ox = p.x, oy = p.y;
      areaHit(ox, oy, 1.8, p, p.hit(0.8, 'storm', { tag: 'skill', skill: 'blink', poise: 10 }));
      burst(ox, oy, 10, 14, ['#c8a0ff', '#ffffff'], 4, 0.4); beam(ox, oy, tx, ty, '#c8a0ff', 0.2, 12, 4);
      p.x = tx; p.y = ty; p.iframes = Math.max(p.iframes, 0.2);
      burst(tx, ty, 10, 14, ['#c8a0ff', '#ffffff'], 4, 0.4);
      if (p.has('a_iceblink')) frostNova(p, tx, ty, 2, 0.6);
      sfx('zap');
      return 0.12;
    } },
  chain: { calling: 'arcanist', name: 'Chain Lightning', lvl: 6, cost: 22, cd: 3, elem: 'storm', icon: 'chain', desc: 'Lightning arcs from you to the nearest foe, then chains 4 times, dealing 130% storm damage each.',
    use(p, a) {
      let from = { x: p.x, y: p.y }, hitSet = new Set();
      let target = nearest(p.x + a.ax * 2.5, p.y + a.ay * 2.5, 5, (e) => e.hittable && isFoe(p, e));
      const jumps = 5 + (p.has('a_lightning') ? 2 : 0);
      let i = 0;
      const step = () => {
        if (!target || i >= jumps) { if (i === 0) beam(p.x, p.y, p.x + a.ax * 5, p.y + a.ay * 5, '#c8a0ff', 0.2, 10, 8); return; }
        beam(from.x, from.y, target.x, target.y, '#c8a0ff', 0.2, 10, 7);
        hit(target, p.hit(1.3, 'storm', { tag: 'skill', skill: 'chain', poise: 10, src: p }));
        hitSet.add(target); from = target; i++;
        target = nearest(from.x, from.y, 5, (e) => e.hittable && isFoe(p, e) && !hitSet.has(e));
        setTimeoutG(0.06, step);
      };
      step();
      sfx('zap');
      return 0.25;
    } },
  meteor: { calling: 'arcanist', name: 'Meteor', lvl: 9, cost: 45, cd: 12, elem: 'fire', icon: 'meteor', desc: 'Call a meteor onto a target area. After 1s it crashes for 400% fire damage and leaves burning ground.',
    use(p, a) {
      const d = Math.min(7, a.dist);
      const tx = p.x + a.ax * d, ty = p.y + a.ay * d, r = p.has('a_meteor') ? 3.2 : 2.5;
      telegraph({ type: 'circle', x: tx, y: ty, r }, 1.0, '#ff8a3a');
      const m = addFx('air', 1.0, (ctx, t) => {
        const [sx, sy] = camera.toScreen(tx - 3 * (1 - t), ty - 3 * (1 - t), 160 * (1 - t));
        ellipse(ctx, sx, sy, 6, 6, '#c8402a'); ellipse(ctx, sx, sy, 4, 4, '#ffb03a'); ellipse(ctx, sx + 1, sy + 1, 2, 2, '#fff0a0');
        if (R() < 0.8) particle(tx - 3 * (1 - t), ty - 3 * (1 - t), 160 * (1 - t), 0, 0, 0, '#ff6a2a', 0.4, { float: true });
      }, { x: tx, y: ty, light: 40 });
      setTimeoutG(1.0, () => {
        areaHit(tx, ty, r, p, p.hit(4.0, 'fire', { kb: 6, poise: 60, heavy: true, tag: 'skill', skill: 'meteor' }));
        zone(tx, ty, r * 0.8, 4, p, { kind: 'fire', dps: p.stats.wd * 0.5 * p.dmgMult('fire'), elem: 'fire', light: 60, lightCol: '#ff7a2a' });
        flashCircle(tx, ty, r, '#ffb03a', 0.3); ring(tx, ty, r + 0.6, '#ff8a3a', 0.5); burst(tx, ty, 6, 30, ['#ffb03a', '#ff6a2a', '#fff0a0', '#5a4a4a'], 7, 0.8);
        camera.addShake(8); sfx('boom'); G.hitstop = Math.max(G.hitstop, 0.06);
      });
      sfx('cast');
      return 0.35;
    } },
};
export const CALLING_SKILLS = { vanguard: ['dash', 'bulwark', 'whirl', 'brand', 'split'], ranger: ['volley', 'trap', 'vault', 'storm', 'rain'], arcanist: ['fireball', 'nova', 'blink', 'chain', 'meteor'] };

function frostNova(p, x, y, r, mult) {
  areaHit(x, y, r, p, p.hit(mult, 'frost', { kb: 4, poise: 15, tag: 'skill', skill: 'nova', statusPower: p.has('a_nova') ? 3 : 2 }));
  ring(x, y, r, '#8ad8ff', 0.35); ring(x, y, r * 0.7, '#e8f8ff', 0.3); flashCircle(x, y, r, '#8ad8ff', 0.2);
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; particle(x, y, 4, Math.cos(a) * 7, Math.sin(a) * 7, 2, i % 2 ? '#e8f8ff' : '#8ad8ff', 0.4, { drag: 4 }); }
  sfx('frost');
}

function placeTrap(p, x, y) {
  const t = { x, y, life: 30, armed: 0.4 };
  p.traps.push(t);
  const fx = addFx('ground', 30, (ctx, tt, f) => {
    const [sx, sy] = camera.toScreen(x, y);
    const blink = t.armed > 0 || Math.floor(G.time * 3) % 2;
    ellipse(ctx, sx, sy, 5, 3, '#2a4a6a'); ellipse(ctx, sx, sy, 3, 2, blink ? '#8ad8ff' : '#e8f8ff');
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; rect(ctx, sx + Math.cos(a) * 5, sy + Math.sin(a) * 3, 1, 1, '#c8f0ff'); }
  }, {
    x, y, light: 18, lightCol: '#8ad8ff',
    tick: (dt, f) => {
      if (t.life <= 0) { f.life = 0; return; }
      t.life -= dt;
      if (t.armed > 0) { t.armed -= dt; return; }
      let trig = false;
      query(x, y, 0.7, (e) => { if (e.hittable && isFoe(p, e) && !e.flying) trig = true; });
      if (trig) {
        t.life = 0; f.life = 0;
        const r = 2.2;
        areaHit(x, y, r, p, p.hit(1.2, 'frost', { tag: 'skill', skill: 'trap', poise: 20, statusPower: 3, status: p.has('r_mark') ? { marked: 5 } : null }));
        ring(x, y, r, '#8ad8ff', 0.4); flashCircle(x, y, r, '#c8f0ff', 0.25);
        burst(x, y, 6, 20, ['#8ad8ff', '#e8f8ff', '#ffffff'], 5, 0.5);
        sfx('freeze'); camera.addShake(2);
      }
    },
  });
}

// scheduled callbacks on the game clock (pause-safe)
export const timers = [];
export function setTimeoutG(t, fn) { timers.push({ t: G.time + t, fn }); }
export function tickTimers() {
  for (let i = timers.length - 1; i >= 0; i--) if (G.time >= timers[i].t) { const f = timers[i].fn; timers.splice(i, 1); f(); }
}

// ---------- talents ----------
// 3 branches x 4 tiers per calling. Must take tiers in order within a branch.
export const TALENTS = {
  vanguard: [
    { name: 'Ember Knight', nodes: [
      { id: 'v_sear', name: 'Searing Edge', d: 'Basic attacks deal +10% damage. Your combo finisher ignites enemies.' },
      { id: 'v_brand', name: 'Undying Flame', d: 'Emberbrand lasts 4s longer and its nova is 50% larger.' },
      { id: 'v_whirlfire', name: 'Firestorm', d: 'Whirlwind leaves burning ground. Earthsplitter deals fire damage.' },
      { id: 'v_phoenix', name: 'Phoenix Heart', d: 'Once every 90s, lethal damage instead restores 40% life and erupts in flame.' }] },
    { name: 'Bulwark', nodes: [
      { id: 'v_iron', name: 'Iron Skin', d: '+20% maximum life.' },
      { id: 'v_dash2', name: 'Relentless', d: 'Rending Dash gains a second charge.' },
      { id: 'v_riposte', name: 'Riposte', d: 'Blocking an attack restores 25 focus and grants 3s of 40% damage reduction.' },
      { id: 'v_jugg', name: 'Juggernaut', d: '+50 armor. You cannot be knocked back.' }] },
    { name: 'Warden', nodes: [
      { id: 'v_light', name: 'Lantern Ward', d: 'Lantern Flare cooldown -30% and radius +30%.' },
      { id: 'v_leech', name: 'Bloodsworn', d: 'Heal for 3% of damage dealt.' },
      { id: 'v_exec', name: 'Executioner', d: '+40% damage to staggered enemies. +30% stagger power.' },
      { id: 'v_split', name: 'Worldbreaker', d: 'Earthsplitter sends shockwaves in three directions and its cooldown is reduced by 4s.' }] },
  ],
  ranger: [
    { name: 'Stormcaller', nodes: [
      { id: 'r_static', name: 'Static Fletching', d: 'Basic arrows have a 25% chance to shock.' },
      { id: 'r_charged', name: 'Forked Bolt', d: 'Storm Arrow chains 2 additional times.' },
      { id: 'r_tempest', name: 'Tempest', d: 'Rain of Arrows deals storm damage and can trigger reactions.' },
      { id: 'r_overload', name: 'Overcharge', d: 'Reactions you trigger deal 50% more damage.' }] },
    { name: 'Trapper', nodes: [
      { id: 'r_traps', name: 'Trapline', d: 'Up to 3 Frost Traps. Frost Trap cooldown -2s.' },
      { id: 'r_cryo', name: 'Cryo Tips', d: 'Chilled or frozen enemies take 30% more damage from your arrows.' },
      { id: 'r_caltrops', name: 'Rime Caltrops', d: 'Vault caltrops are larger and chill enemies.' },
      { id: 'r_mark', name: 'Hunter’s Mark', d: 'Enemies caught by Frost Trap take 25% more damage for 5s.' }] },
    { name: 'Fleetfoot', nodes: [
      { id: 'r_swift', name: 'Swiftness', d: '+12% movement speed.' },
      { id: 'r_volley', name: 'Broadhead Volley', d: 'Volley fires 7 arrows that pierce one enemy.' },
      { id: 'r_evasion', name: 'Evasion', d: 'Dodge gains an extra charge.' },
      { id: 'r_deadeye', name: 'Deadeye', d: '+10% critical chance and +30% critical damage.' }] },
  ],
  arcanist: [
    { name: 'Pyromancer', nodes: [
      { id: 'a_ignite', name: 'Ignite', d: 'Burning deals 50% more damage.' },
      { id: 'a_fireball', name: 'Cinder Split', d: 'Fireball bursts into 3 smaller fireballs.' },
      { id: 'a_meteor', name: 'Cataclysm', d: 'Meteor is larger and its cooldown is reduced by 4s.' },
      { id: 'a_combust', name: 'Combustion', d: 'Burning enemies explode on death for 60% fire damage.' }] },
    { name: 'Cryomancer', nodes: [
      { id: 'a_bite', name: 'Frostbite', d: '+20% frost damage. Frost hits apply an extra chill stack.' },
      { id: 'a_nova', name: 'Absolute Zero', d: 'Frost Nova freezes instantly and its cooldown is reduced by 2s.' },
      { id: 'a_shatter', name: 'Glass Cannon', d: 'Shatter reactions deal 40% more damage.' },
      { id: 'a_iceblink', name: 'Rimeblink', d: 'Blink releases a Frost Nova at your destination.' }] },
    { name: 'Stormweaver', nodes: [
      { id: 'a_arc', name: 'Arc Flux', d: 'Basic bolts chain to one additional enemy.' },
      { id: 'a_lightning', name: 'Storm Lord', d: 'Chain Lightning chains 2 additional times.' },
      { id: 'a_conduit', name: 'Conduit', d: 'Triggering a reaction restores 8 focus.' },
      { id: 'a_focus', name: 'Deep Focus', d: '+40 maximum focus and +2 focus per second.' }] },
  ],
};
export function talentById(calling, id) { for (const b of TALENTS[calling]) for (const n of b.nodes) if (n.id === id) return n; return null; }
