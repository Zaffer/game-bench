// World renderer: ground chunks, depth-sorted sprites, effects and lighting.
import { gfx, camera, renderLighting, rect, ellipse, shade } from './gfx.js';
import { propSprite, blockSprite, GROUND, T, CH, chunkOrigin } from './terrain.js';
import { hash2, isoX, isoY, TW, TH, clamp } from './util.js';
import { G } from './state.js';
import { siege } from './siege.js';

const drawList = [];
let bakesThisFrame = 0;

export function renderWorld(ctx) {
  const L = G.level;
  const W = gfx.W, H = gfx.H;
  ctx.fillStyle = L.kind === 'overworld' ? '#0d0a14' : '#07050b';
  ctx.fillRect(0, 0, W, H);
  // ---- ground chunks ----
  bakesThisFrame = 0;
  const [bx0, by0, bx1, by1] = camera.bounds(2);
  const cx0 = Math.max(0, Math.floor(bx0 / CH)), cy0 = Math.max(0, Math.floor(by0 / CH));
  const cx1 = Math.min(Math.ceil(L.w / CH) - 1, Math.floor(bx1 / CH)), cy1 = Math.min(Math.ceil(L.h / CH) - 1, Math.floor(by1 / CH));
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const [ox, oy] = chunkOrigin(cx, cy);
    const sx = ox + camera.ox, sy = oy + camera.oy;
    if (sx > W || sy > H || sx + CH * TW < 0 || sy + CH * TH < 0) continue;
    let c = L.getChunk(cx, cy, false);
    if (!c && bakesThisFrame < 1) { c = L.getChunk(cx, cy, true); bakesThisFrame++; }
    if (c) ctx.drawImage(c, sx, sy);
  }
  // predictive bake: one chunk just outside the view per frame when idle
  if (!bakesThisFrame) {
    outer: for (let cy = cy0 - 1; cy <= cy1 + 1; cy++) for (let cx = cx0 - 1; cx <= cx1 + 1; cx++) {
      if (cx < 0 || cy < 0 || cx * CH >= L.w || cy * CH >= L.h) continue;
      if (!L.getChunk(cx, cy, false)) { L.getChunk(cx, cy, true); break outer; }
    }
  }
  const t = G.time;
  // ---- animated water / lava sparkles ----
  const tx0 = Math.max(0, bx0), ty0 = Math.max(0, by0), tx1 = Math.min(L.w - 1, bx1), ty1 = Math.min(L.h - 1, by1);
  const slot = Math.floor(t * 3);
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    const g = L.ground[y * L.w + x];
    if (g === T.SHALLOW || g === T.DEEP) {
      const h = hash2(x, y, slot);
      if (h < 0.16) {
        const [sx, sy] = camera.toScreen(x + 0.2 + hash2(x, y, slot + 1) * 0.6, y + 0.2 + hash2(y, x, slot + 2) * 0.6);
        ctx.fillStyle = '#bfe8e0'; ctx.fillRect(sx, sy, 2 + (h < 0.05 ? 1 : 0), 1);
      }
    } else if (g === T.LAVA) {
      const h = hash2(x, y, slot);
      if (h < 0.3) {
        const [sx, sy] = camera.toScreen(x + hash2(x, y, slot + 1), y + hash2(y, x, slot + 2));
        ctx.fillStyle = h < 0.1 ? '#fff0a0' : '#ffb03a'; ctx.fillRect(sx, sy, 2, 1);
      }
    }
  }
  // ---- ground-level effects (telegraphs, decals, shadows) ----
  for (const f of G.groundFx) f.draw(ctx);
  for (const e of G.entities) if (!e.hidden && e.shadow !== false && inView(e)) drawShadow(ctx, e);
  // ---- collect depth-sorted drawables ----
  drawList.length = 0;
  const focus = G.players.filter((p) => p.local && !p.dead);
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    const i = y * L.w + x;
    const b = L.block[i];
    if (b) {
      const s = blockSprite(b, L.blockVar[i], L.blockTop[b]);
      const [sx, sy] = camera.toScreen(x + 0.5, y + 0.5);
      drawList.push({ d: x + y + 1, img: s.c, x: sx - s.ax, y: sy - s.ay, occ: true });
    }
    const pi = L.propAt[i];
    if (pi >= 0) {
      const p = L.props[pi];
      if (!p.dead) {
        const s = propSprite(p.type, p.v);
        const [sx, sy] = camera.toScreen(p.x, p.y);
        const tall = s.c.height > 24;
        drawList.push({ d: p.x + p.y, img: s.c, x: sx - s.ax, y: sy - s.ay, occ: tall, sway: p.type === 'grass' || p.type === 'reeds', flame: p.type === 'brazier' ? 7 : p.type === 'torch' ? 4 : 0 });
      }
    }
  }
  for (const b of L.bigs) {
    const [sx, sy] = camera.toScreen(b.x0, b.y0);
    const s = b.sprite;
    const left = sx - s.ax, top = sy - s.ay;
    if (left > W || top > H || left + s.c.width < 0 || top + s.c.height < 0) continue;
    const w = b.x1 - b.x0, d = b.y1 - b.y0;
    const f = (k) => (k >= w - d ? 2 * w - k : 2 * d + k);
    // strips: k from -d to w in steps of 1 (16px)
    for (let k = -d; k < w; k++) {
      const depth = b.x0 + b.y0 + Math.min(f(k), f(k + 1)) - 0.01;
      const sxs = s.ax + k * (TW / 2);
      drawList.push({ d: depth, img: s.c, sx: sxs, sw: TW / 2, x: left + sxs, y: top, occ: true, big: b });
    }
    // edge strips for outline pixels
    drawList.push({ d: b.x0 + b.y0 + 2 * d - d - 0.02, img: s.c, sx: 0, sw: s.ax - d * (TW / 2), x: left, y: top });
    const rx = s.ax + w * (TW / 2);
    drawList.push({ d: b.x0 + b.y0 + 2 * w - w - 0.02, img: s.c, sx: rx, sw: s.c.width - rx, x: left + rx, y: top });
  }
  for (const e of G.entities) {
    if (e.hidden || !inView(e)) continue;
    drawList.push({ d: e.x + e.y + (e.depthBias || 0), ent: e });
  }
  drawList.sort((a, b) => a.d - b.d);
  // occlusion rectangles of local players
  const occRects = focus.map((p) => { const [sx, sy] = camera.toScreen(p.x, p.y); return [sx - 8, sy - 26, sx + 8, sy, p.x + p.y]; });
  for (const it of drawList) {
    if (it.ent) { it.ent.render(ctx); continue; }
    let alpha = 1;
    if (it.occ && occRects.length) {
      const w = it.sw || it.img.width;
      for (const r of occRects) {
        if (it.d > r[4] + 0.3 && it.x < r[2] && it.x + w > r[0] && it.y < r[3] && it.y + it.img.height - 6 > r[1]) {
          // only fade if the sprite pixels actually cover the player area vertically
          alpha = 0.42; break;
        }
      }
    }
    if (alpha < 1) ctx.globalAlpha = alpha;
    if (it.sw !== undefined) { if (it.sw > 0) ctx.drawImage(it.img, it.sx, 0, it.sw, it.img.height, it.x, it.y, it.sw, it.img.height); }
    else if (it.sway) {
      const off = Math.round(Math.sin(t * 2 + it.x * 0.3) * 0.7);
      ctx.drawImage(it.img, 0, 0, it.img.width, it.img.height - 4, it.x + off, it.y, it.img.width, it.img.height - 4);
      ctx.drawImage(it.img, 0, it.img.height - 4, it.img.width, 4, it.x, it.y + it.img.height - 4, it.img.width, 4);
    } else ctx.drawImage(it.img, it.x, it.y);
    if (it.flame) drawFlame(ctx, it.x + it.img.width / 2, it.y + it.flame, it.d);
    if (alpha < 1) ctx.globalAlpha = 1;
  }
  // ---- particles & air effects ----
  for (const f of G.airFx) f.draw(ctx);
  // ---- lighting ----
  const dk = G.darkness();
  if (dk > 0.02) {
    const lights = [];
    const flick = (l) => (l.flicker ? 1 - l.flicker * 0.25 * (0.5 + 0.5 * Math.sin(t * 9 + l.x * 3.1) * Math.sin(t * 5.3 + l.y)) : 1);
    for (const l of L.lights) {
      if (l.x < bx0 - 8 || l.x > bx1 + 8 || l.y < by0 - 8 || l.y > by1 + 8) continue;
      if (l.lantern && G.lanternPower !== undefined) {
        const [sx, sy] = camera.toScreen(l.x, l.y, l.z || 0);
        lights.push({ sx, sy, r: l.r * (0.45 + 0.55 * G.lanternPower) * flick(l), col: l.col, i: 1 });
        continue;
      }
      const [sx, sy] = camera.toScreen(l.x, l.y, l.z || 0);
      lights.push({ sx, sy, r: l.r * flick(l), col: l.col, i: l.i ?? 1 });
    }
    for (const e of G.entities) {
      if (!e.light || e.hidden) continue;
      const lr = typeof e.light === 'number' ? e.light : e.light.r;
      if (e.x < bx0 - 6 || e.x > bx1 + 6 || e.y < by0 - 6 || e.y > by1 + 6) continue;
      const [sx, sy] = camera.toScreen(e.x, e.y, 10);
      lights.push({ sx, sy, r: lr * (1 + Math.sin(t * 7 + e.id) * 0.03), col: e.lightCol || '#ffc860', i: e.lightI ?? 1 });
    }
    for (const f of G.airFx) if (f.light) { const [sx, sy] = camera.toScreen(f.x, f.y, f.z || 0); lights.push({ sx, sy, r: f.light, col: f.lightCol || '#ffb050', i: 0.9 }); }
    for (const f of G.groundFx) if (f.light) { const [sx, sy] = camera.toScreen(f.x, f.y, 0); lights.push({ sx, sy, r: f.light, col: f.lightCol || '#ffb050', i: 0.9 }); }
    renderLighting(ctx, dk, G.ambientTint(), lights);
  }
  if (G.buildMode) siege.drawCursor(ctx);
  // ---- overlays (damage numbers, health bars) ----
  G.frameLabels = [];
  for (const e of G.entities) if (!e.hidden && e.overlay && inView(e)) e.overlay(ctx);
  for (const f of G.textFx) f.draw(ctx);
  // vignette/screen flash
  if (G.flash > 0) { ctx.globalAlpha = Math.min(0.6, G.flash); ctx.fillStyle = G.flashCol || '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}

function drawFlame(ctx, x, y, seed) {
  const t = G.time * 10 + seed * 7;
  const h = 4 + Math.floor((Math.sin(t) + 1) * 1.5);
  ctx.fillStyle = '#c8402a'; ctx.fillRect(Math.round(x - 3), Math.round(y - h + 1), 6, h);
  ctx.fillStyle = '#ffb03a'; ctx.fillRect(Math.round(x - 2), Math.round(y - h), 4, h);
  ctx.fillStyle = '#fff0a0'; ctx.fillRect(Math.round(x - 1), Math.round(y - h + 2), 2, h - 2);
  if (Math.sin(t * 1.7) > 0.6) { ctx.fillStyle = '#ffb03a'; ctx.fillRect(Math.round(x + Math.sin(t) * 2), Math.round(y - h - 2), 1, 1); }
}
function inView(e) {
  const [sx, sy] = camera.toScreen(e.x, e.y);
  return sx > -80 && sx < gfx.W + 80 && sy > -40 && sy < gfx.H + 120;
}

function drawShadow(ctx, e) {
  const [sx, sy] = camera.toScreen(e.x, e.y);
  const r = (e.shadowR || e.r * 14 || 5);
  ctx.globalAlpha = 0.28;
  ellipse(ctx, sx, sy, r, r * 0.45, '#000000');
  ctx.globalAlpha = 1;
}

// prebake visible chunks (e.g. after teleport) so there is no pop-in
export function prebake(level, x, y, rad = 2) {
  const cx = Math.floor(x / CH), cy = Math.floor(y / CH);
  for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
    const a = cx + dx, b = cy + dy;
    if (a < 0 || b < 0 || a * CH >= level.w || b * CH >= level.h) continue;
    level.getChunk(a, b, true);
  }
}
