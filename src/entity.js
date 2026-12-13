// Base entity + spatial queries.
import { G, newId } from './state.js';
import { camera, rect, ellipse, line, shade } from './gfx.js';
import { actorFrame, POSE_FRAMES } from './actors.js';
import { particle } from './fx.js';
import { R, TAU, clamp } from './util.js';

export class Entity {
  constructor(type, x, y) {
    this.id = newId(); this.type = type; this.x = x; this.y = y; this.z = 0; this.vz = 0;
    this.r = 0.3; this.team = 2; this.hp = 1; this.maxHp = 1; this.dead = false; this.remove = false;
    this.kind = null; this.facing = 0.8; this.pose = 'idle'; this.poseFrame = -1; this.animT = 0; this.flashT = 0;
    this.kbx = 0; this.kby = 0; this.st = {}; this.scale = 1;
    this.poise = 0; this.maxPoise = 0; this.staggerT = 0; this.armor = 0; this.res = { fire: 0, frost: 0, storm: 0, gloam: 0 };
    this.lvl = 1; this.speed = 3; this.moveMode = 'walk'; this.hpBarT = 0;
  }
  get alive() { return !this.dead; }
  update(dt) {}
  // screen-facing helpers
  faceDir() {
    const c = Math.cos(this.facing), s = Math.sin(this.facing);
    const sx = c - s, sy = (c + s) * 0.5;
    return [sy < -0.05, sx < 0];
  }
  frameIndex() {
    if (this.poseFrame >= 0) return this.poseFrame;
    const n = POSE_FRAMES[this.pose] || 1;
    const fps = this.pose === 'walk' ? 8 * (this.animRate || 1) : this.pose === 'idle' ? 2 : 10;
    return Math.floor(this.animT * fps) % n;
  }
  render(ctx) {
    if (!this.kind) return;
    let [back, mirror] = this.faceDir();
    if (this.noBack) back = false;
    const fr = actorFrame(this.kind, this.pose, this.frameIndex(), back, mirror);
    const [sx, sy] = camera.toScreen(this.x, this.y, this.z);
    let alpha = 1;
    if (this.st.shroud && !this.st.revealed) alpha = 0.45 + 0.1 * Math.sin(G.time * 6 + this.id);
    if (this.fadeIn !== undefined) alpha *= clamp(this.fadeIn, 0, 1);
    if (this.dead && this.deathT !== undefined) alpha *= clamp(1 - (this.deathT - 1.4) / 0.6, 0, 1);
    if (this.iframeBlink && Math.floor(G.time * 20) % 2) alpha *= 0.5;
    if (alpha < 1) ctx.globalAlpha = Math.max(0, alpha);
    const dx = Math.round(sx - fr.ax), dy = Math.round(sy - fr.ay);
    ctx.drawImage(fr.c, dx, dy);
    if (this.flashT > 0) { if (this.isPlayer) { ctx.globalAlpha = Math.min(0.5, this.flashT * 8) * alpha; ctx.drawImage(tinted(fr, '#ff3030'), dx, dy); } else { ctx.globalAlpha = Math.min(0.8, this.flashT * 10) * alpha; ctx.drawImage(fr.fl, dx, dy); } }
    ctx.globalAlpha = 1;
    // status overlays
    const st = this.st;
    if (st.frozen) {
      ctx.globalAlpha = 0.55; ctx.drawImage(tinted(fr, '#9ee0ff'), dx, dy); ctx.globalAlpha = 1;
      rect(ctx, dx + fr.c.width * 0.25, dy + fr.c.height * 0.35, 2, 3, '#e8f8ff');
    } else if (st.chill) { ctx.globalAlpha = 0.25; ctx.drawImage(tinted(fr, '#7ac8ff'), dx, dy); ctx.globalAlpha = 1; }
    if (st.burn && R() < 0.35) particle(this.x + (R() - 0.5) * this.r * 2, this.y + (R() - 0.5) * this.r * 2, 6 + R() * fr.c.height * 0.5, 0, 0, 8, R() < 0.5 ? '#ffb03a' : '#ff6a2a', 0.4, { float: true, drag: 1 });
    if (st.shock && R() < 0.3) particle(this.x + (R() - 0.5) * 0.6, this.y + (R() - 0.5) * 0.6, 6 + R() * 14, (R() - 0.5) * 4, (R() - 0.5) * 4, 0, '#a0f0ff', 0.12, { float: true });
    if (st.wet && R() < 0.12) particle(this.x + (R() - 0.5) * 0.4, this.y + (R() - 0.5) * 0.4, 10 + R() * 8, 0, 0, -2, '#6ab0d0', 0.4);
    if ((st.stun || this.staggerT > 0) && !this.dead) {
      const n = 3;
      for (let i = 0; i < n; i++) {
        const a = G.time * 5 + i * TAU / n;
        const [x2, y2] = camera.toScreen(this.x + Math.cos(a) * 0.35, this.y + Math.sin(a) * 0.35, fr.ay + 4);
        rect(ctx, x2, y2, 2, 2, this.staggerT > 0 ? '#ffe04a' : '#ffffff');
      }
    }
  }
  overlay(ctx) {
    if (this.dead || this.noBar) return;
    const show = this.elite || this.hpBarT > 0 || this.alwaysBar;
    if (!show || this.boss) return;
    const fr = actorFrame(this.kind, 'idle', 0, false, false);
    const [sx, sy] = camera.toScreen(this.x, this.y, this.z + fr.ay + 3);
    const w = this.elite ? 22 : 16;
    const x = Math.round(sx - w / 2), y = Math.round(sy);
    rect(ctx, x - 1, y - 1, w + 2, 4, '#140c1c');
    rect(ctx, x, y, w, 2, '#3a2030');
    const f = clamp(this.hp / this.maxHp, 0, 1);
    rect(ctx, x, y, Math.ceil(w * f), 2, this.team === 0 ? '#5ad06a' : this.elite ? '#ffb03a' : '#e04040');
    if (this.maxPoise && this.poise < this.maxPoise) {
      const pf = this.staggerT > 0 ? 1 : 1 - clamp(this.poise / this.maxPoise, 0, 1);
      rect(ctx, x, y + 2, Math.ceil(w * pf), 1, this.staggerT > 0 ? '#ffe04a' : '#c8a040');
    }
    if (this.st.shroud && !this.st.revealed) { rect(ctx, x - 3, y - 1, 2, 3, '#9b7bd0'); }
  }
}

