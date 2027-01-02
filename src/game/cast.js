// Turns game objects into instance matrices. One RigBatch per silhouette, rebuilt every frame.
import * as THREE from 'three/webgpu';
import { RigBatch } from '../gfx/materials.js';
import { soldierGeometry, BONES } from '../gfx/soldier.js';
import { armGeometry, ARMS } from '../gfx/arms.js';
import * as V from '../gfx/vehicles.js';
import { Kit } from '../gfx/kit.js';
import { PROPS } from '../gfx/props.js';

const RED = '#c4301f';
const YEL = '#f5c829';
// One colour per seat: the ring on the ground, the map arrow, the edge light.
export const TEAM = ['#ffd23f', '#5fd0ff', '#6fe8a8', '#ff8fc4'];
// Enemy cloth changes with the theatre so silhouettes stay darker than the ground they stand on.
const THEATRE = {
  coast: ['#3a4148', '#2f353b', '#23282c'], desert: ['#4a3c33', '#3b302a', '#2a2320'], night: ['#39434c', '#2d353d', '#1f262c'], field: ['#454238', '#38362f', '#282621'], snow: ['#5d666e', '#4a525a', '#2e353b'],
};
export function skins(th) {
  const [a, b, c] = THEATRE[th] ?? THEATRE.coast; const e = { accent: RED, accentGlow: 0.35, boots: '#171513' };
  return {
    player: { cloth: '#8c8560', cloth2: '#7b7553', vest: '#5a5e3e', helmet: '#8b8458', skin: '#b98560', accent: YEL, accentGlow: 0.5, helmetMark: 1, pack: 'ruck', pads: 1, visor: '#141a1c', bulk: 1.08, boots: '#3b2f25', gloves: '#3a3226' },
    player2: { cloth: '#6f8088', cloth2: '#5f6f77', vest: '#3f5058', helmet: '#647882', skin: '#8a5c40', accent: '#4fc6ff', accentGlow: 0.6, helmetMark: 1, pack: 'radio', pads: 1, visor: '#141a1c', bulk: 1.08, boots: '#2a2a2c', gloves: '#26282a' },
    player3: { cloth: '#6f7f62', cloth2: '#5f6e54', vest: '#35503f', helmet: '#62745a', skin: '#c9976f', accent: '#4fe08f', accentGlow: 0.6, helmetMark: 1, pack: 'ruck', pads: 1, visor: '#141a1c', bulk: 1.08, boots: '#33302a', gloves: '#262a24' },
    player4: { cloth: '#8a7478', cloth2: '#786468', vest: '#5a3f4a', helmet: '#80686e', skin: '#a06f4c', accent: '#ff7ab8', accentGlow: 0.6, helmetMark: 1, pack: 'radio', pads: 1, visor: '#141a1c', bulk: 1.08, boots: '#2c2628', gloves: '#2a2426' },
    squad: { cloth: '#7d7c58', cloth2: '#6d6c4c', vest: '#4c5236', helmet: '#767a50', skin: '#c08a64', accent: '#79c96a', accentGlow: 0.5, helmetMark: 1, pack: 'radio', bulk: 1, boots: '#3b2f25' },
    hostage: { cloth: '#c9803c', cloth2: '#b87234', vest: '#c9803c', skin: '#b98560', accent: '#e8d9b0', bulk: 0.92, boots: '#2a2522', gloves: '#b98560' },
    grunt: { ...e, cloth: a, cloth2: b, vest: c, helmet: b, mask: '#1b1c1d', visor: '#d8402a', visorGlow: 0.5 },
    rusher: { ...e, cloth: '#7a241a', cloth2: b, vest: '#2a1512', hood: RED, mask: '#141414', bulk: 1.16, pads: 1 },
    heavy: { ...e, cloth: c, cloth2: c, vest: '#474e55', helmet: '#50585f', faceplate: '#2a2e31', pads: 1, bulk: 1.42, pack: 'ammo', visor: '#ff4a2e', visorGlow: 2.2 },
    sniper: { ...e, cloth: th === 'snow' ? '#aeb7bd' : '#5b5a3c', cloth2: th === 'snow' ? '#98a2a9' : '#4a4a32', vest: c, hood: th === 'snow' ? '#c5cdd2' : '#55563a', cape: th === 'snow' ? '#dfe6ea' : '#6b6a45', visor: '#ff4a2e', visorGlow: 1.2 },
    shield: { ...e, cloth: a, cloth2: b, vest: '#1c1f22', helmet: '#1c1f22', faceplate: '#2c3338', pads: 1, bulk: 1.1 },
    grenadier: { ...e, cloth: th === 'snow' ? '#a8873a' : '#94742c', cloth2: '#5b4a24', vest: '#33302a', helmet: '#7d6426', mask: '#1b1c1d', pack: 'drum', visor: '#ffb43c', visorGlow: 1.2, bulk: 1.12, pads: 1 },
    rpg: { ...e, cloth: '#5f6f62', cloth2: '#4a574d', vest: '#2b302c', mask: '#c9c2ae', cap: '#c9c2ae', pack: 'rockets' },
    flamer: { ...e, cloth: '#b5662a', cloth2: '#8a4a20', vest: '#2a211b', helmet: '#3a2a1e', faceplate: '#1a1a1a', visor: '#ff9a2e', visorGlow: 1.8, pads: 1, bulk: 1.18, pack: 'tanks' },
    medic: { ...e, cloth: '#c9c4b2', cloth2: b, vest: '#8f8b7c', helmet: '#d8d2c0', mask: '#1b1c1d', accent: '#3fbf62', accentGlow: 0.8, pack: 'med', visor: '#7dff9a', visorGlow: 0.8 },
    officer: { ...e, cloth: '#1b1d21', cloth2: '#1b1d21', vest: '#1b1d21', cap: '#d8d2c0', bulk: 1.05, cape: '#a3241a', pack: 'radio' },
  };
}
// Each role's outline light: the colour you learn before you can make out the kit.
export const EDGE = { grunt: '#ff5a34', rusher: '#ff2a1a', heavy: '#b8c6d4', sniper: '#ff5fa8', shield: '#7fb4d8', grenadier: '#ffb42e', rpg: '#ffe9c0', flamer: '#ff8a1e', medic: '#6dff9a', officer: '#c48aff' };
const E = new THREE.Euler(), A = new THREE.Matrix4(), R = new THREE.Matrix4(), Bm = new THREE.Matrix4(), C = new THREE.Matrix4(), S = new THREE.Vector3();
const tr = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { E.set(rx, ry, rz, 'YXZ'); m.makeRotationFromEuler(E); m.setPosition(x, y, z); return m; };

