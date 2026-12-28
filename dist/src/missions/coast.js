// OP 1: FIRST LIGHT. Dawn landing, bunkers, birch woods, a village, three AA guns, and a hot landing zone.
import * as THREE from 'three/webgpu';
import { makeNoise, mulberry, rnd, rndS } from '../core/util.js';
import { hills, road, blob, rect, scatter } from '../game/mission.js';
import { houseKit } from '../gfx/props.js';
import { Apc } from '../game/armor.js';
import { waterMesh } from '../gfx/water.js';

const n = makeNoise(41), B = [-40, -90, 40, 82], base = hills(n, [-44, -94, 44, 200], 0.2);
const path = [[0, 82], [-3, 60], [4, 44], [-6, 24], [2, 4], [0, -18], [0, -48], [6, -76]];
const H = (x, z) => { let h = base(x, z); if (z > 62) h -= Math.min(1, (z - 66 + (n.fbm(x * 0.13, z * 0.13, 3) - 0.5) * 11) / 16) * 1.15 * Math.min(1, (z - 62) / 5); if (z > 82) h -= Math.min(1, (z - 82) / 10) * 1.6; const ridge = Math.exp(-(((z - 47) / 4.5) ** 2)); const gap = Math.min(1, Math.min(Math.abs(x - 4), Math.abs(x + 22), Math.abs(x - 26)) / 6); return h + ridge * gap * 0.95; };
export const coast = {
  id: 'coast', num: 1, title: 'FIRST LIGHT', place: 'Grey Shore, 54th parallel', clock: '05:42', theatre: 'coast', music: 'coast',
  brief: 'Nobody has a beachhead until somebody has this one. Take the shore bunkers, push through the village, and kill the three guns keeping our aircraft out. A bird will meet you at the far field if there is still a sky for it.',
  outro: 'The beach is ours. Everyone else can stop getting wet.', par: 210, intel: 2,
  side: { kind: 'kill', text: 'Kill the signals officer, east yard', at: [33, -30], guard: ['officer', 'grunt', 'grunt', 'grunt'], line: 'Their signals man is in the yard east of the village. If you happen to be passing.', prize: 'launcher' },
  bet: { text: 'Five danger-close kills', now: (g) => Math.min(5, g.stats.dc) + ' of 5', won: (g) => g.stats.dc >= 5 },
  foes: ['grunt', 'rusher', 'grenadier', 'heavy', 'sniper', 'kami'],
  look: { rim: 1.25, cloud: 0.75, sun: [-0.72, 0.42, 0.42], sunCol: '#ffb877', sunI: 5.6, sky: '#8fb0cf', bounce: '#6b5a46', fill: 1.9, envI: 0.8, fog: ['#c9b6a6', 38, 105], exposure: 1.42, tintLo: '#e3ecff', tintHi: '#fff3e2', sat: 1.12, dust: '#b39a76', grime: '#6e5b42', weather: 'motes', wind: [0.9, -0.3], windAmt: 0.7, bloom: 0.4 },
  level: { size: 200, bounds: B, printCol: '#4a3a28', printA: 0.35, trackA: 0.5,
    ground: { size: 200, height: H, layers: [{ id: 1, tint: '#94a15c', scale: 4.5 }, { id: 2, tint: '#ecd3a6', scale: 6 }, { id: 0, tint: '#b8966a', scale: 4 }, { id: 3, tint: '#9a958b', scale: 3 }],
      splat: (c) => { const g = c.createLinearGradient(0, 40, 0, 54); g.addColorStop(0, '#000'); g.addColorStop(1, '#f00'); c.fillStyle = g; c.fillRect(-100, 40, 200, 60); road(c, path.slice(1), 5, '#0f0'); road(c, [[-34, -22], [-12, -20], [12, -22], [36, -18]], 4, '#0f0'); for (const [x, z, r] of [[-22, -70, 9], [0, -62, 9], [24, -70, 9], [8, -78, 13], [-24, 33, 6], [22, 33, 6], [14, 12, 5], [-16, 6, 6]]) blob(c, x, z, r, '#0f0'); rect(c, 0, -30, 26, 12, '#00f'); } },
    grass: { count: 26000, density: (x, z) => (z > 45 ? (z < 50 ? 0.25 : 0) : Math.min(...path.map(([a, b], i) => (i ? seg(x, z, path[i - 1], path[i]) : 9))) < 2.6 ? 0.02 : Math.abs(x) < 13 && Math.abs(z + 30) < 6 ? 0.03 : 0.25 + 0.75 * n(x * 0.12, z * 0.12)), color: '#8a9350', color2: '#c2b468', h: 0.52 } },
  start: [0, 76],
  map: { names: [['Landing beach', 0, 70], ['Shore bunkers', 26, 38], ['Village', -34, -18], ['Gun line', 30, -56], ['Landing field', 24, -84]], roads: [path.slice(1), [[-34, -22], [-12, -20], [12, -22], [36, -18]]], sea: 80 },
  build(w, g) {
    const r = mulberry(7); w.meshes.push(waterMesh(w.scene, 200, 66, 0, 101, -0.72, '#2f5b66', '#e6dcc8', 74.6)); w.solid(0, 86, 100, 6, 0, 1, { low: 1, water: 1 });
    w.prop('landing', -0.5, 83.5, Math.PI, { nohit: 1, y: 0.95 }); w.prop('landing', -24, 84, Math.PI + 0.1, { y: 0.95 }); w.prop('landing', 23, 84.5, Math.PI - 0.12, { y: 0.95 });
    for (const [x, z] of [[-12, 70], [-6, 66], [8, 70], [14, 65], [-20, 66], [20, 71], [-28, 70], [30, 66], [2, 62], [-15, 60], [25, 60], [-33, 61]]) w.prop('hedgehog', x + r() * 2, z, r() * 6);
    for (const x of [-32, -13, 14, 34]) w.prop('wire', x, 54, 0); w.line('wire', -30, 56, -16, 55, 3.2); w.line('wire', 12, 55, 22, 56, 3.2);
    for (const [x, z, a] of [[-7, 58, 0.1], [7, 57, -0.2], [-20, 58, 0], [20, 59, 0.1]]) w.prop('sandbag', x, z, a); for (const [x, z] of [[-3, 68], [10, 62], [-10, 63]]) w.prop('rockS', x, z, r() * 6);
    // cover either side of a clear lane up the middle: broken walls, no two alike; the title scene keeps its own staging
    if (!g?.demo) { for (const [t, x, z, a] of [['sandbagL', -6.6, 72.2, 0.12], ['sandbag', 6.4, 71.2, -0.35], ['sandbag', -5.2, 63.6, 0.3], ['sandbagL', 6.6, 64.4, -0.18], ['sandbag', -15.6, 64.8, 0.5], ['crateBig', 13.4, 67.6, 0.4], ['crate', 12, 67, 1.1], ['truckWreck', -17.5, 71, 1.2]]) w.prop(t, x, z, a); for (const [x, z] of [[17.5, 63.5], [-24, 64]]) w.prop('rockM', x, z, x); }
    w.prop('bunker', -17, 41, 0, {}); w.prop('bunker', 17, 41, 0, {}); w.line('sandbagL', -12, 44, -4, 45, 4.4); w.line('sandbagL', 8, 45, 13, 44, 4.4); w.line('sandbagL', -34, 44, -22, 44, 4.4); w.line('sandbagL', 22, 44, 36, 44, 4.4);
    for (const [x, z] of [[-13, 37], [13, 37], [-9, 39], [22, 37]]) w.prop('crate', x, z, r()); w.prop('barrel', -21, 37); w.prop('barrel', -21.8, 37.8); w.prop('barrel', 11, 39); w.prop('tentA', -27, 32, 0.2); w.prop('tentA', 27, 31, -0.3); w.prop('crateBig', 21, 30, 0.3); w.prop('barrel', 24, 28); w.prop('barrel', 24.8, 28.7);
    const avoid = (x, z) => Math.min(...path.map((p, i) => (i ? seg(x, z, path[i - 1], p) : 9))) < 3.6; scatter(w, r, ['oak', 'oak', 'pine'], 34, [-40, -12, 40, 27], { avoid, gap: 2.6, s0: 0.8, s1: 0.5 }); scatter(w, r, ['rockM', 'rockS'], 12, [-38, -12, 38, 28], { avoid, gap: 2 }); scatter(w, r, 'bush', 40, [-40, -88, 40, 40], { avoid, gap: 0.8 }); w.line('wallLow', -14, 14, -2, 13, 3.1, { gaps: [2] }); w.line('wallLow', 5, 13, 17, 15, 3.1); w.prop('hay', 10, 8, 0.4); w.prop('hay', 12, 7, 0.4); w.prop('hay', -14, 2, 1);
    for (const [x, z, a] of [[-9, 24, 0.3], [10, 21, -0.4], [-4, 7, 0], [13, 1, 0.5]]) w.prop('foxhole', x, z, a); w.prop('truckWreck', 5, 26, 0.7); w.prop('wreck', -8, 10, 2.1); w.line('wire', -20, 18, -9, 17, 3.2); w.line('sandbagL', 6, 6, 15, 5, 4.4); w.line('sandbagL', -18, 5, -9, 6, 4.4); for (const [x, z] of [[8, 24], [-12, 21], [-11, 8], [11, 3]]) { w.prop('crate', x, z, r()); w.prop('barrel', x + 1, z + 0.4); }
    // village around a square
    const hs = [[-24, -26, 8, 6.5, 0.05], [-11, -14, 7, 6, -0.1], [12, -14, 7.5, 6, 0.08], [25, -27, 8, 7, -0.06], [-20, -40, 7, 7, 0.1], [20, -41, 8, 6.5, -0.05], [-33, -34, 6, 7, 0], [34, -12, 6, 7, 0]]; hs.forEach(([x, z, a, b, q], i) => w.building(houseKit, { w: a, d: b, h: 3.2, wall: ['#d6cbb4', '#c4b79d', '#b9c0ba'][i % 3], trim: '#8a7f6c', door: ['#5b7a80', '#8a4a36', '#566b45'][i % 3], roof: i % 3 === 2 ? 'wood' : 'tile', seed: i + 3 }, x, z, q));
    w.prop('well', 0, -30); w.line('wallBrick', -14, -22, -14, -34, 3, { gaps: [1] }); w.line('wallBrick', 14, -34, 14, -22, 3, { gaps: [2] }); w.prop('car', 7, -24, 0.7); w.prop('truck', -8, -38, 1.7); for (const [x, z, a] of [[-5, -25, 0.2], [6, -35, 1.4], [-9, -31, 1.5], [4, -18, 0]]) w.prop('sandbag', x, z, a); w.prop('barrel', 9, -39); w.prop('barrel', 9.8, -38.4); w.prop('crate', -12, -37); w.prop('crate', -11, -38, 0.4); for (const [x, z] of [[-4, -45], [4, -10]]) w.prop('lamp', x, z, r() * 6);
    // gun line
    for (const [x, z] of [[-22, -68], [0, -60], [24, -68]]) { w.prop('aagun', x, z, Math.PI + r() * 0.6, { tag: 'aa' }); for (let i = 0; i < 5; i++) { const a = 0.6 + i * 1.05; w.prop('sandbag', x + Math.sin(a) * 3.7, z + Math.cos(a) * 3.7, a); } w.prop('crate', x + 2, z - 2.2, r()); w.prop('ammoBox', x - 2, z - 1.4, r()); }
    w.line('hesco', -36, -52, -14, -51, 3.3, { gaps: [3] }); w.line('hesco', 14, -51, 36, -52, 3.3, { gaps: [2] }); w.prop('generator', -10, -66, 0.4); w.prop('tentA', 12, -84, 1.5); w.prop('tower', -34, -60); w.prop('tower', 35, -60); scatter(w, r, 'pine', 16, [-40, -90, 40, -76], { avoid: (x, z) => Math.hypot(x - 8, z + 77) < 13, gap: 2.4 }); scatter(w, r, ['pine', 'oak'], 40, [-54, -90, 54, 40], { out: 1, avoid: (x) => Math.abs(x) < 42, gap: 2.4, s0: 1, s1: 0.5 }); scatter(w, r, 'rockL', 14, [-52, -100, 52, 44], { out: 1, avoid: (x, z) => Math.abs(x) < 43 && z > -92, gap: 2 });
  },
  setup(g, m) {
    g.tokenBonus = -4; g.after(12, () => { g.tokenBonus = -2; }); g.after(26, () => { g.tokenBonus = 0; }); // the first volley comes staggered
    const D = g.director; D.make('turret', -17, 44.2, { tag: 'nest', face: 0 }); D.make('turret', 17, 44.2, { tag: 'nest', face: 0 });
    m.squad(['grunt', 'grunt'], -8, 47, { state: 'fight', face: 0, spread: 3 }); m.squad(['grunt', 'grunt'], 10, 47, { state: 'fight', face: 0, spread: 3 });
    m.squad(['grunt', 'grunt'], -9, 24, { spread: 1.5 }); m.squad(['grunt', 'sniper'], 13, 1, { spread: 2 }); m.gate(28, () => { D.wave(['rusher', 'rusher', 'grunt', 'grunt', 'grenadier'], 2, 8, 12, { angle: 3.14, arc: 1.1 }); g.radio('OVERLORD', 'Hedge line, both sides of the track. They let you walk into it.'); });
    m.gate(66, () => { g.radio('OVERLORD', 'Move with intent. Bunkers are watching the waterline, use the steel.'); D.wave(['grunt', 'rusher'], 2, 40, 6); }); m.gate(50, () => D.wave(['rusher', 'rusher', 'grunt'], 0, 34, 6));
    m.squad(['grunt', 'grunt', 'grenadier'], -20, 32, { spread: 3 }); m.squad(['grunt', 'heavy'], 20, 33, { spread: 3 }); m.squad(['grunt', 'grunt', 'grunt'], 0, 20, { patrol: [[-6, 24], [8, 8], [-4, 2]] }); m.squad(['sniper'], 22, 4, { face: 0 }); m.squad(['grunt', 'rusher', 'rusher'], -14, 4, { spread: 3 }); m.gate(10, () => D.wave(['kami', 'kami'], 0, -4, 10));
    m.squad(['grunt', 'grunt', 'shield'], 0, -28, { spread: 4, face: 0 }); m.squad(['grenadier', 'grunt'], -18, -33, { spread: 2.5 }); m.squad(['grunt', 'officer', 'grunt'], 8, -40, { spread: 3 }); m.squad(['sniper'], 30, -37); m.gate(-16, () => { D.wave(['rusher', 'rusher', 'grunt', 'grunt'], 0, -40, 9); g.radio('OVERLORD', 'Village is occupied. The residents left. The garrison did not.'); });
    m.squad(['grunt', 'grunt', 'heavy'], -22, -72, { spread: 4 }); m.squad(['grunt', 'grenadier', 'grunt'], 24, -72, { spread: 4 }); m.squad(['grunt', 'shield', 'grunt'], 0, -65, { spread: 4 }); m.gate(-50, () => D.wave(['rusher', 'rusher', 'kami', 'kami'], 0, -70, 12)); g.drops.add('intel', -33, -28.5, { keep: 1 }); g.drops.add('intel', 32, 26, { keep: 1 }); g.drops.add('gun', 0, 50, { id: 'launcher', keep: 1 }); g.drops.add('med', 0, 36, { keep: 1 }); g.drops.add('plate', 5, -8, { keep: 1 }); g.drops.add('gun', -11, -30, { id: 'rocket', keep: 1 }); g.drops.add('med', 2, -47, { keep: 1 });
  },
  objectives: [
    { kind: 'kill', tag: 'nest', pin: [[-17, 41], [17, 41]], text: 'Silence the shore bunkers', sub: 'Get close, flank, or put a frag through the slit', radio: [['OVERLORD', 'Spade, you are on the beach. Two machine guns ahead. Mortars are already laid on, call them when you like.']], checkpoint: [2, 36] },
    { kind: 'reach', at: [0, -6], r: 4.5, text: 'Push inland to the village', radio: [['OVERLORD', 'Good effect on the bunkers. Follow the cart track north.']], checkpoint: [0, -6] },
    { kind: 'destroy', tag: 'aa', text: 'Destroy the anti-air guns', sub: 'Frags, rockets or patience', radio: [['RAPIER', 'We are stacked up out here, Spade. Those three guns are the only reason.']], checkpoint: [2, -56] },
    { kind: 'kill', tag: 'counter', text: 'Break the counter-attack', sub: 'They want the village back. Hold it or lose the way home', pin: [[0, -30]], radio: [['OVERLORD', 'Guns are down, but there is a carrier coming up the cart track behind you. Turn around.']], checkpoint: [2, -48],
      onStart: (g) => { const a = new Apc(g, 1, 12, { tag: 'counter', face: Math.PI, troops: 5 }); a.route = [[0, -4], [0, -20]]; g.director.wave(['grunt', 'grunt', 'rusher', 'rusher', 'grenadier', 'heavy'], 0, -14, 9, { angle: 0, arc: 1, tag: 'counter' }); g.after(11, () => !g.over && g.runner.obj?.tag === 'counter' && g.director.wave(['rusher', 'rusher', 'shield', 'grunt'], 0, -30, 20, { angle: 1.57, tag: 'counter' })); g.drops.add('gun', 3, -46, { id: 'rocket', keep: 1 }); g.drops.add('plate', -2, -46, { keep: 1 }); } },
    { kind: 'hold', at: [8, -77], r: 9, time: 55, text: 'Hold the landing zone', radio: [['MULE', 'Inbound, one minute. Keep the field warm for me.']], waves: [{ t: 1, types: ['grunt', 'grunt', 'grunt', 'rusher', 'rusher'] }, { t: 10, types: ['rusher', 'rusher', 'shield', 'grunt', 'grunt', 'medic'] }, { t: 17, types: ['kami', 'kami', 'kami', 'grunt', 'grunt'] }, { t: 22, types: ['technical'], r: 26, radio: ['OVERLORD', 'Vehicle on the track. That is a gun truck.'] }, { t: 30, types: ['grunt', 'grunt', 'grenadier', 'heavy', 'grunt', 'rusher'] }, { t: 41, types: ['kami', 'kami', 'kami', 'rusher', 'rusher', 'rusher', 'rusher', 'shield'], radio: ['MULE', 'I can see the field. I can see everybody on it.'] }], tick: relocate, checkpoint: [-20, -64] },
    { kind: 'reach', map: [], at: [-20, -64], r: 4, text: 'Get aboard', radio: [['MULE', 'Skids down. Anyone not a tree, get in.']] },
  ],
};
// Halfway through the wait the field gets ranged in. The bird goes somewhere else, and so do you.
function relocate(g, m) {
  const o = m.obj, B = [-20, -64]; if (!o.moved && o.left < 33) {
    o.moved = 1; o.at = B; g.checkpoint = [...B]; g.audio.ui('alarm', 0.6); g.hud?.callout('LANDING ZONE BLOWN', 'New one is west. Go.'); g.radio('OVERLORD', 'They have that field ranged in. Move, Spade. West clearing, green side of the road.'); g.after(3.4, () => g.radio('MULE', 'West clearing. I was not attached to the other one.'));
    for (const q of [...g.world.obs]) if ((q.hp !== Infinity || q.type === 'burntBox') && !q.house && q.tag !== 'sideprop' && Math.hypot(q.x - B[0], q.z - B[1]) < 5.5) g.world.destroy(q, 0.3, 1);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 13; g.after(1.4 + i * 0.13, () => g.support.incoming(8 + Math.sin(a) * r, -77 + Math.cos(a) * r, { r: 2.6, dmg: 45, t: 1.7, team: 1 })); } g.director.wave(['rusher', 'rusher', 'grunt', 'grunt', 'shield'], -6, -70, 12);
  }
  if (o.moved && !o.bird && o.left < 13) { o.bird = 1; g.support.flight({ x: B[0], z: B[1], leave: () => g.over && g.win }); }
}
function seg(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
export { seg };