const tintCache = new WeakMap();
function tinted(fr, col) {
  let m = tintCache.get(fr.c);
  if (!m) { m = {}; tintCache.set(fr.c, m); }
  if (m[col]) return m[col];
  const c = document.createElement('canvas'); c.width = fr.c.width; c.height = fr.c.height;
  const x = c.getContext('2d');
  x.drawImage(fr.c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  m[col] = c;
  return c;
}

// ---------- spatial hash ----------
const CELL = 2;
let grid = new Map();
export function rebuildGrid() {
  grid = new Map();
  for (const e of G.entities) {
    if (e.dead || !e.hittable) continue;
    const k = ((e.x / CELL) | 0) * 4096 + ((e.y / CELL) | 0);
    let a = grid.get(k);
    if (!a) grid.set(k, (a = []));
    a.push(e);
  }
}
export function query(x, y, r, fn) {
  const x0 = ((x - r - 1) / CELL) | 0, x1 = ((x + r + 1) / CELL) | 0, y0 = ((y - r - 1) / CELL) | 0, y1 = ((y + r + 1) / CELL) | 0;
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    const a = grid.get(cx * 4096 + cy);
    if (!a) continue;
    for (const e of a) {
      if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y, rr = r + e.r;
      if (dx * dx + dy * dy <= rr * rr) fn(e);
    }
  }
}
export function nearest(x, y, r, pred) {
  let best = null, bd = r * r;
  query(x, y, r, (e) => {
    if (pred && !pred(e)) return;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bd) { bd = d; best = e; }
  });
  return best;
}
export function addEntity(e) { G.entities.push(e); return e; }
