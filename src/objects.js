// Interactable world objects and pickups.
import { G } from './state.js';
import { Entity, addEntity } from './entity.js';
import { camera, ellipse, rect, line, poly, shade, ellipseOutline, px as dot, isoBox } from './gfx.js';
import { burst, particle, embers, wordText, ring } from './fx.js';
import { sfx } from './audio.js';
import { R, TAU, clamp } from './util.js';
import { RARITY } from './items.js';
import { actorFrame } from './actors.js';

export class Obj extends Entity {
  constructor(kind, x, y, o = {}) {
    super('obj', x, y);
    this.objKind = kind; Object.assign(this, o);
    this.range = o.range || 1.6; this.shadow = o.shadow ?? false;
  }
  canInteract(p) { return !this.used; }
  get prompt() { return this.label || 'Interact'; }
  interact(p) { if (this.onUse) this.onUse(p, this); }
  render(ctx) { if (this.draw) this.draw(ctx, this); }
}
export function addObj(kind, x, y, o) { return addEntity(new Obj(kind, x, y, o)); }

// ---------- drawers ----------
export function drawWaystone(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y);
  const on = o.active;
  rect(ctx, sx - 7, sy - 4, 14, 5, '#55525c'); rect(ctx, sx - 7, sy - 4, 14, 1, '#7b7884');
  poly(ctx, [[sx - 5, sy - 3], [sx - 3, sy - 30], [sx + 3, sy - 32], [sx + 5, sy - 3]], '#6e6b76');
  poly(ctx, [[sx - 5, sy - 3], [sx - 3, sy - 30], [sx, sy - 31], [sx, sy - 3]], '#8e8b96');
  const glow = on ? (Math.sin(G.time * 3) > 0 ? '#ffe08a' : '#ffd36b') : '#3a3a48';
  rect(ctx, sx - 1, sy - 24, 2, 2, glow); rect(ctx, sx - 2, sy - 18, 4, 1, glow); rect(ctx, sx - 1, sy - 13, 2, 3, glow);
  if (on && R() < 0.1) particle(o.x, o.y, 20 + R() * 10, 0, 0, 6, '#ffe08a', 0.8, { float: true, fade: true });
}
export function drawPortal(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y);
  const c = o.col || '#9b7bd0';
  const t = G.time;
  // stone arch
  rect(ctx, sx - 14, sy - 30, 4, 30, '#4a4652'); rect(ctx, sx + 10, sy - 30, 4, 30, '#3a3641');
  rect(ctx, sx - 15, sy - 34, 30, 5, '#5a5562'); rect(ctx, sx - 15, sy - 34, 30, 1, '#7a7582');
  // swirling rift
  ctx.globalAlpha = o.sealed ? 0.3 : 0.85;
  ellipse(ctx, sx, sy - 15, 9, 14, shade(c, -0.5));
  for (let i = 0; i < 3; i++) { const r = 8 - i * 2.5; ellipse(ctx, sx + Math.sin(t * 2 + i) * 1.5, sy - 15 + Math.cos(t * 1.7 + i), r, r * 1.5, i === 0 ? shade(c, -0.2) : i === 1 ? c : shade(c, 0.4)); }
  ctx.globalAlpha = 1;
  if (!o.sealed && R() < 0.3) particle(o.x + (R() - 0.5) * 0.5, o.y + (R() - 0.5) * 0.5, 10 + R() * 20, (R() - 0.5), (R() - 0.5), 4, c, 0.6, { float: true });
  if (o.done) { rect(ctx, sx - 2, sy - 40, 4, 4, '#ffe08a'); }
}
export function drawChest(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y);
  const gold = o.tier === 2, iron = o.tier === 1;
  const body = gold ? '#c8a040' : iron ? '#6a6a77' : '#8a5e36', dark = gold ? '#8a6a20' : iron ? '#4a4a55' : '#5e3f24', band = gold ? '#fff0a0' : iron ? '#9a9aa8' : '#c8a040';
  if (o.used) {
    poly(ctx, [[sx - 9, sy - 3], [sx, sy + 2], [sx + 9, sy - 3], [sx, sy - 7]], '#140c1c');
    rect(ctx, sx - 9, sy - 9, 18, 7, body); rect(ctx, sx - 9, sy - 12, 18, 4, dark);
    return;
  }
  rect(ctx, sx - 9, sy - 10, 18, 9, body); rect(ctx, sx - 9, sy - 13, 18, 4, shade(body, 0.15)); rect(ctx, sx - 9, sy - 2, 18, 2, dark);
  rect(ctx, sx - 9, sy - 13, 18, 1, shade(body, 0.3)); rect(ctx, sx - 6, sy - 13, 2, 12, band); rect(ctx, sx + 4, sy - 13, 2, 12, band); rect(ctx, sx - 1, sy - 9, 3, 3, '#3b3530');
  if (gold && R() < 0.15) particle(o.x, o.y, 10 + R() * 8, (R() - 0.5), (R() - 0.5), 6, '#fff0a0', 0.6, { float: true });
}
export function drawLore(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y);
  poly(ctx, [[sx - 6, sy], [sx - 5, sy - 18], [sx, sy - 22], [sx + 5, sy - 18], [sx + 6, sy]], '#6e6b76');
  poly(ctx, [[sx - 6, sy], [sx - 5, sy - 18], [sx, sy - 22], [sx, sy]], '#8e8b96');
  const c = o.read ? '#5a5a6a' : Math.sin(G.time * 2) > 0 ? '#9ad0ff' : '#7ab0e0';
  for (let i = 0; i < 4; i++) rect(ctx, sx - 3, sy - 16 + i * 3, 6 - (i % 2) * 2, 1, c);
}
export function drawNode(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y);
  if (o.depleted) { if (o.res === 'wood') { ellipse(ctx, sx, sy - 2, 5, 2, '#5e4027'); } return; }
  const shake = o.shakeT > 0 ? Math.round(Math.sin(G.time * 60) * 1) : 0;
  const x = sx + shake;
  switch (o.res) {
    case 'wood':
      rect(ctx, x - 10, sy - 6, 20, 5, '#6e4a2a'); rect(ctx, x - 10, sy - 6, 20, 1, '#8a5e36'); ellipse(ctx, x + 10, sy - 4, 2, 3, '#c8a070'); ellipse(ctx, x + 10, sy - 4, 1, 1, '#8a5e36');
      rect(ctx, x - 7, sy - 10, 14, 4, '#7a512e'); ellipse(ctx, x + 7, sy - 8, 2, 2, '#c8a070');
      break;
    case 'stone':
      ellipse(ctx, x, sy - 5, 9, 6, '#6e6b76'); ellipse(ctx, x - 2, sy - 7, 6, 4, '#8e8b96'); dot(ctx, x + 3, sy - 6, '#55525c'); dot(ctx, x - 4, sy - 4, '#55525c');
      break;
    case 'ore':
      ellipse(ctx, x, sy - 5, 9, 6, '#4b4146'); ellipse(ctx, x - 2, sy - 7, 6, 4, '#5e5358');
      for (let i = 0; i < 4; i++) rect(ctx, x - 5 + i * 3, sy - 8 + (i % 2) * 3, 2, 1, '#e0a040');
      break;
    case 'herb':
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI - Math.PI; line(ctx, x, sy - 1, x + Math.cos(a) * 6, sy - 4 + Math.sin(a) * 5, '#4f8b36'); }
      rect(ctx, x - 1, sy - 10, 3, 3, '#e04060'); rect(ctx, x + 3, sy - 7, 2, 2, '#f5d25a');
      break;
    case 'ember':
      poly(ctx, [[x, sy - 16], [x + 5, sy - 6], [x, sy], [x - 5, sy - 6]], '#c8402a'); poly(ctx, [[x, sy - 16], [x, sy], [x - 5, sy - 6]], '#ff8a3a'); dot(ctx, x - 2, sy - 9, '#fff0a0');
      break;
    case 'gloam':
      poly(ctx, [[x, sy - 18], [x + 5, sy - 6], [x, sy], [x - 5, sy - 6]], '#3a2c48'); poly(ctx, [[x, sy - 18], [x, sy], [x - 5, sy - 6]], '#7b55a8'); dot(ctx, x - 2, sy - 10, '#d2b8ff');
      break;
  }
}
export function drawNpc(ctx, o) {
  const fr = actorFrame(o.kind, 'idle', Math.floor(G.time * 2 + o.id) % 2, false, o.mirror);
  const [sx, sy] = camera.toScreen(o.x, o.y);
  ctx.globalAlpha = 0.28; ellipse(ctx, sx, sy, 6, 3, '#000'); ctx.globalAlpha = 1;
  ctx.drawImage(fr.c, Math.round(sx - fr.ax), Math.round(sy - fr.ay));
  if (o.marker) {
    const by = sy - 36 + Math.round(Math.sin(G.time * 4) * 1.5);
    const c = o.marker === '!' ? '#ffd84a' : o.marker === '?' ? '#9ad0ff' : '#ffffff';
    ctx.font = '20px Lantern'; ctx.textAlign = 'center';
    ctx.fillStyle = '#140c1c'; ctx.fillText(o.marker, sx + 1, by + 1); ctx.fillStyle = c; ctx.fillText(o.marker, sx, by);
  }
}
export function drawLanternCore(ctx, o) {
  const [sx, sy] = camera.toScreen(o.x, o.y, 89);
  const p = G.lanternPower;
  const r = 4 + p * 5 + Math.sin(G.time * 3) * 0.6;
  ellipse(ctx, sx, sy, r + 2, r + 3, '#c8402a'); ellipse(ctx, sx, sy, r, r + 1, '#ffb03a'); ellipse(ctx, sx, sy - 1, r * 0.5, r * 0.6, '#fff0a0');
  if (R() < 0.2 + p * 0.5) particle(o.x + (R() - 0.5) * 0.4, o.y + (R() - 0.5) * 0.4, 92 + R() * 8, (R() - 0.5) * 0.5, (R() - 0.5) * 0.5, 10, '#ffd36b', 1.2, { float: true, fade: true });
  // heart sockets
  const hearts = G.save ? G.save.world.hearts : [];
  const cols = { forest: '#7aaa52', fen: '#4ab0d0', peaks: '#ff6a2a' };
  ['forest', 'fen', 'peaks'].forEach((h, i) => {
    const a = i / 3 * TAU + G.time * 0.8;
    const [hx, hy] = camera.toScreen(o.x + Math.cos(a) * 0.7, o.y + Math.sin(a) * 0.7, 78);
    rect(ctx, hx - 1, hy - 1, 3, 3, hearts.includes(h) ? cols[h] : '#2a2025');
  });
}

