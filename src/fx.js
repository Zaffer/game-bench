// Visual effects: particles, floating text, slashes, telegraphs, rings, beams.
import { G } from './state.js';
import { camera, gfx, ellipse, line, rect, poly, numSprite, shade, ellipseOutline } from './gfx.js';
import { R, TAU, clamp, isoX, isoY } from './util.js';

const MAXP = 700;
// --- particles (air) ---
class Particle {
  constructor(x, y, z, vx, vy, vz, col, life, opts) {
    this.x = x; this.y = y; this.z = z; this.vx = vx; this.vy = vy; this.vz = vz; this.col = col; this.life = this.max = life;
    this.g = opts?.g ?? 18; this.size = opts?.size ?? 1; this.drag = opts?.drag ?? 2; this.fade = opts?.fade; this.light = opts?.light; this.lightCol = opts?.lightCol;
    this.float = opts?.float; this.ground = opts?.ground;
  }
  update(dt) {
    this.life -= dt;
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
    const k = Math.max(0, 1 - this.drag * dt);
    this.vx *= k; this.vy *= k;
    if (!this.float) this.vz -= this.g * dt * 16;
    else this.vz *= k;
    if (this.z < 0) { this.z = 0; this.vz *= -0.35; this.vx *= 0.6; this.vy *= 0.6; }
    return this.life > 0;
  }
  draw(ctx) {
    const [sx, sy] = camera.toScreen(this.x, this.y, this.z);
    if (sx < -4 || sy < -4 || sx > gfx.W + 4 || sy > gfx.H + 4) return;
    const t = this.life / this.max;
    if (this.fade && t < 0.5) ctx.globalAlpha = t * 2;
    ctx.fillStyle = this.col;
    const s = this.size > 1 && t < 0.4 ? this.size - 1 : this.size;
    ctx.fillRect(sx, sy, s, s);
    ctx.globalAlpha = 1;
  }
}
export function particle(x, y, z, vx, vy, vz, col, life, opts) {
  if (G.airFx.length > MAXP) return null;
  const p = new Particle(x, y, z, vx, vy, vz, col, life, opts);
  G.airFx.push(p);
  return p;
}
export function burst(x, y, z, n, cols, speed = 3, life = 0.5, opts = {}) {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, s = speed * (0.3 + R() * 0.7);
    particle(x, y, z, Math.cos(a) * s, Math.sin(a) * s, (opts.up ?? 2) + R() * (opts.upr ?? 3), Array.isArray(cols) ? cols[(R() * cols.length) | 0] : cols, life * (0.6 + R() * 0.6), opts);
  }
}
export function sparks(x, y, z, dirx, diry, n, col) {
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(diry, dirx) + (R() - 0.5) * 1.6, s = 3 + R() * 5;
    particle(x, y, z, Math.cos(a) * s, Math.sin(a) * s, 1 + R() * 4, col, 0.25 + R() * 0.25, { g: 10, drag: 5 });
  }
}
export function embers(x, y, n, col = '#ffb03a') {
  for (let i = 0; i < n; i++) particle(x + (R() - 0.5) * 0.8, y + (R() - 0.5) * 0.8, 4 + R() * 10, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6, 8 + R() * 10, col, 0.8 + R() * 0.8, { float: true, drag: 1, fade: true });
}

