// Draws a World with the Renderer: camera, props, entities, FX, particles, lights, floaters.
import { Renderer, type Env } from './gl';
import type { World } from '../sim/world';
import { daylight } from '../sim/world';
import { Ent, K, PS, AS, type Ev } from '../sim/ent';
import { propInfo } from '../sim/props';
import { projX, projY, U, ZH, clamp, TAU, hash2, unproject } from '../sim/util';
import { POI } from '../sim/map';
import { RARITY_COL } from '../sim/items';
import { ELITE_NAMES } from '../sim/enemies';
import atlasJson from '../gen/atlas.json';

interface AnimMeta { n: number; fps: number; loop: boolean; f: number[]; anchors: Record<string, number[]> }
interface ModelMeta { dirs: number; dq: number; shadow?: number; anims: Record<string, AnimMeta> }
export const ATLAS = atlasJson as unknown as { page: number; pages: number; models: Record<string, ModelMeta> };

const GLYPHS: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'], '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'], '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  'x': ['00000', '10001', '01010', '00100', '01010', '10001', '00000'], 'z': ['00000', '11111', '00010', '00100', '01000', '11111', '00000'],
  'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], 'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'], 'C': ['01110', '10001', '10000', '10000', '10000', '10001', '01110'], 'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'], 'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], 'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'], 'G': ['01110', '10001', '10000', '10111', '10001', '10001', '01111'], 'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'], 'I': ['01110', '00100', '00100', '00100', '00100', '00100', '01110'], 'J': ['00111', '00010', '00010', '00010', '00010', '10010', '01100'], 'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'], 'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'], 'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], 'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'], 'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], 'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'], 'Q': ['01110', '10001', '10001', '10001', '10101', '10010', '01101'], 'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'], 'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], 'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'], 'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'], 'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'], 'W': ['10001', '10001', '10001', '10101', '10101', '11011', '10001'], 'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'], 'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'], 'Z': ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
};
const GKEYS = Object.keys(GLYPHS);
export function makeFontCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 512; c.height = 16; const g = c.getContext('2d')!; const im = g.createImageData(512, 16);
  GKEYS.forEach((k, gi) => {
    const rows = GLYPHS[k]; const bx = gi * 8 + 1, by = 1;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (rows[y][x] === '1') {
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const o = ((by + y + oy) * 512 + bx + x + ox) * 4; im.data[o + 1] = 255; im.data[o + 3] = 255; }
    }
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (rows[y][x] === '1') { const o = ((by + y) * 512 + bx + x) * 4; im.data[o] = 255; im.data[o + 3] = 255; }
  });
  g.putImageData(im, 0, 0); return c;
}

const MAXP = 1800;
type RGB = [number, number, number];
const C: Record<string, RGB> = {
  white: [1, 0.98, 0.9], sand: [0.82, 0.74, 0.55], dust: [0.7, 0.64, 0.5], water: [0.6, 0.86, 0.86], foam: [0.9, 0.97, 0.95], blood: [0.75, 0.2, 0.25], shell: [0.8, 0.35, 0.25],
  fire: [1, 0.62, 0.2], fire2: [1, 0.86, 0.4], ember: [1, 0.35, 0.12], poison: [0.5, 0.85, 0.35], glim: [0.4, 0.95, 0.85], spark: [1, 0.95, 0.6], gold: [1, 0.82, 0.3], ink: [0.1, 0.1, 0.18],
  smoke: [0.25, 0.24, 0.28], wood: [0.5, 0.36, 0.22], red: [1, 0.3, 0.25], shock: [0.75, 0.9, 1], heal: [0.5, 1, 0.55], xp: [0.6, 0.95, 0.95], bloom: [0.55, 0.3, 0.7],
};

interface Floater { x: number; y: number; z: number; text: string; t: number; life: number; col: RGB; scale: number; vx: number }
interface Fx { type: string; x: number; y: number; t: number; life: number; a: number; b: number; c: number; col: RGB; id?: number; x2?: number; y2?: number }

/** ground-ring colour per player seat (matches the coats: yellow, red, teal, white) */
const PLAYER_RING: RGB[] = [[1, 0.82, 0.25], [0.95, 0.35, 0.3], [0.35, 0.85, 0.78], [0.92, 0.92, 0.88]];
export class View {
  cam = { x: 0, y: 0 }; camInit = false;
  shake = 0; shakeDX = 0; shakeDY = 0; kickX = 0; kickY = 0;
  flash = 0; flashCol: RGB = [1, 1, 1]; hurtVig = 0;
  // particles (struct of arrays)
  pn = 0; px = new Float32Array(MAXP); py = new Float32Array(MAXP); pz = new Float32Array(MAXP); pvx = new Float32Array(MAXP); pvy = new Float32Array(MAXP); pvz = new Float32Array(MAXP);
  pl = new Float32Array(MAXP); pml = new Float32Array(MAXP); pr = new Float32Array(MAXP); pg = new Float32Array(MAXP); pb = new Float32Array(MAXP); ps = new Float32Array(MAXP); pgrav = new Float32Array(MAXP); padd = new Uint8Array(MAXP);
  floaters: Floater[] = []; fx: Fx[] = [];
  time = 0; shakeScale = 1; flashScale = 1;
  beamAng = 0;
  focus: Ent[] = [];
  attract: { x: number; y: number } | null = null; cineFocus = 0;
  /** the opening vignette: the false light on a storm night, whatever the world clock says */
  introScene: { x: number; y: number; rain: number } | null = null;
  lastZone: any = null;
  lastDraw = { sprites: 0 };
  fishSt = new Map<number, string>();
  constructor(public r: Renderer) {}