// ---------- pickups ----------
export class Pickup extends Entity {
  constructor(x, y, what) {
    super('pickup', x, y);
    this.what = what; // {gold}|{item}|{mat, n}|{card}|{seed}|{treat}|{heart}
    const a = R() * TAU, s = 1 + R() * 2;
    this.vx = Math.cos(a) * s; this.vy = Math.sin(a) * s; this.z = 6; this.vz = 50 + R() * 30;
    this.t = 0; this.shadow = false; this.r = 0.2;
    if (what.item && what.item.r >= 2) { this.light = what.item.r === 3 ? 50 : 30; this.lightCol = RARITY[what.item.r].col; }
    if (what.heart) { this.light = 80; this.lightCol = '#ffb03a'; }
  }
  update(dt) {
    this.t += dt;
    if (this.z > 0 || this.vz > 0) {
      this.vz -= 300 * dt; this.z += this.vz * dt;
      if (!G.level.blocked(this.x + this.vx * dt, this.y + this.vy * dt, 0.1)) { this.x += this.vx * dt; this.y += this.vy * dt; }
      if (this.z <= 0) { this.z = 0; if (Math.abs(this.vz) > 30) { this.vz = -this.vz * 0.3; } else this.vz = 0; }
    }
    if (this.t < 0.4) return;
    const w = this.what;
    const auto = w.gold || w.mat || w.seed || w.treat || w.card || w.heart || w.flask;
    for (const p of G.players) {
      if (p.dead || !p.local) continue;
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      const mag = auto ? 2.2 : 0.7;
      if (d < mag) {
        if (auto && d > 0.35) { this.x += (p.x - this.x) / d * 9 * dt; this.y += (p.y - this.y) / d * 9 * dt; }
        else if (d < 0.6) { if (G.collect(p, this)) { this.remove = true; return; } }
      }
    }
    if (this.t > 180 && !w.item && !w.heart) this.remove = true;
  }
  render(ctx) {
    const [sx, sy] = camera.toScreen(this.x, this.y, this.z + Math.sin(this.t * 3) * (this.z === 0 ? 1 : 0));
    const w = this.what;
    if (w.gold) { rect(ctx, sx - 2, sy - 3, 4, 3, '#c8a040'); rect(ctx, sx - 1, sy - 4, 3, 1, '#fff0a0'); if (w.gold > 20) rect(ctx, sx + 1, sy - 5, 3, 3, '#e0c060'); }
    else if (w.mat) { const c = { wood: '#8a5e36', stone: '#8e8b96', ore: '#e0a040', herb: '#e04060', ember: '#ff8a3a', gloam: '#9b7bd0' }[w.mat] || '#fff'; ellipse(ctx, sx, sy - 2, 3, 2, c); dot(ctx, sx - 1, sy - 3, '#ffffff'); }
    else if (w.card) { rect(ctx, sx - 3, sy - 8, 6, 8, '#e8e0c8'); rect(ctx, sx - 2, sy - 7, 4, 3, '#9b7bd0'); rect(ctx, sx - 3, sy - 8, 6, 1, '#ffd84a'); }
    else if (w.seed) { ellipse(ctx, sx, sy - 2, 3, 2, '#c8a050'); rect(ctx, sx, sy - 5, 1, 3, '#5f9c45'); }
    else if (w.treat) { ellipse(ctx, sx, sy - 2, 3, 2, '#e0a060'); dot(ctx, sx, sy - 3, '#fff0a0'); }
    else if (w.flask) { rect(ctx, sx - 2, sy - 6, 4, 5, '#e04060'); rect(ctx, sx - 1, sy - 8, 2, 2, '#c8c0b0'); }
    else if (w.heart) {
      const cols = { forest: '#7aaa52', fen: '#4ab0d0', peaks: '#ff6a2a' };
      const c = cols[w.heart] || '#ffb03a';
      const by = sy - 14 + Math.sin(this.t * 2) * 3;
      ellipse(ctx, sx, by, 6, 7, shade(c, -0.3)); ellipse(ctx, sx, by, 4, 5, c); ellipse(ctx, sx - 1, by - 2, 2, 2, '#ffffff');
      if (R() < 0.4) particle(this.x, this.y, 14, (R() - 0.5) * 2, (R() - 0.5) * 2, 8, c, 0.6, { float: true });
    } else if (w.item) {
      const it = w.item, col = RARITY[it.r].col;
      drawItemIcon(ctx, it, sx - 5, sy - 10);
      if (it.r >= 2) { // loot beam
        ctx.globalAlpha = 0.35 + 0.1 * Math.sin(this.t * 4);
        rect(ctx, sx - 1, sy - 50, 2, 44, col); rect(ctx, sx, sy - 70, 1, 20, col);
        ctx.globalAlpha = 1;
      }
    }
  }
  overlay(ctx) {
    const w = this.what;
    if (!w.item) return;
    const near = G.players.some((p) => p.local && Math.hypot(p.x - this.x, p.y - this.y) < 7);
    if (!near && w.item.r < 2) return;
    let [sx, sy] = camera.toScreen(this.x, this.y, 16);
    ctx.font = '10px Lantern'; ctx.textAlign = 'center';
    const name = w.item.n;
    const tw = ctx.measureText(name).width;
    const labels = G.frameLabels || (G.frameLabels = []);
    for (let k = 0; k < 8; k++) { const hitL = labels.find((r) => Math.abs(r[0] - sx) < (r[2] + tw) / 2 + 2 && Math.abs(r[1] - sy) < 11); if (!hitL) break; sy = hitL[1] - 12; }
    labels.push([sx, sy, tw]);
    ctx.globalAlpha = 0.75; rect(ctx, sx - tw / 2 - 2, sy - 9, tw + 4, 11, '#140c1c'); ctx.globalAlpha = 1;
    ctx.fillStyle = RARITY[w.item.r].col; ctx.fillText(name, sx, sy);
  }
}
export function dropPickup(x, y, what) { return addEntity(new Pickup(x, y, what)); }