// --- floating text ---
class FText {
  constructor(x, y, z, str, col, big, opts) {
    this.x = x; this.y = y; this.z = z; this.str = str; this.col = col; this.big = big; this.life = this.max = opts?.life ?? 0.9; this.vz = opts?.vz ?? 26;
    this.ox = (R() - 0.5) * 10; this.word = opts?.word;
  }
  update(dt) { this.life -= dt; this.z += this.vz * dt; this.vz *= Math.max(0, 1 - 4 * dt); return this.life > 0; }
  draw(ctx) {
    const [sx, sy] = camera.toScreen(this.x, this.y, this.z);
    const t = this.life / this.max;
    if (t < 0.3) ctx.globalAlpha = t / 0.3;
    if (this.word) {
      ctx.font = `${this.big ? 20 : 10}px Lantern`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#140c1c';
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(this.str, sx + this.ox + dx, sy + dy);
      ctx.fillStyle = this.col;
      ctx.fillText(this.str, sx + this.ox, sy);
    } else {
      const s = numSprite(this.str, this.col, this.big);
      ctx.drawImage(s, Math.round(sx + this.ox - s.width / 2), Math.round(sy - s.height));
    }
    ctx.globalAlpha = 1;
  }
}
export function dmgText(x, y, n, col = '#ffffff', big = false) {
  if (G.textFx.length > 80) G.textFx.shift();
  G.textFx.push(new FText(x, y, 22, String(Math.round(n)), col, big));
}
export function wordText(x, y, str, col = '#ffe08a', big = false, life = 1.1) {
  // stack words that pop up close together so they don't overlap
  for (const f of G.textFx) if (f.word && f.str === str && f.life > f.max - 0.35 && Math.abs((f.x - f.y) - (x - y)) * 16 < 140) return;
  let z = 28;
  const sxy = (a, b2, zz) => [(a - b2) * 16, (a + b2) * 8 - zz];
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    const [nx, ny] = sxy(x, y, z);
    for (const f of G.textFx) {
      if (!f.word || f.life < f.max - 0.6) continue;
      const [fx, fy] = sxy(f.x, f.y, f.z);
      const w = (f.str.length + str.length) * (f.big || big ? 6 : 3);
      if (Math.abs(fx - nx) < w && Math.abs(fy - ny) < (f.big || big ? 18 : 11)) { z = f.z + (f.big || big ? 18 : 11) + (ny - fy > 0 ? 0 : 0); moved = true; }
    }
    if (!moved) break;
  }
  if (z > 110) return;
  G.textFx.push(new FText(x, y, z, str, col, big, { word: true, life, vz: 18 }));
}

// --- generic timed effect ---
class Fx {
  constructor(life, draw, opts = {}) { this.life = this.max = life; this.drawFn = draw; Object.assign(this, opts); }
  update(dt) { this.life -= dt; if (this.tick) this.tick(dt, this); return this.life > 0; }
  draw(ctx) { this.drawFn(ctx, 1 - this.life / this.max, this); }
}
export function addFx(layer, life, draw, opts) { const f = new Fx(life, draw, opts); (layer === 'ground' ? G.groundFx : G.airFx).push(f); return f; }

// slash arc: centered at entity, angle (world), radius (tiles), width (radians)
export function slash(x, y, ang, rad, width, col = '#ffffff', life = 0.16, z = 8, flip = false) {
  return addFx('air', life, (ctx, t) => {
    const n = 14;
    const sweep = clamp(t * 1.8, 0, 1);
    const a0 = ang - width / 2, a1 = ang + width / 2;
    for (let k = 0; k < 3; k++) {
      const rr = rad * (0.75 + k * 0.13);
      const c = k === 2 ? '#ffffff' : k === 1 ? col : shade(col, -0.3);
      let px0 = null, py0 = null;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        if (u > sweep || u < sweep - 0.75) continue;
        const a = flip ? a1 - (a1 - a0) * u : a0 + (a1 - a0) * u;
        const [sx, sy] = camera.toScreen(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z);
        if (px0 !== null) line(ctx, px0, py0, sx, sy, c);
        px0 = sx; py0 = sy;
      }
    }
  });
}