  // ------------------------------------------------------------ helpers
  part(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, col: RGB, size = 1, grav = 9, add = 0) {
    if (this.pn >= MAXP) return; const i = this.pn++;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.pvx[i] = vx; this.pvy[i] = vy; this.pvz[i] = vz; this.pl[i] = life; this.pml[i] = life;
    this.pr[i] = col[0]; this.pg[i] = col[1]; this.pb[i] = col[2]; this.ps[i] = size; this.pgrav[i] = grav; this.padd[i] = add;
  }
  burst(x: number, y: number, z: number, n: number, col: RGB, sp = 3, up = 3, life = 0.5, size = 1, grav = 12, add = 0) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = sp * (0.3 + Math.random() * 0.7); this.part(x, y, z, Math.cos(a) * s, Math.sin(a) * s, up * (0.4 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), col, size, grav, add); }
  }
  float(x: number, y: number, z: number, text: string, col: RGB, scale = 1, life = 0.8) { if (this.floaters.length < 80) this.floaters.push({ x, y, z, text, t: 0, life, col, scale, vx: (Math.random() - 0.5) * 0.8 }); }
  addFx(type: string, x: number, y: number, life: number, a = 0, b = 0, c = 0, col: RGB = C.white, id?: number) { if (this.fx.length < 120) this.fx.push({ type, x, y, t: 0, life, a, b, c, col, id }); }
  addShake(a: number) { this.shake = Math.min(1, this.shake + a * this.shakeScale); }

  /** world → CSS pixel position (for DOM overlays) */
  toScreen(x: number, y: number, z: number, out: { x: number; y: number }) {
    const r = this.r; const dpr = r.canvas.width / r.canvas.clientWidth || 1;
    out.x = (projX(x, y) - r.camX) * r.scale / dpr; out.y = (projY(x, y, z) - r.camY) * r.scale / dpr; return out;
  }
  /** CSS pixel → world ground position */
  toWorld(cx: number, cy: number): [number, number] {
    const r = this.r; const dpr = r.canvas.width / r.canvas.clientWidth || 1;
    return unproject(cx * dpr / r.scale + r.camX, cy * dpr / r.scale + r.camY);
  }

  // ------------------------------------------------------------ events → FX
  handle(ev: Ev, w: World) {
    const x = ev.x ?? 0, y = ev.y ?? 0;
    switch (ev.t) {
      case 'hit': {
        const crit = ev.b === 1, isP = ev.c === 1; const z = ev.z ?? 0.8;
        const amt = Math.round(ev.a ?? 0); const dot = ev.s === 'fire' || ev.s === 'poison';
        if (amt > 0) { // one running number per target rather than a pile of them
          const key = (ev.id ?? 0) * 4 + (dot ? (ev.s === 'fire' ? 1 : 2) : 0); const old = this.floaters.find((f) => (f as any).key === key && f.t < (dot ? 0.5 : 0.55) && ((f as any).n ?? 1) < (dot ? 6 : 3)); // a running number takes three blows at most, then a new one starts
          if (old) { (old as any).n = ((old as any).n ?? 1) + 1; (old as any).val += amt; (old as any).crit ||= crit; old.text = String((old as any).val) + ((old as any).crit ? '!' : ''); old.t = Math.min(old.t, 0.1); if (crit) { old.scale = (old as any).val < 100 ? 1.5 : 1; old.col = isP ? C.red : C.gold; old.life = 1; } }
          else { this.float(x + (Math.random() - 0.5) * 0.7, y, dot ? z : z + 0.3 + Math.random() * 0.25 + (amt >= 100 ? 0.9 : 0), String(amt) + (crit ? '!' : ''), dot ? (ev.s === 'fire' ? C.fire : C.poison) : isP ? C.red : crit ? C.gold : C.white, crit && amt < 100 ? 1.5 : 1, dot ? 0.6 : crit ? 1.0 : 0.75); const f = this.floaters[this.floaters.length - 1] as any; if (f) { f.key = key; f.val = amt; f.crit = crit; } }
        }
        if (dot) break;
        const nx = ev.o?.nx ?? 0, ny = ev.o?.ny ?? 0;
        const col = isP ? C.blood : ev.s2 === 'scuttler' || ev.s2 === 'urchin' || ev.s2 === 'hullback' ? C.shell : ev.s2 === 'jelly' || ev.s2?.startsWith('ut_') || ev.s2 === 'undertow' ? C.glim : ev.s2 === 'box' || ev.s2 === 'barrel' ? C.wood : C.blood;
        for (let i = 0; i < (crit ? 12 : 6); i++) this.part(x, y, z, nx * 4 + (Math.random() - 0.5) * 4, ny * 4 + (Math.random() - 0.5) * 4, 2 + Math.random() * 3, 0.35 + Math.random() * 0.3, col, crit ? 2 : 1, 14);
        this.burst(x, y, z, crit ? 6 : 3, C.spark, 5, 2, 0.18, 1, 0, 1);
        if (!isP) this.addFx('hitflash', x, y, 0.08, z, crit ? 9 : 6, 0, C.white);
        if (ev.s === 'shock') this.burst(x, y, z, 8, C.shock, 5, 3, 0.25, 1, 0, 1);
        break;
      }
      case 'kill': this.burst(x, y, 0.6, ev.b ? 60 : ev.a ? 30 : 16, ev.s === 'jelly' ? C.glim : ev.s === 'scuttler' || ev.s === 'urchin' ? C.shell : C.blood, 5, 5, 0.7, ev.b ? 2 : 1, 14); this.addFx('ring', x, y, 0.3, ev.b ? 5 : 1.6, 0, 0, C.white); if (ev.b) { this.addShake(1); this.flashScreen(C.white, 0.5); } else this.addShake(0.12); break;
      case 'swing': this.addFx('swing', x, y, ev.o?.heavy ? 0.2 : 0.14, ev.a, ev.b, ev.c, ev.o?.heavy ? C.gold : C.white, ev.id); (this.fx[this.fx.length - 1] as any).shape = ev.s; break;
      case 'slam': this.addFx('ring', x, y, 0.35, ev.a ?? 2, 0, 0, C.sand); this.burst(x, y, 0.1, 22, C.dust, (ev.a ?? 2) * 2.4, 2.5, 0.5, 2, 8); this.addShake(0.35); break;
      case 'dust': this.burst(x, y, 0.05, ev.a ?? 3, C.dust, 1.5, 1.2, 0.35, 1, 4); break;
      case 'step': if ((ev.a ?? 0) > 0.03) { this.burst(x, y, 0.05, 3, C.foam, 1.6, 2, 0.3, 1, 9); this.addFx('ripple', x, y, 0.5, 0.6, 0, 0, C.foam); } else if (Math.random() < 0.5) this.burst(x, y, 0.02, 1, C.dust, 0.8, 0.8, 0.3, 1, 3); break;
      case 'ripple': this.addFx('ripple', x, y, 0.9, 1.1, 0, 0, C.foam); break;
      case 'tandem': this.float(x, y, ev.z ?? 1.5, 'TANDEM!', C.gold, 1, 1.2); this.addFx('ring', x, y, 0.3, 1.6, 0, 0, C.gold); this.addShake(0.2); break;
      case 'fish': if (ev.id) this.fishSt.set(ev.id, ev.s === 'recast' ? 'wait' : ev.s === 'early' ? 'miss' : ev.s ?? 'wait'); break;
      case 'burst': {
        const s = ev.s; const col = s === 'ink' ? C.ink : s === 'sand' ? C.sand : s === 'water' ? C.water : s === 'poison' ? C.poison : s === 'fire' ? C.fire : s === 'gold' ? C.gold : C.spark;
        this.burst(x, y, 0.3, s === 'spark' ? 10 : 26, col, 4, 5, 0.6, s === 'sand' || s === 'water' ? 2 : 1, 12, s === 'fire' || s === 'spark' || s === 'gold' ? 1 : 0);
        if (s === 'water') this.addFx('ripple', x, y, 0.7, 1.8, 0, 0, C.foam);
        if (s === 'poison') this.addFx('ring', x, y, 0.3, 2.2, 0, 0, C.poison);
        break;
      }
      case 'explode': this.burst(x, y, 0.5, 60, C.fire, 8, 7, 0.7, 2, 6, 1); this.burst(x, y, 0.5, 30, C.smoke, 4, 4, 1.1, 3, -1); this.addFx('ring', x, y, 0.35, ev.a ?? 2.5, 0, 0, C.fire2); this.flashScreen(C.fire2, 0.25); break;
      case 'break': this.burst(x, y, 0.4, 14, C.wood, 4, 4, 0.6, 2, 14); break;
      case 'shake': this.addShake(ev.a ?? 0.2); if (ev.x !== undefined && ev.slot !== undefined) { this.kickX += (ev.x - (ev.y ?? 0)) * 2; this.kickY += (ev.x + (ev.y ?? 0)) * 1; } break;
      case 'stagger': this.addFx('ring', x, y, 0.3, 1.4, 0, 0, C.gold); this.float(x, y, (ev.z ?? 1) + 0.6, 'xx', C.gold, 1, 0.9); this.burst(x, y, ev.z ?? 1, 10, C.gold, 3, 3, 0.4, 1, 6, 1); break;
      case 'clank': this.burst(x, y, ev.z ?? 0.5, 7, C.spark, 5, 3, 0.2, 1, 6, 1); break;
      case 'riposte': this.float(x, y, ev.z ?? 1.9, ev.s ?? 'RIPOSTE!', C.gold, 1, 1.0); break;
      case 'parry': this.float(x, y, 2.1, 'PARRY!', C.white, 1, 1.0); this.addFx('ring', x, y, 0.25, 2.2, 0, 0, C.white); this.burst(x, y, 1, 24, C.spark, 7, 4, 0.35, 1, 4, 1); this.addShake(0.5); this.flashScreen(C.white, 0.22); break;
      case 'dodged': this.float(x, y, 2, 'SLIPPED', C.xp, 1, 0.7); this.addFx('ring', x, y, 0.22, 1.5, 0, 0, C.xp); break;
      case 'blocked': this.burst(x, y, 1, 8, C.spark, 5, 3, 0.2, 1, 6, 1); this.addShake(0.2); break;
      case 'hurt': this.addShake(0.25 + (ev.a ?? 0) * 1.5); this.hurtVig = Math.min(1, this.hurtVig + 0.35 + (ev.a ?? 0) * 2); break;
      case 'heal': this.burst(x, y, 0.8, 12, C.heal, 1.5, 3, 0.7, 1, -2, 1); if ((ev.a ?? 0) > 1) this.float(x, y, 1.8, '+' + Math.round(ev.a!), C.heal); break;
      case 'xp': break;
      case 'levelup': this.addFx('ring', x, y, 0.6, 4, 0, 0, C.gold); this.burst(x, y, 0.5, 50, C.gold, 5, 8, 1.0, 1, 3, 1); this.flashScreen(C.gold, 0.2); break;
      case 'charged': this.addFx('ring', x, y, 0.2, 1.2, 0, 0, C.gold); this.burst(x, y, 1, 8, C.gold, 3, 3, 0.3, 1, 0, 1); break;
      case 'telegraph': this.fx.push({ type: 'tele', x, y, t: 0, life: ev.b ?? 1, a: ev.a ?? 1, b: 0, c: ev.c ?? 0, col: ev.c ? C.fire2 : C.red }); break;
      case 'tell': this.addFx('tell', x, y, Math.min(0.5, ev.a ?? 0.4), ev.z ?? 1.5, 0, 0, ev.s === 'heavy' ? C.red : C.gold, ev.id); break;
      case 'alert': this.float(x, y, ev.z ?? 1.5, '!', C.red, 2, 0.8); break;
      case 'suspect': this.float(x, y, ev.z ?? 1.5, '?', C.gold, 1, 0.9); break;
      case 'aim': this.fx.push({ type: 'aim', x, y, t: 0, life: ev.a ?? 0.7, a: 0, b: ev.b ?? 0, c: 0, col: C.red, id: ev.id }); break;
      case 'bolt': this.fx.push({ type: 'bolt', x, y, t: 0, life: 0.16, a: 0, b: 0, c: 0, col: C.shock, x2: ev.a, y2: ev.b }); this.burst(ev.a!, ev.b!, 0.8, 6, C.shock, 4, 3, 0.2, 1, 0, 1); break;
      case 'rope': this.fx.push({ type: 'bolt', x, y, t: 0, life: 0.2, a: 1, b: 0, c: 0, col: C.sand, x2: ev.a, y2: ev.b }); break;
      case 'net': case 'wave': { const n = ev.t === 'net' ? 26 : 50; const col = ev.t === 'net' ? C.sand : C.water; for (let i = 0; i < n; i++) { const a = (ev.a ?? 0) + (Math.random() - 0.5) * 1.5, s = (ev.b ?? 5) * (1.2 + Math.random() * 1.6); this.part(x, y, 0.6, Math.cos(a) * s, Math.sin(a) * s, 1 + Math.random() * 2, 0.4 + Math.random() * 0.2, col, ev.t === 'net' ? 1 : 2, 6); } break; }
      case 'flashbang': this.addFx('ring', x, y, 0.4, 5, 0, 0, C.white); this.burst(x, y, 1, 40, C.spark, 8, 5, 0.5, 1, 2, 1); if (ev.a) break; this.flashScreen(C.white, 0.3); break;
      case 'dazzled': this.flashScreen([1, 1, 0.9], 0.9); break;
      case 'flashwarn': this.addFx('tell', x, y, 0.9, 2.2, 0, 0, C.glim, ev.id); break;
      case 'poolwarn': this.addFx('pool', x, y, ev.a ?? 2.4, 12, 0, 0, C.shock); break;
      case 'poolflash': this.flashScreen(C.shock, 0.6); for (let i = 0; i < 80; i++) { const a = Math.random() * TAU, r = Math.random() * 11; this.part(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.1, 0, 0, 4 + Math.random() * 5, 0.3, C.shock, 1, 0, 1); } break;
      case 'beacon': this.burst(x, y, 1.4, 60, C.fire2, 4, 8, 1.2, 1, 2, 1); this.addFx('ring', x, y, 0.8, 8, 0, 0, C.fire2); this.flashScreen(C.fire2, 0.25); break;
      case 'shanty': this.burst(x, y, 1.6, 14, C.gold, 1.5, 3, 0.9, 1, -1, 1); break;
      case 'buff': this.addFx('ring', x, y, 0.3, 1.2, 0, 0, C.sand); break;
      case 'loot': this.burst(x, y, 0.5, 10, C.gold, 2, 3, 0.5, 1, 0, 1); break;
      case 'glint': this.burst(x, y, 0.35, 2, C.gold, 0.6, 1.4, 0.7, 1, 0, 1); break;
      case 'brass': this.float(x, y, 1.2, '+' + ev.a, C.gold, 1, 0.6); break;
      case 'steal': this.float(x, y, 2, '!', C.gold, 1, 0.8); break;
      case 'down': this.addShake(0.8); this.flashScreen(C.red, 0.4); break;
      case 'revive': this.addFx('ring', x, y, 0.5, 2.5, 0, 0, C.heal); this.burst(x, y, 0.5, 30, C.heal, 3, 6, 0.9, 1, 0, 1); break;
      case 'swept': this.burst(x, y, 0.3, 40, C.foam, 4, 4, 0.9, 2, 6); break;
      case 'sing': this.addFx('sing', x, y, 3, 0, 0, 0, C.glim); break;
      case 'boss': this.addShake(1); break;
      case 'zone': this.camInit = false; this.pn = 0; this.fx.length = 0; this.floaters.length = 0; break;
    }
    void w;
  }
  flashScreen(col: RGB, a: number) { a *= this.flashScale; if (a > this.flash) { this.flash = a; this.flashCol = col; } }

  // ------------------------------------------------------------ sprites
  private sprite(model: string, anim: string, dir: number, frame: number, wx: number, wy: number, wz: number, pal = 0, flash = 0, tr = 0, tg = 0, tb = 0, ta = 0, sink = 0, param = 0, bias = 0.06): boolean {
    const m = ATLAS.models[model]; if (!m) return false;
    const a = m.anims[anim] ?? m.anims.idle ?? m.anims[Object.keys(m.anims)[0]]; if (!a) return false;
    const d = m.dirs === 1 ? 0 : ((dir % m.dirs) + m.dirs) % m.dirs;
    const f = clamp(frame | 0, 0, a.n - 1); const o = (d * a.n + f) * 7; const F = a.f;
    const r = this.r; const w = F[o + 2], h = F[o + 3], ox = F[o + 4], oy = F[o + 5];
    const sx = Math.round(projX(wx, wy)) - r.camIX - ox; let sy = Math.round(projY(wx, wy, wz)) - r.camIY - oy;
    let clip = 0;
    if (sink > 0) { const s = Math.round(sink * ZH); sy += s; clip = oy - s + 1; if (clip <= 1) return true; }
    if (sx > r.fbw || sy > r.fbh || sx + w < 0 || sy + h < 0) return true;
    r.opaque.push(sx, sy, w, h, F[o], F[o + 1], w, h, wx + wy + 0.8 * wz + bias, pal, F[o + 6], 0, tr, tg, tb, ta, flash, m.dq, clip, param);
    this.lastDraw.sprites++;
    return true;
  }
  private frameOf(model: string, anim: string, t: number, seed = 0): number {
    const m = ATLAS.models[model]; if (!m) return 0; const a = m.anims[anim] ?? m.anims.idle; if (!a) return 0;
    const f = Math.floor(t * a.fps + seed * a.n); return a.loop ? ((f % a.n) + a.n) % a.n : Math.min(a.n - 1, Math.max(0, f));
  }
  private rect(q: any, wx: number, wy: number, wz: number, w: number, h: number, col: RGB, alpha = 1, dOff = 0.3) {
    const r = this.r; const sx = Math.round(projX(wx, wy)) - r.camIX - (w >> 1), sy = Math.round(projY(wx, wy, wz)) - r.camIY - (h >> 1);
    q.push(sx, sy, w, h, 0, 0, 0, 0, wx + wy + 0.8 * wz + dOff, 0, 0, 1, col[0], col[1], col[2], alpha, 0, 16, 0, 0);
  }
  private ell(q: any, mode: number, wx: number, wy: number, wz: number, rad: number, col: RGB, alpha: number, param = 0, dOff = 0, squash = 0.5) {
    const r = this.r; const w = Math.max(2, Math.round(rad * 22.63 * 2)), h = Math.max(2, Math.round(rad * 22.63 * 2 * squash));
    const sx = Math.round(projX(wx, wy)) - r.camIX - (w >> 1), sy = Math.round(projY(wx, wy, wz)) - r.camIY - (h >> 1);
    q.push(sx, sy, w, h, 0, 0, 0, 0, wx + wy + 0.8 * wz + dOff, 0, 0, mode, col[0], col[1], col[2], alpha, 0, 16, 0, param);
  }
  private light(wx: number, wy: number, wz: number, rad: number, col: RGB, inten: number) {
    const r = this.r; const w = rad * 22.63 * 2, h = rad * 22.63 * 1.25;
    const sx = projX(wx, wy) - r.camIX - w / 2, sy = projY(wx, wy, wz * 0.5) - r.camIY - h / 2;
    if (sx > r.fbw || sy > r.fbh || sx + w < 0 || sy + h < 0) return;
    r.lights.push(sx, sy, w, h, 0, 0, 0, 0, 0, 0, 0, 4, col[0], col[1], col[2], inten, 0, 16, 0, 0);
  }
  private text(wx: number, wy: number, wz: number, s: string, col: RGB, alpha: number, scale: number, offY = 0) {
    const r = this.r; const w = s.length * 6 * scale; let sx = Math.round(projX(wx, wy)) - r.camIX - (w >> 1); const sy = Math.round(projY(wx, wy, wz)) - r.camIY + offY;
    for (const ch of s) { const gi = GKEYS.indexOf(ch); if (gi >= 0) r.overlay.push(sx, sy, 7 * scale, 9 * scale, gi * 8, 0, 7, 9, 0, 0, r.fontPage, 3, col[0], col[1], col[2], alpha, 0, 16, 0, 0); sx += 6 * scale; }
  }

  spreadZoom = 0; zoomT = 0; onZoom: (() => void) | null = null;
  // ------------------------------------------------------------ frame
  draw(w: World, alpha: number, dt: number, local: Ent[]) {
    const r = this.r; this.time += dt; this.lastDraw.sprites = 0;
    const z = w.zone;
    if (z !== this.lastZone) { this.lastZone = z; r.setMap(z.w, z.h, z.type, z.elev); }
    // ---- camera
    let tx = 0, ty = 0, n = 0;
    for (const p of local) { const ix = p.px + (p.x - p.px) * alpha, iy = p.py + (p.y - p.py) * alpha; const la = p.pl!.ps === PS.Washed ? 0 : 1.1; tx += projX(ix + p.pl!.aimX * la, iy + p.pl!.aimY * la); ty += projY(ix + p.pl!.aimX * la, iy + p.pl!.aimY * la, 0.8); n++; }
    if (this.introScene) { tx = 0; ty = 0; n = 0; local = []; }
    if (!n && (this.introScene ?? this.attract)) { const at = (this.introScene ?? this.attract)!; const ax = at.x + Math.sin(this.time * 0.07) * 1.5, ay = at.y + Math.cos(this.time * 0.05) * 1.2; tx = projX(ax, ay); ty = projY(ax, ay, 0); n = 1; }
    const fe = this.cineFocus ? w.get(this.cineFocus) : null;
    if (n) { if (local.length) { tx /= n; ty /= n; } if (fe) { const fx = projX(fe.x, fe.y), fy = projY(fe.x, fe.y, 0) - 10; const near = local.length > 0 && Math.hypot(fx - tx, fy - ty) < 320; tx = near ? tx * 0.25 + fx * 0.75 : fx; ty = near ? ty * 0.25 + fy * 0.75 : fy; } if (Math.hypot(tx - this.cam.x, ty - this.cam.y) > 420) this.camInit = false; if (!this.camInit) { this.cam.x = tx; this.cam.y = ty; this.camInit = true; } const k = 1 - Math.exp(-dt * (fe ? 3.2 : 9)); this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k; }
    // couch co-op: the camera pulls back a notch when the crew spreads, and comes back in when they regroup
    if (local.length > 1 && !this.introScene) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of local) { if (p.pl!.ps === PS.Washed) continue; const sx = projX(p.x, p.y), sy = projY(p.x, p.y, 0); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
      const f = Math.max((x1 - x0) / r.vw, (y1 - y0) / r.vh * 1.1);
      this.zoomT -= dt;
      if (this.zoomT <= 0) {
        const base = r.scale - this.spreadZoom;
        if (f > 0.58 && r.scale - 1 >= Math.max(2, Math.ceil(base * 0.6))) { this.spreadZoom--; this.zoomT = 0.7; this.onZoom?.(); }
        else if (this.spreadZoom < 0 && f * (r.scale + 1) / r.scale < 0.38) { this.spreadZoom++; this.zoomT = 0.7; this.onZoom?.(); }
      }
    } else if (this.spreadZoom) { this.spreadZoom = 0; this.onZoom?.(); }
    // shake (trauma²)
    this.shake = Math.max(0, this.shake - dt * 1.8); const s2 = this.shake * this.shake;
    this.shakeDX = Math.round((Math.sin(this.time * 97) + Math.sin(this.time * 61.3)) * 3.2 * s2); this.shakeDY = Math.round((Math.cos(this.time * 83) + Math.sin(this.time * 47.7)) * 2.6 * s2);
    this.kickX *= Math.exp(-dt * 18); this.kickY *= Math.exp(-dt * 18);
    const kx = clamp(this.kickX, -6, 6) * this.shakeScale, ky = clamp(this.kickY, -4, 4) * this.shakeScale;
    r.begin(this.cam.x - r.vw / 2 + this.shakeDX + kx, this.cam.y - r.vh / 2 + this.shakeDY + ky);
    // couch co-op leash in world-pixel space
    if (local.length > 1) w.leash = { x0: this.cam.x - r.vw / 2 + 30, x1: this.cam.x + r.vw / 2 - 30, y0: this.cam.y - r.vh / 2 + 58, y1: this.cam.y + r.vh / 2 - 22 }; else w.leash = null;
    const day = this.introScene ? 0.02 : z.interior ? 0 : daylight(w.phase());
    const dark = z.interior ? 1 : 1 - day;
    // ---- props
    const [wx0, wy0] = unproject(r.camIX, r.camIY), [wx1, wy1] = unproject(r.camIX + r.fbw, r.camIY + r.fbh), [wx2, wy2] = unproject(r.camIX + r.fbw, r.camIY), [wx3, wy3] = unproject(r.camIX, r.camIY + r.fbh);
    const minX = Math.min(wx0, wx3) - 2, maxX = Math.max(wx1, wx2) + 14, minY = Math.min(wy0, wy2) - 2, maxY = Math.max(wy1, wy3) + 14;
    const sb = r.shadows;
    for (let cy = Math.max(0, Math.floor(minY / 16)); cy <= Math.min(15, Math.floor(maxY / 16)); cy++) for (let cx = Math.max(0, Math.floor(minX / 16)); cx <= Math.min(15, Math.floor(maxX / 16)); cx++) {
      const cell = z.propCells.get((cy << 8) | cx); if (!cell) continue;
      for (const p of cell) {
        if (p.hidden) continue; const info = propInfo(p.model);
        const fr = this.frameOf(p.model, 'idle', this.time, p.seed);
        this.sprite(p.model, 'idle', 0, fr, p.x, p.y, p.z ?? 0, 0, 0, 0, 0, 0, 0, 0, info.reveal ? 1 : 0, 0);
        const rad = info.box ? Math.min(info.box[0], info.box[1]) + 0.3 : info.r ?? 0;
        if (rad > 0.25 && !info.low) this.ell(sb, 2, p.x + 0.15, p.y + 0.15, 0, (info.box ? Math.max(info.box[0], info.box[1]) : rad) * 1.25, [0.05, 0.06, 0.14], 0.3);
      }
    }
    // static lights
    const lk = z.interior ? 1 : dark;
    if (lk > 0.05) for (const l of z.lights) { if (l.x < minX - 10 || l.x > maxX || l.y < minY - 10 || l.y > maxY) continue; const fl = 0.92 + 0.08 * Math.sin(this.time * 9 + l.x * 3.1); const town = z.id === 'overworld' && l.x > 28 && l.x < 60 && l.y > 100 && l.y < 156; if (town && w.flags.ending === 3 && (Math.round(l.x * 7 + l.y * 3) % 4) !== 0) continue; /* the dark ending: Lowmark keeps one lamp in four */ this.light(l.x, l.y, l.z, l.r * fl, l.c, 0.95 * lk); }
    // ---- entities
    let ri = 0;
    for (const e of w.ents) {
      const ix = e.px + (e.x - e.px) * alpha, iy = e.py + (e.y - e.py) * alpha, iz = e.pz + (e.z - e.pz) * alpha;
      if (ix < minX - 3 || ix > maxX || iy < minY - 3 || iy > maxY) continue;
      switch (e.k) {
        case K.Player: case K.Enemy: case K.Npc: case K.Pet: case K.Turret: this.drawActor(w, e, ix, iy, iz, dark); break;
        case K.Obj: this.drawObj(w, e, ix, iy); break;
        case K.Drop: this.drawDrop(e, ix, iy, iz); break;
        case K.Proj: this.drawProj(e, ix, iy, iz); break;
        case K.Area: this.drawArea(w, e, ix, iy, dt); break;
      }
      if ((e.k === K.Player || (e.k === K.Enemy && e.alive && ri < 3 && (e.ai?.boss || e.data?.reeve || (e.ai?.elite && e.ai.alert > 0)))) && ri < 4) { // reveal holes behind big props: the crew, and whatever they must read
        const sx = projX(ix, iy) - r.camIX, sy = projY(ix, iy, 0.9) - r.camIY;
        r.reveal[ri * 4] = sx; r.reveal[ri * 4 + 1] = r.fbh - sy; r.reveal[ri * 4 + 2] = e.ai?.boss ? 40 : 26; r.reveal[ri * 4 + 3] = ix + iy; ri++;
      }
    }
    // ---- lighthouse beam (overworld, when dark)
    if (z.id === 'overworld' && dark > 0.25 && w.flags.ending !== 3) {
      this.beamAng = (this.introScene ? this.time : w.time) * 0.42;
      const lx = POI.candle[0], ly = POI.candle[1]; const R = 120 * 22.63;
      const sx = projX(lx, ly) - r.camIX, sy = projY(lx, ly, 9.5) - r.camIY;
      // the true light turns steadily; the false one lingers over the Teeth, where it wants the ships
      const sweep = w.flags.ending === 1 ? this.beamAng : this.beamAng + Math.sin(this.beamAng - 0.3) * 0.75;
      r.lights.push(sx - R, sy - R / 2, R * 2, R, sweep, 0.13, 0, 0, 0, 0, 0, 5, 1, 0.9, 0.62, 0.95 * dark, 0, 16, 0, 0);
      this.light(lx, ly, 19, 7, [1, 0.85, 0.5], dark);
    }
    this.drawFx(w, dt);
    this.drawParticles(dt);
    // floaters
    for (let i = this.floaters.length - 1; i >= 0; i--) { const f = this.floaters[i]; f.t += dt; if (f.t >= f.life) { this.floaters.splice(i, 1); continue; } const k = f.t / f.life; const rise = (1 - (1 - k) * (1 - k)) * 0.9; const pop = f.t < 0.08 ? 1 + (f.scale > 1 ? 1 : 0) : 0; this.text(f.x + f.vx * k, f.y + f.vx * k, f.z + rise, f.text, f.col, k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1, f.scale + pop, -8); }
    // ---- env
    this.flash = Math.max(0, this.flash - dt * 2.4); this.hurtVig = Math.max(0, this.hurtVig - dt * 1.2);
    let amb: RGB;
    if (z.interior) amb = z.ambient ?? [0.4, 0.4, 0.5];
    else {
      const p = w.phase(); const dusk = Math.max(0, 1 - Math.abs(p - 0.56) / 0.09) + Math.max(0, 1 - Math.abs(p - 0.97) / 0.06) + Math.max(0, 1 - Math.abs(p + 0.03) / 0.06);
      amb = [0.26 + 0.76 * day + 0.2 * dusk, 0.33 + 0.67 * day + 0.02 * dusk, 0.56 + 0.4 * day - 0.12 * dusk];
      // weather: rain greys and cools the light; fog flattens it
      const rn = this.introScene ? this.introScene.rain : w.rain, fg = this.introScene ? 0 : w.fog;
      if (rn > 0.01) { amb = [amb[0] * (1 - 0.3 * rn), amb[1] * (1 - 0.24 * rn), amb[2] * (1 - 0.12 * rn)]; this.drawRain(rn, dt, w); }
      if (fg > 0.01) { const g = 0.5 + 0.25 * day; amb = [amb[0] + (g - amb[0]) * 0.35 * fg, amb[1] + (g - amb[1]) * 0.35 * fg, amb[2] + (g + 0.05 - amb[2]) * 0.35 * fg]; this.drawFog(fg, day); }
    }
    let anyDown = local.length > 0 && local.every((p) => p.pl!.ps === PS.Down || p.pl!.ps === PS.Washed);
    const env: Env = { time: this.time, tide: this.introScene ? 0.92 : z.interior ? z.sea : w.tide, ambient: amb, interior: z.interior, flash: this.flash, flashCol: this.flashCol, sat: anyDown ? 0.25 : 1, vignette: 1 + this.hurtVig * 3 + (z.interior ? 0.8 : dark * 0.6) };
    r.end(env);
  }

  private drawActor(w: World, e: Ent, x: number, y: number, z: number, dark: number) {
    const m = ATLAS.models[e.model];
    const sb = this.r.shadows;
    if (!m) { // unknown model: placeholder box so nothing is ever invisible
      if (e.def === 'lantern') { const fl = 0.9 + 0.1 * Math.sin(this.time * 11); this.light(x, y, 1.5, 9 * fl, [1, 0.7, 0.35], 1); return; }
      this.rect(this.r.opaque, x, y, 0.5, 8, 14, C.red); return;
    }
    let anim = e.anim; if (!m.anims[anim]) anim = anim === 'run' && m.anims.move ? 'move' : anim === 'move' && m.anims.run ? 'run' : anim === 'die' && m.anims.down ? 'down' : m.anims.idle ? 'idle' : Object.keys(m.anims)[0];
    let fr = e.frame >= 0 ? e.frame : this.frameOf(e.model, anim, e.animT);
    if (e.k === K.Enemy && e.alive && e.data?.flinch > w.time && m.anims.hit) { anim = 'hit'; fr = 0; }
    const dir = Math.round(e.face / (Math.PI / 4));
    let tr = 0, tg = 0, tb = 0, ta = 0;
    if (e.burn > 0) { tr = 1; tg = 0.5; tb = 0.1; ta = 0.3 + 0.2 * Math.sin(this.time * 20); if (Math.random() < 0.3) this.part(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.5, e.h * Math.random(), 0, 0, 2.5, 0.4, Math.random() < 0.5 ? C.fire : C.fire2, 1, -2, 1); }
    else if (e.shock > 0) { tr = 0.8; tg = 0.95; tb = 1; ta = (Math.floor(this.time * 30) & 1) ? 0.6 : 0.1; }
    else if (e.poison > 0) { tr = 0.4; tg = 0.85; tb = 0.3; ta = 0.28; }
    else if (e.snare > 0) { tr = 0.8; tg = 0.75; tb = 0.5; ta = 0.3; }
    else if (e.dazzle > 0) { tr = 1; tg = 1; tb = 0.7; ta = 0.25; }
    else if (e.stagT > 0 && e.k === K.Enemy) { tr = 1; tg = 0.85; tb = 0.3; ta = 0.22 + 0.15 * Math.sin(this.time * 16); }
    else if (e.wet > 0 && e.k === K.Enemy) { tr = 0.3; tg = 0.55; tb = 0.75; ta = 0.2; }
    if (e.pl && e.pl.buffs.barnacle > 0) { tr = 0.75; tg = 0.72; tb = 0.6; ta = 0.45; }
    if (e.pl && (e.pl.riposteT > 0 || e.pl.buffs?.counter > 0)) { tr = 1; tg = 0.9; tb = 0.4; ta = e.pl.buffs?.counter > 0 ? 0.3 + 0.2 * Math.sin(w.time * 22) : 0.3; }
    let param = 0;
    if (e.alpha < 1) param = -(1 + (1 - e.alpha));
    if (e.invuln > 0 && e.pl && e.pl.ps !== PS.Dodge && e.pl.ps !== PS.Washed && (Math.floor(this.time * 20) & 1)) param = -1.5;
    if (e.ai && e.ai.st === AS.Hidden && e.def !== 'angler' && e.def !== 'oldglim' && e.def !== 'scuttler' && e.def !== 'eel') return;
    const flash = e.flash > 0 ? 1 : 0;
    if (param === 0 && e.k === K.Enemy && e.ai && (e.ai.boss || e.def === 'ut_arm')) param = 1; // big bodies open a dither window over a player standing behind them
    this.sprite(e.model, anim, dir, fr, x, y, z, e.pal, flash, tr, tg, tb, ta, e.sink, param);
    const sh = m.shadow ?? 0.3;
    if (sh > 0 && e.sink < 0.3 && !(e.ai && e.ai.st === AS.Hidden)) this.ell(sb, 2, x, y, 0, sh * (e.flying ? clamp(1 - z * 0.15, 0.5, 1) : 1), [0.05, 0.06, 0.14], 0.38);
    if (e.k === K.Player && e.alive) { const pc = PLAYER_RING[e.pl!.slot & 3]; this.ell(this.r.trans, 6, x, y, 0.02, 0.62, pc, 0.75, 0.1, 0.02); } // whose feet are whose
    if (e.sink > 0.08 && e.k !== K.Enemy && w.depthAt(x, y) > 0.05 && (w.tick % 14) === 0) this.addFx('ripple', x, y, 0.5, 0.55, 0, 0, C.foam);
    // lights
    if (e.pl && e.alive) { const L = 5.2 + e.pl.stats.light + (w.flags.has_lamp && e.pl.slot === 0 && !w.flags.lampAt ? 5 : 0); const k = w.zone.interior ? 0.85 : dark * 0.9; if (k > 0.05) this.light(x, y, 1, L * (0.96 + 0.04 * Math.sin(this.time * 7 + e.id)), w.flags.has_lamp && e.pl.slot === 0 && !w.flags.lampAt ? [1, 0.9, 0.6] : [1, 0.74, 0.44], k); }
    if (e.lightR > 0 && e.lightC && e.alive) this.light(x, y, 1, e.lightR, e.lightC, w.zone.interior ? 0.8 : Math.max(0.15, dark) * 0.9);
    if (e.k === K.Enemy && e.alive && e.s && Math.random() < 0.25) { const mc = e.s === 'volatile' ? C.ember : e.s === 'frenzied' ? C.red : e.s === 'shocking' ? C.shock : e.s === 'leeching' ? C.heal : null; if (mc) this.part(x + (Math.random() - 0.5) * e.r * 2, y + (Math.random() - 0.5) * e.r * 2, Math.random() * e.h, 0, 0, 1.4, 0.5, mc, 1, -1, 1); }
    // boss-ish glow motes
    if (e.def === 'jelly' && e.alive && Math.random() < 0.08) this.part(x, y, 0.4, 0, 0, -0.5, 0.6, C.glim, 1, 0, 1);
    // player-only world UI: charge / channel / reload pips are drawn by the HUD
    if (e.k === K.Enemy && e.alive && e.data?.nameTag && e.data.labelUntil > w.time) this.text(x, y, z + e.h + 1.0, e.data.nameTag, [1, 0.78, 0.3], 0.95, 1, -16);
    if (e.k === K.Enemy && e.alive && e.ai!.elite && e.data?.affix && e.data.labelUntil > w.time && e.ai!.st !== AS.Hidden) this.text(x, y, z + e.h + 0.45, ELITE_NAMES[e.data.affix] ?? 'OLD ONE', [1, 0.78, 0.3], 0.95, 1, -16);
    if (e.k === K.Enemy && e.alive && e.hp < e.maxHp && !e.ai!.boss) { // small health bar
      const wpx = Math.round(clamp(e.r * 34, 10, 30)); const f = clamp(e.hp / e.maxHp, 0, 1); const r = this.r;
      const sx = Math.round(projX(x, y)) - r.camIX - (wpx >> 1), sy = Math.round(projY(x, y, z + e.h + 0.45)) - r.camIY;
      r.overlay.push(sx - 1, sy - 1, wpx + 2, 4, 0, 0, 0, 0, 0, 0, 0, 1, 0.06, 0.05, 0.1, 0.9, 0, 16, 0, 0);
      r.overlay.push(sx, sy, Math.max(1, Math.round(wpx * f)), 2, 0, 0, 0, 0, 0, 0, 0, 1, e.ai!.elite ? 1 : 0.85, e.ai!.elite ? 0.75 : 0.22, 0.2, 1, 0, 16, 0, 0);
      if (e.maxPoise < 900 && e.poise < e.maxPoise && e.stagT <= 0) r.overlay.push(sx, sy + 2, Math.max(1, Math.round(wpx * clamp(e.poise / e.maxPoise, 0, 1))), 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0.85, 0.3, 1, 0, 16, 0, 0);
    }
    if (e.pl && e.pl.ps === PS.Down) { this.text(x, y, 2.2, '+', C.heal, 0.6 + 0.4 * Math.sin(this.time * 6), 2, 0); }
    if (e.pl && e.pl.ps === PS.Fish) { // the line and the float
      const st = e.pl.fish?.st ?? this.fishSt.get(e.id) ?? 'wait'; const fx = Math.cos(e.face), fy = Math.sin(e.face);
      const run = st === 'reel' && !!e.pl.fish?.run; const jig = st === 'reel' ? Math.sin(this.time * (run ? 23 : 6) + e.id) * (run ? 0.35 : 0.08) : 0; const bx = x + fx * 1.9 - fy * jig, by = y + fy * 1.9 + fx * jig; const bite = st === 'bite' || run; const bz = bite ? -0.02 + Math.sin(this.time * 40) * 0.03 : 0.07 + Math.sin(this.time * 2.6 + e.id) * 0.025;
      const tx = x + fx * 0.75, ty = y + fy * 0.75, tz = 1.55; const op = this.r.opaque;
      if (st !== 'got' && st !== 'miss') {
        for (let i = 1; i < 26; i++) { const t = i / 26; const sag = bite ? 0 : Math.sin(t * Math.PI) * 0.22; this.rect(op, tx + (bx - tx) * t, ty + (by - ty) * t, tz + (bz + 0.1 - tz) * t * t - sag, 1, 1, [0.85, 0.88, 0.8], 1, 0.4); }
        this.rect(op, bx, by, bz + 0.12, 4, 4, [0.08, 0.06, 0.12], 1, 0.4); this.rect(op, bx, by, bz + 0.16, 2, 2, C.red, 1, 0.45); this.rect(op, bx, by, bz + 0.07, 2, 1, C.white, 1, 0.45);
        if (bite) { this.text(bx, by, 1.0, '!', C.gold, 1, 2, 0); if ((w.tick % 6) === 0) this.burst(bx, by, 0.05, 3, C.foam, 1.8, 2.6, 0.35, 1, 10); }
        else if ((w.tick + e.id * 7) % 55 === 0) this.addFx('ripple', bx, by, 0.9, 0.55, 0, 0, C.foam);
      }
    }
  }

  private drawObj(w: World, e: Ent, x: number, y: number) {
    if (e.model) {
      const fr = this.frameOf(e.model, 'idle', this.time, hash2(e.id, 3));
      this.sprite(e.model, 'idle', 0, fr, x, y, 0, 0, e.flash > 0 ? 1 : 0);
      if (e.def === 'crate' || e.def === 'chest' && e.data.use) { if ((w.tick + e.id * 7) % 45 === 0) this.part(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, 0.6, 0, 0, 1.2, 0.7, C.gold, 1, 0, 1); }
      if (e.def === 'chest' && !e.data.use) this.light(x, y, 0.5, 2.5, [1, 0.8, 0.4], 0.5);
    }
    if (e.def === 'brig') { const dk = Math.max(0.2, 1 - daylight(w.phase())); this.light(x, y, 1.4, 9.5, [1, 0.78, 0.45], dk); this.light(x + 2.2, y, 1.2, 4, [1, 0.8, 0.5], dk); this.light(x - 2.2, y, 1, 4, [1, 0.8, 0.5], dk); }
    if (e.def === 'plot') { const v = w.flags[e.s]; if (v) { const st = Math.min(3, 1 + (w.day - v.d)); this.sprite('crop_' + v.c + '_' + st, 'idle', 0, 0, x, y, 0.05, 0, 0, 0, 0, 0, 0, 0, 0, 0.3); } }
    if (e.def === 'fishspot' && (w.tick + e.id * 13) % 70 === 0) this.addFx('ripple', x + (Math.random() - 0.5), y + (Math.random() - 0.5), 0.9, 0.7, 0, 0, C.foam);
    if (e.def === 'lampspot') { if (w.flags.lampAt === e.s) { this.light(x, y, 2, 11, [1, 0.9, 0.6], 1); if (Math.random() < 0.3) this.part(x, y, 2, (Math.random() - 0.5), (Math.random() - 0.5), 1, 0.5, C.fire2, 1, 0, 1); } }
    if (e.def === 'beacon' && w.story.beacons[e.s] && Math.random() < 0.25) this.part(x + (Math.random() - 0.5) * 0.4, y + (Math.random() - 0.5) * 0.4, 1.6, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 2 + Math.random() * 2, 0.9, Math.random() < 0.5 ? C.ember : C.fire2, 1, -1, 1);
    if (e.def === 'choice') this.light(x, y, 1, 4, [1, 0.9, 0.6], 0.8);
  }
  private drawDrop(e: Ent, x: number, y: number, z: number) {
    const bob = e.z <= 0 ? Math.sin(this.time * 5 + e.id) * 0.06 + 0.2 : 0;
    const op = this.r.opaque;
    if (e.s === 'gear') {
      const hex = RARITY_COL[e.item!.rar]; const col: RGB = [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
      this.rect(op, x, y, z + bob + 0.1, 6, 6, [0.08, 0.06, 0.12]); this.rect(op, x, y, z + bob + 0.1, 4, 4, col, 1, 0.35);
      if (e.item!.rar >= 1) { const r = this.r; const sx = Math.round(projX(x, y)) - r.camIX, sy = Math.round(projY(x, y, 0)) - r.camIY; const h = 26 + e.item!.rar * 14; r.add.push(sx - 1, sy - h, 2, h, 0, 0, 0, 0, x + y + 0.4, 0, 0, 1, col[0] * 0.6, col[1] * 0.6, col[2] * 0.6, 1, 0, 16, 0, 0); this.ell(r.add, 7, x, y, 0.1, 0.5, col, 0.5, 0, 0.4); this.light(x, y, 0.3, 2 + e.item!.rar, col, 0.6); }
    } else {
      const col = e.s === 'brass' ? C.gold : e.s === 'pearl' ? C.white : e.s === 'glim' ? C.glim : e.s === 'chitin' ? C.shell : e.s === 'feather' ? C.foam : e.s === 'fish' ? C.water : C.sand;
      this.rect(op, x, y, z + bob, 4, 4, [0.08, 0.06, 0.12]); this.rect(op, x, y, z + bob, 2, 2, col, 1, 0.35);
      if ((this.time * 3 + e.id) % 1 < 0.08) this.rect(this.r.add, x, y, z + bob + 0.12, 1, 1, C.white, 1, 0.5);
    }
    if (e.z <= 0) this.ell(this.r.shadows, 2, x, y, 0, 0.14, [0.05, 0.06, 0.14], 0.3);
  }
  private drawProj(e: Ent, x: number, y: number, z: number) {
    const op = this.r.opaque; const d = e.data;
    const sdx = (Math.cos(e.face) - Math.sin(e.face)) * U, sdy = (Math.cos(e.face) + Math.sin(e.face)) * (U / 2); const sl = Math.hypot(sdx, sdy) || 1;
    if (e.def === 'bolt') { const r = this.r; const bx = projX(x, y) - r.camIX, by = projY(x, y, z) - r.camIY; for (let i = 0; i < 6; i++) { const px = Math.round(bx - (sdx / sl) * i * 2), py = Math.round(by - (sdy / sl) * i * 2); op.push(px - 1, py - 1, 2, 2, 0, 0, 0, 0, x + y + 0.8 * z + 0.2, 0, 0, 1, i < 2 ? 0.9 : 0.55, i < 2 ? 0.92 : 0.4, i < 2 ? 0.95 : 0.25, 1, 0, 16, 0, 0); } this.ell(this.r.shadows, 2, x, y, 0, 0.12, [0.05, 0.06, 0.14], 0.3); }
    else if (e.def === 'axe') { // a thrown hatchet, end over end
      const r = this.r; const bx = Math.round(projX(x, y)) - r.camIX, by = Math.round(projY(x, y, z)) - r.camIY; const an = this.time * 26 + e.id; const cx = Math.cos(an), sy2 = Math.sin(an); const dep = x + y + 0.8 * z + 0.3;
      for (let i = -4; i <= 3; i++) op.push(Math.round(bx + cx * i * 1.5) - 1, Math.round(by + sy2 * i * 1.5) - 1, 2, 2, 0, 0, 0, 0, dep, 0, 0, 1, 0.5, 0.33, 0.18, 1, 0, 16, 0, 0);
      const hx = Math.round(bx + cx * 5 - sy2 * 2), hy = Math.round(by + sy2 * 5 + cx * 2); op.push(hx - 3, hy - 3, 6, 6, 0, 0, 0, 0, dep + 0.01, 0, 0, 1, 0.06, 0.05, 0.1, 1, 0, 16, 0, 0); op.push(hx - 2, hy - 2, 4, 4, 0, 0, 0, 0, dep + 0.02, 0, 0, 1, 0.78, 0.82, 0.88, 1, 0, 16, 0, 0);
      this.ell(this.r.shadows, 2, x, y, 0, 0.2, [0.05, 0.06, 0.14], 0.35); if (Math.random() < 0.5) this.part(x, y, z, 0, 0, 0, 0.18, C.white, 1, 0);
    }
    else if (e.def === 'ghostslash') { const r = this.r; const rad = 1.3; const w = Math.round(rad * 22.63 * 2), h = Math.round(rad * 22.63); const sx = Math.round(projX(x, y)) - r.camIX - (w >> 1), sy = Math.round(projY(x, y, 0.8)) - r.camIY - (h >> 1); r.add.push(sx, sy, w, h, e.face + Math.PI / 4 - 0.9, 1.8, 0.55, 1, x + y + 3, 0, 0, 8, 0.4, 0.95, 0.85, 0.9, 0, 16, 0, 0); if (Math.random() < 0.5) this.part(x, y, 0.8, 0, 0, 0.5, 0.3, C.glim, 1, 0, 1); }
    else {
      const col = d.model === 'spit' ? C.poison : d.model === 'flask' ? C.fire : d.model === 'flare' ? C.red : d.model === 'ink' ? C.ink : C.white;
      this.rect(op, x, y, z, 5, 5, [0.08, 0.06, 0.12]); this.rect(op, x, y, z, 3, 3, col, 1, 0.35);
      this.ell(this.r.shadows, 2, x, y, 0, 0.18, [0.05, 0.06, 0.14], 0.35);
      if (Math.random() < 0.6) this.part(x, y, z, 0, 0, 0, 0.25, col, 1, 0, d.model === 'ink' ? 0 : 1);
      if (d.model === 'flare' || d.model === 'flask') this.light(x, y, z, 3, col, 0.7);
    }
  }
  private drawArea(w: World, e: Ent, x: number, y: number, dt: number) {
    const tr = this.r.shadows, add = this.r.add; void dt;
    switch (e.def) {
      case 'fire': {
        this.ell(tr, 2, x, y, 0, e.r, [0.12, 0.06, 0.05], 0.5);
        const n = Math.ceil(e.r * 2); for (let i = 0; i < n; i++) if (Math.random() < 0.7) { const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * e.r; this.part(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0.1, 0, 0, 2 + Math.random() * 2.5, 0.35 + Math.random() * 0.3, Math.random() < 0.3 ? C.ember : Math.random() < 0.5 ? C.fire : C.fire2, Math.random() < 0.3 ? 2 : 1, -2, 1); }
        if (Math.random() < 0.15) this.part(x, y, 1.5, (Math.random() - 0.5), (Math.random() - 0.5), 1.5, 1, C.smoke, 2, -0.5);
        this.light(x, y, 0.5, e.lightR * (0.9 + 0.1 * Math.sin(this.time * 13)), [1, 0.6, 0.25], 1); break;
      }
      case 'acid': this.ell(tr, 2, x, y, 0, e.r, [0.3, 0.6, 0.2], 0.5); if (Math.random() < 0.3) { const a = Math.random() * TAU, rr = Math.random() * e.r; this.part(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0.05, 0, 0, 1.2, 0.5, C.poison, 1, 0); } break;
      case 'oil': this.ell(tr, 2, x, y, 0, e.r, [0.05, 0.04, 0.08], 0.7); break;
      case 'ink': this.ell(tr, 2, x, y, 0, e.r, [0.03, 0.03, 0.06], 0.75); for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, rr = Math.random() * e.r; this.part(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0.3 + Math.random(), 0, 0, 0.4, 0.6, C.ink, 3, 0); } break;
      case 'flare': { this.ell(add, 7, x, y, 0.4, 1.2 + 0.2 * Math.sin(this.time * 30), [1, 0.5, 0.4], 0.9, 0, 2); this.light(x, y, 0.5, 10, [1, 0.55, 0.45], 1); for (let i = 0; i < 2; i++) this.part(x, y, 0.3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, 0.5, Math.random() < 0.5 ? C.red : C.spark, 1, 5, 1); break; }
      case 'ward': case 'lurelamp': { if (e.def === 'ward') this.sprite('lantern_wreck', 'idle', 0, 0, x, y, 0); this.ell(tr, 6, x, y, 0, 5, [0.3, 0.9, 0.8], 0.3, 0.03, 0.2); this.light(x, y, 1, 8, [0.3, 0.9, 0.8], 1); if (Math.random() < 0.2) { const a = Math.random() * TAU; this.part(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 0.2, -Math.cos(a) * 2, -Math.sin(a) * 2, 1, 0.8, C.glim, 1, 0, 1); } break; }
      case 'decoy': this.ell(add, 7, x, y, 0.8, 0.5, [0.8, 0.7, 0.3], 0.5, 0, 2, 1.6); break;
      case 'haulmark': this.sprite('crate1', 'idle', 0, 0, x, y, 0, 0, 0, 0, 0, 0, 0, 0, -1.4); this.light(x, y, 0.5, 3, [1, 0.8, 0.4], 0.5); if (Math.random() < 0.1) this.part(x, y, 0.8, 0, 0, 1.2, 0.8, C.gold, 1, 0, 1); break;
    }
    void w;
  }
  /** Rain: short streaks falling across the screen, and rings where they land. */
  private drawRain(rn: number, dt: number, w: World) {
    const r = this.r; const W = r.fbw, H = r.fbh; const n = Math.floor(rn * W * H / 900); const t = this.time; const q = r.overlay;
    for (let i = 0; i < n; i++) {
      const a = (i * 0.6180339887) % 1, b = (i * 0.7548776662) % 1; const sp = 260 + (i % 5) * 40;
      const y = ((b * (H + 40) + t * sp) % (H + 40)) - 20; const x = ((a * (W + 60) - (y * 0.22) + t * 14) % (W + 60) + (W + 60)) % (W + 60) - 30;
      const len = 5 + (i % 3) * 2; q.push(Math.round(x), Math.round(y), 1, len, 0, 0, 0, 0, 0, 0, 0, 1, 0.72, 0.82, 0.95, 0.2 + 0.25 * rn, 0, 16, 0, 0);
    }
    this.rainAcc += dt * rn * 26; const cx = (r.camIX + W / 2), cy = (r.camIY + H / 2);
    while (this.rainAcc >= 1) { this.rainAcc -= 1; const sx = cx + (Math.random() - 0.5) * W * 1.1, sy = cy + (Math.random() - 0.5) * H * 1.1; const [wx, wy] = unproject(sx, sy); if (Math.random() < 0.6 || w.depthAt(wx, wy) > 0.02) this.addFx('ripple', wx, wy, 0.45, 0.32, 0, 0, C.foam); }
  }
  rainAcc = 0;
  /** Fog: pale banks drifting through, thicker toward the edges of the screen. */
  private drawFog(fg: number, day: number) {
    const r = this.r; const W = r.fbw, H = r.fbh; const q = r.overlay; const t = this.time; const c = 0.55 + 0.3 * day;
    q.push(0, 0, W, H, 0, 0, 0, 0, 0, 0, 0, 1, c, c + 0.02, c + 0.06, 0.2 * fg, 0, 16, 0, 0);
    for (let i = 0; i < 9; i++) {
      const a = (i * 0.6180339887) % 1, b = (i * 0.7548776662) % 1; const bw = Math.round(W * (0.45 + a * 0.35)), bh = Math.round(H * (0.22 + b * 0.16));
      const x = Math.round(((a * (W + bw) + t * (5 + i * 1.3) * (i % 2 ? 1 : -1)) % (W + bw) + (W + bw)) % (W + bw) - bw), y = Math.round(b * (H + bh * 0.5) - bh * 0.5 + Math.sin(t * 0.13 + i) * 8);
      q.push(x, y, bw, bh, 0, 0, 0, 0, 0, 0, 0, 2, c, c + 0.02, c + 0.06, 0.2 * fg, 0, 16, 0, 0);
    }
  }
  private drawFx(w: World, dt: number) {
    const r = this.r;
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.t += dt; if (f.t >= f.life) { this.fx.splice(i, 1); continue; }
      const k = f.t / f.life;
      switch (f.type) {
        case 'swing': {
          const src = f.id ? w.get(f.id) : null; const x = src ? src.x : f.x, y = src ? src.y : f.y; const shape = (f as any).shape;
          if (shape === 'circle') { break; }
          const half = shape === 'line' ? 0.16 : Math.min(f.c, 2.6); const rad = f.b + 0.3;
          const wpx = Math.round(rad * 22.63 * 2), hpx = Math.round(rad * 22.63); const sx = Math.round(projX(x, y)) - r.camIX - (wpx >> 1), sy = Math.round(projY(x, y, 0.75)) - r.camIY - (hpx >> 1);
          const start = f.a + Math.PI / 4 - half, sweep = half * 2 * Math.min(1, k * 2.2 + 0.25);
          r.trans.push(sx, sy, wpx, hpx, start, sweep, shape === 'line' ? 0.2 : 0.55, k, x + y + rad * 2 + 2, 0, 0, 8, f.col[0], f.col[1], f.col[2], 0.72 - k * 0.62, 0, 16, 0, 0);
          break;
        }
        case 'ring': this.ell(r.trans, 6, f.x, f.y, 0.05, f.a * (0.3 + 0.7 * Math.sqrt(k)), f.col, 1 - k, 0.12 + 0.2 * (1 - k), f.a * 1.5 + 1); break;
        case 'ripple': this.ell(r.trans, 6, f.x, f.y, 0.02, f.a * (0.3 + 0.7 * k), f.col, 0.8 * (1 - k), 0.1, 0.4); break;
        case 'hitflash': this.ell(r.add, 7, f.x, f.y, f.a, f.b / 22 * (1 - k * 0.5), f.col, 1 - k, 0, 3, 1); break;
        case 'tele': { this.ell(r.trans, 6, f.x, f.y, 0.02, f.a, f.col, 0.9, 0.08, f.a + 0.6); this.ell(r.shadows, 2, f.x, f.y, 0, f.a * k, f.col, 0.28 + 0.2 * k); break; }
        case 'tell': { const src = f.id ? w.get(f.id) : null; if (!src) break; const pulse = 1 - k; this.ell(r.add, 7, src.x, src.y, f.a, 0.35 + pulse * 0.5, f.col, 0.9, 0, 4, 1); break; }
        case 'aim': { const src = f.id ? w.get(f.id) : null, tgt = w.get(f.b); if (!src || !tgt || !src.alive) break; const n = 14; for (let j = 1; j < n; j++) { if ((j + Math.floor(this.time * 12)) % 2) continue; const t = j / n; this.rect(r.add, src.x + (tgt.x - src.x) * t, src.y + (tgt.y - src.y) * t, 0.9, 2, 2, C.red, 1, 2); } break; }
        case 'bolt': { const n = 10; let lx = f.x, ly = f.y; for (let j = 1; j <= n; j++) { const t = j / n; const jx = f.a ? 0 : (Math.random() - 0.5) * 0.5; const x = f.x + (f.x2! - f.x) * t + jx, y = f.y + (f.y2! - f.y) * t - jx; for (let s = 0; s < 3; s++) this.rect(f.a ? r.opaque : r.add, lx + (x - lx) * (s / 3), ly + (y - ly) * (s / 3), 0.9, f.a ? 1 : 2, f.a ? 1 : 2, f.col, 1, 2); lx = x; ly = y; } break; }
        case 'pool': { this.ell(r.trans, 6, f.x, f.y, 0.02, f.a, f.col, 0.5 + 0.5 * k, 0.04, f.a + 1); if (Math.random() < 0.6) { const a = Math.random() * TAU, rr = Math.random() * 11; this.part(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr, 0.05, 0, 0, 1.5, 0.3, C.shock, 1, 0, 1); } break; }
        case 'sing': { const p = w.players[0]; if (!p) break; const dx = f.x - p.x, dy = f.y - p.y; const l = Math.hypot(dx, dy) || 1; if (Math.random() < 0.4) this.part(p.x + dx / l * (2 + k * 4), p.y + dy / l * (2 + k * 4), 1.2 + Math.sin(k * 20) * 0.3, dx / l, dy / l, 0.3, 0.8, C.glim, 1, 0, 1); break; }
      }
    }
  }
  private drawParticles(dt: number) {
    const r = this.r; let n = 0;
    for (let i = 0; i < this.pn; i++) {
      let l = this.pl[i] - dt; if (l <= 0) continue;
      this.pvz[i] -= this.pgrav[i] * dt; let x = this.px[i] + this.pvx[i] * dt, y = this.py[i] + this.pvy[i] * dt, z = this.pz[i] + this.pvz[i] * dt;
      if (z < 0) { z = 0; this.pvz[i] *= -0.3; this.pvx[i] *= 0.5; this.pvy[i] *= 0.5; }
      const s = this.ps[i] > 1 && l < this.pml[i] * 0.4 ? this.ps[i] - 1 : this.ps[i];
      const sx = Math.round(projX(x, y)) - r.camIX, sy = Math.round(projY(x, y, z)) - r.camIY;
      if (sx > -4 && sy > -4 && sx < r.fbw + 4 && sy < r.fbh + 4) {
        const q = this.padd[i] ? r.add : r.opaque; const fade = this.padd[i] ? Math.min(1, l / this.pml[i] * 2) : 1;
        q.push(sx, sy, s, s, 0, 0, 0, 0, x + y + 0.8 * z + 0.4, 0, 0, 1, this.pr[i] * fade, this.pg[i] * fade, this.pb[i] * fade, 1, 0, 16, 0, 0);
      }
      // compact
      this.px[n] = x; this.py[n] = y; this.pz[n] = z; this.pvx[n] = this.pvx[i]; this.pvy[n] = this.pvy[i]; this.pvz[n] = this.pvz[i]; this.pl[n] = l; this.pml[n] = this.pml[i];
      this.pr[n] = this.pr[i]; this.pg[n] = this.pg[i]; this.pb[n] = this.pb[i]; this.ps[n] = this.ps[i]; this.pgrav[n] = this.pgrav[i]; this.padd[n] = this.padd[i]; n++;
    }
    this.pn = n;
  }
}