export function drawItemIcon(ctx, it, x, y, s = 1) {
  const col = RARITY[it.r].col;
  const R2 = (a, b, w, h, c) => rect(ctx, x + a * s, y + b * s, w * s, h * s, c);
  switch (it.s) {
    case 'weapon':
      if (it.c === 'ranger') { for (let i = 0; i < 8; i++) R2(2 + Math.round(Math.sin(i / 7 * Math.PI) * 3), 1 + i, 1, 1, '#8a5e36'); R2(2, 1, 1, 8, '#e8e0c8'); R2(7, 4, 1, 2, col); }
      else if (it.c === 'arcanist') { R2(4, 3, 1, 7, '#6e4a2a'); R2(3, 0, 3, 3, col); R2(4, 1, 1, 1, '#ffffff'); }
      else { R2(4, 0, 2, 7, '#d8dce8'); R2(4, 0, 1, 7, '#ffffff'); R2(2, 7, 6, 1, col); R2(4, 8, 2, 2, '#6e4a2a'); }
      break;
    case 'helm': R2(1, 2, 8, 5, '#8a92a4'); R2(1, 2, 8, 1, '#c0c8d8'); R2(2, 5, 6, 1, '#140c1c'); R2(4, 0, 2, 2, col); break;
    case 'armor': R2(1, 1, 8, 8, '#7a6a5a'); R2(1, 1, 3, 8, '#9a8a7a'); R2(0, 1, 2, 3, col); R2(8, 1, 2, 3, col); R2(4, 3, 2, 4, col); break;
    case 'charm': R2(3, 0, 4, 1, '#c8a040'); R2(2, 1, 1, 3, '#c8a040'); R2(7, 1, 1, 3, '#c8a040'); R2(3, 4, 4, 4, col); R2(4, 5, 1, 1, '#ffffff'); break;
  }
}