// --- telegraphs (ground) ---
// shape: {type:'circle', x,y,r} | {type:'cone', x,y,ang,r,width} | {type:'line', x,y,ang,len,w} | {type:'ring', x,y,r0,r1}
export function telegraph(shape, dur, col = '#ff3a2a', follow) {
  if (G.net && G.net.host && G.net.mode === 'coop') G.net.send('tele', { s: Object.assign({}, shape), d: dur, c: col });
  return addFx('ground', dur, (ctx, t, f) => {
    if (f.follow) { const s = f.follow(); if (s) Object.assign(shape, s); }
    const pulse = 0.18 + 0.1 * Math.sin(G.time * 20);
    drawShape(ctx, shape, col, pulse * 0.9, 1);
    drawShape(ctx, shape, col, 0.38, t);
  }, { follow, shape });
}
function worldPoly(ctx, pts, col) {
  poly(ctx, pts.map(([x, y]) => camera.toScreen(x, y)), col);
}
export function drawShape(ctx, s, col, alpha, prog) {
  ctx.globalAlpha = alpha;
  if (s.type === 'circle') {
    const [sx, sy] = camera.toScreen(s.x, s.y);
    const r = s.r * prog;
    ellipse(ctx, sx, sy, r * 16 * 1.0, r * 8, col);
    ctx.globalAlpha = Math.min(1, alpha * 2.2);
    ellipseOutline(ctx, sx, sy, s.r * 16, s.r * 8, col);
  } else if (s.type === 'cone') {
    const pts = [[s.x, s.y]];
    const n = 10;
    for (let i = 0; i <= n; i++) { const a = s.ang - s.width / 2 + s.width * i / n; pts.push([s.x + Math.cos(a) * s.r * prog, s.y + Math.sin(a) * s.r * prog]); }
    worldPoly(ctx, pts, col);
  } else if (s.type === 'line') {
    const c = Math.cos(s.ang), si = Math.sin(s.ang), nx = -si * s.w / 2, ny = c * s.w / 2;
    const L = s.len * prog;
    worldPoly(ctx, [[s.x + nx, s.y + ny], [s.x + c * L + nx, s.y + si * L + ny], [s.x + c * L - nx, s.y + si * L - ny], [s.x - nx, s.y - ny]], col);
  } else if (s.type === 'ring') {
    const [sx, sy] = camera.toScreen(s.x, s.y);
    ctx.globalAlpha = Math.min(1, alpha * 2);
    ellipseOutline(ctx, sx, sy, s.r1 * 16, s.r1 * 8, col);
    ellipseOutline(ctx, sx, sy, s.r0 * 16, s.r0 * 8, col);
  }
  ctx.globalAlpha = 1;
}

export function ring(x, y, r, col, life = 0.35, layer = 'ground', z = 0) {
  return addFx(layer, life, (ctx, t) => {
    const [sx, sy] = camera.toScreen(x, y, z);
    ctx.globalAlpha = 1 - t;
    const rr = r * (0.3 + 0.7 * Math.sqrt(t));
    ellipseOutline(ctx, sx, sy, rr * 16, rr * 8, col);
    ellipseOutline(ctx, sx, sy, rr * 16 - 1, rr * 8 - 1, col);
    ctx.globalAlpha = 1;
  });
}
export function flashCircle(x, y, r, col, life = 0.2) {
  return addFx('ground', life, (ctx, t) => {
    const [sx, sy] = camera.toScreen(x, y);
    ctx.globalAlpha = (1 - t) * 0.5;
    ellipse(ctx, sx, sy, r * 16, r * 8, col);
    ctx.globalAlpha = 1;
  }, { x, y, light: r * 30, lightCol: col });
}
export function beam(x0, y0, x1, y1, col, life = 0.18, z = 10, jag = 0) {
  return addFx('air', life, (ctx, t) => {
    const [a, b] = camera.toScreen(x0, y0, z), [c, d] = camera.toScreen(x1, y1, z);
    ctx.globalAlpha = 1 - t * 0.7;
    if (!jag) { line(ctx, a, b, c, d, col); line(ctx, a, b + 1, c, d + 1, '#ffffff'); }
    else {
      const n = 6; let pxa = a, pya = b;
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        const xx = a + (c - a) * u + (i < n ? (R() - 0.5) * jag : 0), yy = b + (d - b) * u + (i < n ? (R() - 0.5) * jag : 0);
        line(ctx, pxa, pya, xx, yy, col); line(ctx, pxa, pya - 1, xx, yy - 1, '#ffffff');
        pxa = xx; pya = yy;
      }
    }
    ctx.globalAlpha = 1;
  }, { x: x1, y: y1, z, light: 40, lightCol: col });
}

export function updateFx(dt) {
  for (const arr of [G.groundFx, G.airFx, G.textFx]) {
    let j = 0;
    for (let i = 0; i < arr.length; i++) { const f = arr[i]; if (f.update(dt)) arr[j++] = f; }
    arr.length = j;
  }
}
