// THE RANGE: every gun on a rack, every call free, and targets that get back up. Reached from the Armory, pays nothing.
import { rndS } from '../core/util.js';
import { rect, blob } from '../game/mission.js';
import { PRIMARIES, SPECIALS } from '../game/weapons.js';
import { GAUNTLET } from './endless.js';

const RACK = [...PRIMARIES, ...SPECIALS].map((id, i) => ({ id, x: -13.5 + i * 3, z: 7 }));
// role, x, z, sway
const TARGETS = [['grunt', -12, -3], ['rusher', -6, -3, 3], ['medic', 0, -4], ['shield', 7, -3], ['grunt', -14, -10, 4], ['grenadier', -7, -11], ['flamer', 1, -11], ['officer', 8, -11, 3], ['sniper', 14, -10], ['heavy', -10, -19], ['heavy', 0, -20, 3], ['rpg', 10, -19]];
export const RANGE = {
  ...GAUNTLET, id: 'range', gauntlet: false, range: true, title: 'FIRING RANGE', place: 'Behind the armory', clock: 'any time', theatre: 'coast', music: 'coast', par: 9e9, foes: [], start: [0, 11],
  brief: 'Every weapon on a rack, every call free, and nobody shoots back.',
  look: { ...GAUNTLET.look, sun: [-0.6, 0.62, 0.42], sunCol: '#ffe7c4', fog: ['#c3c6bb', 44, 116], exposure: 1.12 },
  level: { ...GAUNTLET.level, ground: { ...GAUNTLET.level.ground, splat: (c) => { rect(c, 0, -8, 40, 46, '#0f0'); rect(c, 0, 8, 38, 9, '#00f'); for (let i = 0; i < 20; i++) blob(c, -56 + ((i * 47) % 112), i % 2 ? 40 + (i % 9) : -48 + (i % 7), 9, '#f00'); } }, grass: { ...GAUNTLET.level.grass, density: (x, z) => (Math.abs(x) < 23 && z > -34 && z < 18 ? 0 : 0.8) } },
  map: { roads: [] }, objectives: [{ kind: 'custom', text: 'Firing range', check: (g) => g.waveText ?? '' }],
  build(w) {
    w.floor((k) => { for (const [z, c] of [[3.4, '#d9b52c'], [-3, '#d6d4c6'], [-11, '#d6d4c6'], [-20, '#d6d4c6']]) k.box(36, 0.02, 0.28, { c, y: 0.12, z, bevel: 0 }); for (const x of [-16.5, 16.5]) k.box(0.28, 0.02, 34, { c: '#d6d4c6', x, y: 0.115, z: -10, bevel: 0 }); for (const q of RACK) { k.box(1.7, 0.5, 0.8, { c: '#5b6148', x: q.x, y: 0.25, z: q.z, bevel: 0.04 }); k.box(1.8, 0.06, 0.9, { c: '#8a6c48', x: q.x, y: 0.53, z: q.z, bevel: 0.02 }); } });
    for (let i = 0; i < 13; i++) w.prop('hesco', -18 + i * 3, -27, 0); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) w.prop('hesco', s * 20, -24 + i * 4, 1.57); w.prop('container', -22, 13, 0.1); w.prop('truck', 22, 13, 0.4); w.prop('tentA', 0, 19, 0); w.prop('ammoBox', -16.5, 8, 0.3); w.prop('ammoBox', 16.5, 8, -0.3); for (const [x, z] of [[-3, -14], [4, -14], [12, -15]]) w.prop('sandbagL', x, z, 0); for (const [x, z] of [[-15, -21], [6, -21], [15, -5]]) { w.prop('barrel', x, z); w.prop('barrel', x + 0.9, z + 0.3); }
    for (let i = 0; i < 26; i++) w.prop(i % 3 ? 'pine' : 'oak', (i % 2 ? 1 : -1) * (27 + (i % 5) * 3), -36 + i * 2.6, i);
  },
  setup(g) {
    g.god = true; const hits = []; const on = g.onHit.bind(g); g.onHit = (u, d, i) => { hits.push([g.time, Math.min(d, 999)]); on(u, d, i); };
    for (const q of RACK) g.drops.add('gun', q.x, q.z + 1.15, { id: q.id, keep: 1, rack: 1 });
    const stand = ([role, x, z, sway]) => { const e = g.director.make(role, x + rndS(0.2), z, { state: 'fight', face: 0 }), u = e.update.bind(e), t0 = g.time + x; e.y0 = e.hp; e.drill = 1; e.update = (dt) => { e.fireT = 9; e.tellT = -1; e.burst = 0; e.nadeCd = 9; e.callT = 9; e.floorT = 0; u(dt); if (e.alive) { e.x = x + (sway ? Math.sin((g.time - t0) * 0.9) * sway : 0); e.z = z; } }; const die = e.die.bind(e); e.die = (i) => { if (!e.alive) return; die(i); g.after(2.2, () => stand([role, x, z, sway])); }; };
    TARGETS.forEach(stand); g.after(1.2, () => g.hud?.callout('RANGE IS HOT', 'Walk up to a rack to swap')); let said = 0;
    g.tick = () => { for (const p of g.players) { p.charge = 100; p.frags = p.maxFrags; if (p.guns[1]) p.guns[1].res = Math.max(p.guns[1].res, p.guns[1].w.ammo); } while (hits.length && hits[0][0] < g.time - 3) hits.shift(); const d = hits.reduce((a, q) => a + q[1], 0) / 3; if (g.time - said > 0.2) { said = g.time; g.waveText = `${Math.round(d)} damage a second`; } if (g.director.queue.length) g.director.queue.length = 0; };
  },
};