export class Cast {
  constructor(scene, theatre, seats = 2) {
    this.b = {}; const sk = skins(theatre); for (let i = seats + 1; i <= 4; i++) delete sk['player' + i]; const add = (k, geo, bones, cap, opt) => (this.b[k] = new RigBatch(scene, geo, bones, cap, opt));
    const caps = { player: 2, player2: 1, player3: 1, player4: 1, squad: 8, hostage: 6, grunt: 80, rusher: 56, heavy: 12, sniper: 12, shield: 16, grenadier: 14, rpg: 14, flamer: 10, officer: 6, medic: 8 };
    for (const k in sk) { const seat = /^player(\d?)$/.exec(k), foe = !seat && !['squad', 'hostage'].includes(k); add('s_' + k, soldierGeometry(sk[k]), BONES, caps[k], { rim: foe ? EDGE[k] ?? '#ff5a3a' : { player2: '#7fd4ff', player3: '#9dffc8', player4: '#ffb3d8' }[k] ?? '#ffe9a8', rimBase: foe && k !== 'heavy' ? 0.03 : 0, rimK: foe ? (k === 'grunt' ? 1.1 : k === 'rusher' ? 1.15 : 0.85) : 0.32, xray: seat ? TEAM[(seat[1] || 1) - 1] : k === 'squad' ? '#79c96a' : null }); }
    for (const k in ARMS) add('a_' + k, armGeometry(k), 1, k === 'ak' ? 110 : k === 'shotgun' ? 70 : 40);
    const c = { coast: '#5b625c', desert: '#9a8460', night: '#454d52', field: '#5c5a44', snow: '#8a949a' }[theatre] ?? '#5b625c';
    const fv = { rim: '#ff5a3a', rimK: 0.4, rimFixed: true }; add('technical', V.technical(c), 7, 8, fv); add('tank', V.tank({ c, c2: '#3f433a' }), 4, 6, fv); add('ptank', V.tank({ c: '#7a7850', c2: '#66643f', acc: YEL }), 4, 2); add('heavy', V.tank({ c: '#4a4844', c2: '#38363a', heavy: 1 }), 4, 2, fv); add('apc', V.apc(c), 11, 5, fv);
    add('gunship', V.gunship({}), 4, 2, fv); add('cargo', V.gunship({ c: '#6d7050', c2: '#5a5d42', acc: YEL, cargo: 1 }), 4, 3); add('kami', V.drone('#ff3b2a', 0), 5, 24, fv); add('gun', V.drone('#ff3b2a', 1), 5, 16, fv); add('turret', V.turret({}), 3, 14, fv); add('sentry', V.turret({ c: '#7a7850', acc: YEL, small: 1 }), 3, 5); add('striker', V.striker(), 1, 3); this.b.striker.material.colorWrite = false; this.b.striker.material.depthWrite = false; add('truck', PROPS.truck.geo(), 1, 2); for (const q of ['box', 'flat', 'gun', 'eng']) add('rc_' + q, V.railcar(q), 1, 6); add('behemoth', V.behemoth(), 3, 1, fv);
    const k = new Kit(); k.cyl(0.16, 0.16, 0.9, 10, { c: '#4b5238', y: 0.1, axis: 'y' }); k.cyl(0.16, 0.0, 0.35, 10, { c: '#8a2f1c', y: -0.52, rx: Math.PI }); for (let i = 0; i < 4; i++) k.box(0.02, 0.26, 0.22, { c: '#33372a', x: Math.sin(i * 1.57) * 0.18, z: Math.cos(i * 1.57) * 0.18, y: 0.46, ry: i * 1.57 + 1.57 }); add('shell', k.build(), 1, 60);
    const d = new Kit(); d.box(1.2, 0.9, 1.2, { c: '#5a5e3e', y: 0.5 }); for (const s of [-1, 1]) d.box(0.14, 0.95, 1.24, { c: YEL, y: 0.5, x: s * 0.35 }); add('pod', d.build(), 1, 4);
    const pk = { med: ['#e8e4d8', '#c4301f'], plate: ['#4a565c', '#cfd8dc'], ammo: ['#565d3f', YEL], frag: ['#3d4a2c', '#e0b030'], intel: ['#c9a86a', '#2a2a2a'] };
    for (const t in pk) { const q = new Kit(), [c1, c2] = pk[t]; if (t === 'med') { q.box(0.6, 0.36, 0.46, { c: c1, y: 0.2 }); q.box(0.3, 0.02, 0.1, { c: c2, y: 0.39, e: 0.6, bevel: 0 }); q.box(0.1, 0.02, 0.3, { c: c2, y: 0.39, e: 0.6, bevel: 0 }); } else if (t === 'plate') { q.box(0.5, 0.62, 0.12, { c: c1, m: 0.6, r: 0.4, y: 0.34, rx: -0.5, tx: 0.7 }); q.box(0.34, 0.06, 0.13, { c: c2, y: 0.4, rx: -0.5, e: 0.3 }); } else if (t === 'ammo') { q.box(0.62, 0.36, 0.34, { c: c1, y: 0.2 }); q.box(0.64, 0.07, 0.36, { c: c2, y: 0.26, e: 0.3 }); for (let i = 0; i < 4; i++) q.cyl(0.04, 0.02, 0.24, 6, { c: '#d6a545', m: 0.7, r: 0.3, x: -0.2 + i * 0.13, y: 0.48 }); } else if (t === 'frag') { for (const x of [-0.13, 0.13]) { q.ball(0.13, 0.16, 0.13, 8, 6, { c: c1, x, y: 0.18 }); q.box(0.06, 0.12, 0.05, { c: c2, x, y: 0.36, e: 0.4 }); } } else { q.box(0.6, 0.12, 0.44, { c: c1, y: 0.1 }); q.box(0.4, 0.02, 0.2, { c: c2, y: 0.17, bevel: 0 }); } add('p_' + t, q.build(), 1, 24); }
    const post = new Kit(); post.box(0.9, 0.42, 0.6, { c: '#5a4a30', y: 0.22 }); for (const x of [-0.25, 0, 0.25]) post.cyl(0.1, 0.1, 0.7, 8, { c: '#c4301f', axis: 'z', x, y: 0.5 }); post.box(0.3, 0.2, 0.2, { c: '#1c1d1e', y: 0.68 }); post.box(0.09, 0.09, 0.05, { c: '#ff3020', e: 7, y: 0.7, z: 0.12 }); post.cyl(0.01, 0.01, 0.7, 4, { c: '#111', x: 0.1, y: 1.1 }); add('charge', post.build(), 1, 24);
    const dk = new Kit(); dk.box(2.75, 4.3, 0.34, { c: '#59605c', y: 2.25, r: 0.5, m: 0.5, bevel: 0.05, w: 0.8 }); for (const y of [0.9, 2.25, 3.6]) dk.box(2.6, 0.24, 0.14, { c: '#3f4542', y, z: 0.22, m: 0.5, r: 0.5 }); for (let i = 0; i < 5; i++) dk.box(0.24, 0.5, 0.04, { c: i % 2 ? '#1f1f1d' : '#d9a92c', x: -1.1 + i * 0.55, y: 0.4, z: 0.2, rz: 0.5, bevel: 0 }); add('mdoor', dk.build(), 1, 2);
  }
  begin() { for (const k in this.b) this.b[k].begin(); }
  end() { for (const k in this.b) this.b[k].end(); }
  soldier(skin, anim, flash, char, seed, dead = 0) { const b = this.b['s_' + skin], o = b.alloc(flash, char, seed, dead); if (o >= 0) anim.write(b.mats, o); }
  arm(id, m, flash = 0, spin = 0) { const b = this.b['a_' + id]; if (!b) return; const o = b.alloc(flash, 0, 1); if (o < 0) return; if (spin) { E.set(0, 0, spin, 'YXZ'); C.makeRotationFromEuler(E); Bm.multiplyMatrices(m, C).toArray(b.mats, o); } else m.toArray(b.mats, o); }
  one(key, x, y, z, rx = 0, ry = 0, rz = 0, s = 1, flash = 0, char = 0) { const b = this.b[key], o = b.alloc(flash, char, 2); if (o < 0) return; tr(A, x, y, z, rx, ry, rz); if (s !== 1) A.scale(S.set(s, s, s)); A.toArray(b.mats, o); }
  _root(v, y = 0) { return tr(R, v.x, v.y + y, v.z, v.pitch ?? 0, v.face, v.roll ?? 0); }
  _child(b, o, i, m) { Bm.multiplyMatrices(R, m).toArray(b.mats, o + i * 16); }
  technical(v) {
    const b = this.b.technical, o = b.alloc(v.flash * 0.3, v.char ?? 0, 1); if (o < 0) return; this._root(v).toArray(b.mats, o); const ty = v.tface - v.face; tr(A, 0, 1.75, -1.3, 0, ty, 0); this._child(b, o, 1, A); tr(C, 0, 0.32, -v.recoil * 0.12, 0, 0, 0); A.multiply(C); this._child(b, o, 2, A);
    V.technicalWheels.forEach(([x, y, z], i) => { tr(A, x, y, z, v.wheel, z > 0 ? (v.lean ?? 0) * 0.5 : 0, 0); this._child(b, o, 3 + i, A); });
  }
  apc(v) { const b = this.b.apc, o = b.alloc(v.flash * 0.3, v.char ?? 0, 1); if (o < 0) return; this._root(v).toArray(b.mats, o); tr(A, 0, 2.15, -0.2, 0, v.tface - v.face, 0); this._child(b, o, 1, A); tr(C, 0, 0.3, 0.3 - v.recoil * 0.25, 0, 0, 0); A.multiply(C); this._child(b, o, 2, A); V.apcWheels.forEach(([x, y, z], i) => { tr(A, x, y, z, v.wheel, 0, 0); this._child(b, o, 3 + i, A); }); }
  tank(v, mine) { const b = this.b[mine ? 'ptank' : v.heavy ? 'heavy' : 'tank'], s = v.heavy ? 1.28 : 1, o = b.alloc(v.flash * 0.3, v.char ?? 0, 1); if (o < 0) return; this._root(v).toArray(b.mats, o); tr(A, 0, 1.33 * s, 0, 0, v.tface - v.face, 0); this._child(b, o, 1, A); const T = Bm.copy(A).clone(); tr(C, 0, 0.36 * s, 1.2 * s - v.recoil * 0.42, 0, 0, 0); A.multiply(C); this._child(b, o, 2, A); tr(C, 0.45 * s, 0.95 * s, -0.2 * s, 0, 0, 0); T.multiply(C); this._child(b, o, 3, T); }
  gunship(v) { const b = this.b[v.cargo ? 'cargo' : 'gunship'], o = b.alloc(v.flash * 0.3, v.char ?? 0, 1); if (o < 0) return; this._root(v, v.alt).toArray(b.mats, o); tr(A, 0, v.cargo ? 2.25 : 1.55, 0, 0, v.rotor, 0); this._child(b, o, 1, A); tr(A, 0.16, 1.1, v.cargo ? -7.9 : -6.8, v.rotor * 1.4, 0, 0); this._child(b, o, 2, A); tr(A, 0, v.cargo ? -9 : -0.75, 3.3, 0.45, 0, 0); this._child(b, o, 3, A); }
  drone(v) { const b = this.b[v.kind], o = b.alloc(v.flash, 0, 1); if (o < 0) return; const sp = Math.hypot(v.vx, v.vz); tr(R, v.x, v.y + v.alt, v.z, Math.min(0.5, sp * 0.035), v.face, 0).scale(S.set(1.35, 1.35, 1.35)); R.toArray(b.mats, o); V.droneRotors.forEach(([x, y, z], i) => { tr(A, x, y, z, 0, v.t * 60 * (i % 3 ? 1 : -1), 0); this._child(b, o, 1 + i, A); }); }
  truck(v) { const b = this.b.truck, o = b.alloc(v.flash * 0.3, v.char ?? 0, 1); if (o >= 0) this._root(v).toArray(b.mats, o); }
  behemoth(v) { const b = this.b.behemoth, o = b.alloc(v.flash * 0.3, v.char ?? 0, 1); if (o < 0) return; tr(R, v.x, v.y, v.z, 0, v.face, 0).toArray(b.mats, o); tr(A, 0, 2.9, -4.4, -v.rack * 0.62, 0, 0); this._child(b, o, 1, A); tr(A, 0, 0, 0).scale(S.set(1, v.vent > 0.02 ? 1 : 0.9, 1)); if (v.vent <= 0.05) A.scale(S.set(0.86, 0.86, 0.86)); this._child(b, o, 2, A); }
  doors(v) { for (const s of [-1, 1]) this.one('mdoor', s * (1.38 + v.open * 2.5), v.y, v.front + 0.42, 0, 0, 0, 1, v.flash * 0.25, 0); }
  turret(v) { const mine = v.team === 0, b = this.b[mine ? 'sentry' : 'turret'], o = b.alloc(v.flash * 0.3, v.char ?? 0, 1); if (o < 0) return; tr(R, v.x, v.y, v.z, 0, 0, 0).toArray(b.mats, o); tr(A, 0, mine ? 0.55 : 0.62, 0, 0, v.tface, 0); this._child(b, o, 1, A); tr(C, 0, 0.3, 0.2 - v.recoil * 0.1, 0, 0, 0); A.multiply(C); this._child(b, o, 2, A); }
  dispose() { for (const k in this.b) this.b[k].dispose(); }
}
