// Renderer: low-res pixel canvas, chunk-cached iso terrain, depth-sorted sprites, lighting, weather.
import { G } from './state.js';
import { makeCanvas, textSprite, tinted, P } from './pixel.js';
import { TERRAIN, T } from './sprites_world.js';
import { OBJ, CHUNK } from './world.js';
import { hash2, clamp, lerp, TAU } from './util.js';

export const R = {
  cv: null, ctx: null, W: 480, H: 270, scale: 4, dpr: 1,
  camX: 0, camY: 0, cx: 0, cy: 0, // cx,cy = camera centre in world coords
  shake: 0, shakeX: 0, shakeY: 0,
  fade: 0, fadeTarget: 0, fadeCol: '#0d0a12', flash: 0, flashCol: '#ffffff', hurt: 0,
  frame: 0, fps: 60, drawMs: 0,
  zoom: 1, viewR: 17,
};
const PAD = 22;
let light, lctx;
const chunks = new Map();
let keepR = 3, keepMax = 70; // cache reach in chunks; grows with the view so a wide or zoomed-out screen never evicts what it is drawing
let chunkMap = null;
const lightSprites = new Map();
const weatherP = [];

export function toScreen(x, y, z = 0) { return [Math.round((x - y) * 16 - R.camX), Math.round((x + y) * 8 - z - R.camY)]; }
export function toWorld(sx, sy) { const a = (sx + R.camX) / 16, b = (sy + R.camY) / 8; return [(a + b) / 2, (b - a) / 2]; }
R.toScreen = toScreen; R.toWorld = toWorld;
// client (CSS px) -> world
export function clientToWorld(cx, cy) {
  const r = R.cv.getBoundingClientRect();
  return toWorld(((cx - r.left) / r.width) * R.W, ((cy - r.top) / r.height) * R.H);
}

export function initRender(canvas) {
  R.cv = canvas; R.ctx = canvas.getContext('2d', { alpha: false });
  light = makeCanvas(8, 8); lctx = light.getContext('2d');
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
}

export function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 4);
  const pw = Math.max(320, Math.round(window.innerWidth * dpr)), ph = Math.max(200, Math.round(window.innerHeight * dpr));
  const minD = Math.min(pw, ph), maxD = Math.max(pw, ph);
  let s = Math.max(1, Math.round(minD / (288 / R.zoom)));
  // Zoom-out limit: the view may not exceed 720 px on its long side AND 405 px on its short side. Up to 16:9 that is
  // the old 720 px rule; wider screens keep the same height and simply see more to the sides (21:9, 32:9, ...).
  while ((maxD / s > 720 && minD / s > 405) || maxD / s > 1600) s++;
  R.scale = s; R.dpr = dpr;
  R.W = Math.ceil(pw / s); R.H = Math.ceil(ph / s);
  R.cv.width = R.W; R.cv.height = R.H;
  R.cv.style.width = (R.W * s) / dpr + 'px'; R.cv.style.height = (R.H * s) / dpr + 'px';
  light.width = R.W; light.height = R.H;
  R.ctx.imageSmoothingEnabled = false;
  R.viewR = Math.hypot((R.W / 16 + R.H / 8) / 4, (R.H / 8 - R.W / 16) / 4); // world tiles from the camera to a screen corner
  // UI scale: root font-size follows the viewport so DOM UI reads equally on phones, desktops and TVs
  const vw = window.innerWidth, vh = window.innerHeight;
  const base = clamp(Math.min(vw / 72, vh / 56), 12.5, 48) * (G.settings.uiScale || 1);
  document.documentElement.style.fontSize = base.toFixed(2) + 'px';
  document.documentElement.classList.toggle('portrait', vh > vw * 1.1);
  document.documentElement.classList.toggle('compact', vh < 480 || vw < 520);
  // Wide screens: the HUD lives in a centred 16:9 area so bars and the minimap stay near the action, not in the far
  // corners. The "HUD width" setting spreads it back out toward the screen edges.
  const hudW = Math.min(vw, lerp(vh * 16 / 9, vw, clamp(G.settings.hudWide ?? 0, 0, 1)));
  document.documentElement.style.setProperty('--hud-inset', Math.max(0, (vw - hudW) / 2).toFixed(1) + 'px');
  document.documentElement.classList.toggle('wide', vw > vh * 16 / 9 + 1);
}
// is a world point inside the view (plus pad screen pixels)? Uses the camera centre, so screen shake does not matter.
export function onScreen(x, y, pad = 0) {
  return Math.abs(((x - y) - (R.cx - R.cy)) * 16) < R.W / 2 + pad && Math.abs(((x + y) - (R.cx + R.cy)) * 8) < R.H / 2 + pad;
}
R.onScreen = onScreen;

// ---- chunk cache ---------------------------------------------------------------------------
function buildChunk(map, cx, cy) {
  const S = G.S;
  const cv = makeCanvas(CHUNK * 32, CHUNK * 16 + PAD);
  const g = cv.getContext('2d');
  const x0 = cx * CHUNK, y0 = cy * CHUNK, W = map.w, H = map.h;
  const ter = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? (map.outdoor ? T.DEEP : 0) : map.t[y * W + x]);
  const NB = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let y = y0; y < y0 + CHUNK; y++) for (let x = x0; x < x0 + CHUNK; x++) {
    if (x >= W || y >= H) continue;
    const t = map.t[y * W + x];
    if (!t) continue;
    const px = ((x - x0) - (y - y0)) * 16 - 16 + CHUNK * 16, py = ((x - x0) + (y - y0)) * 8 + PAD;
    g.drawImage(S.tiles[t][(hash2(x, y, 1) * 4) | 0], px, py);
    const def = TERRAIN[t];
    for (let e = 0; e < 4; e++) {
      const nt = ter(x + NB[e][0], y + NB[e][1]);
      if (nt === t) continue;
      const nd = TERRAIN[nt];
      if (def.water && !def.slow && nd.walk && !nd.water) { // shoreline
        const sh = t === T.LAVA ? null : (nt === T.MUD || nt === T.ASH ? S.shoreDark[e][0] : S.shore[e][(hash2(x, y, e) * 2) | 0]);
        if (sh) g.drawImage(sh, px, py);
      } else if (nd.pri > def.pri && nd.pri > 0 && S.fringe[nt] && !(def.water && !def.slow)) {
        g.drawImage(S.fringe[nt][e][(hash2(x, y, e + 5) * 2) | 0], px, py);
      } else if (def.slow && nd.pri > 0 && S.fringe[nt]) {
        g.drawImage(S.fringe[nt][e][(hash2(x, y, e + 5) * 2) | 0], px, py);
      }
    }
  }
  // flat decor
  for (let y = y0; y < y0 + CHUNK; y++) for (let x = x0; x < x0 + CHUNK; x++) {
    if (x >= W || y >= H) continue;
    const o = map.o[y * W + x];
    if (!o || OBJ[o].kind !== 'flat') continue;
    const d = OBJ[o], s = d.spr[map.ov[y * W + x] % d.spr.length];
    const px = ((x - x0) - (y - y0)) * 16 + CHUNK * 16, py = ((x - x0) + (y - y0)) * 8 + PAD + 8;
    g.drawImage(s.c, px - s.ax, py - s.ay);
  }
  return cv;
}
function getChunk(map, cx, cy) {
  const key = cx + ',' + cy;
  let c = chunks.get(key);
  if (!c) {
    if (chunks.size > keepMax) { // evict far chunks
      const pcx = Math.floor(R.cx / CHUNK), pcy = Math.floor(R.cy / CHUNK);
      for (const k of chunks.keys()) { const [a, b] = k.split(',').map(Number); if (Math.abs(a - pcx) > keepR || Math.abs(b - pcy) > keepR) chunks.delete(k); }
    }
    c = buildChunk(map, cx, cy);
    chunks.set(key, c);
  }
  return c;
}
export function invalidateChunks() { chunks.clear(); }

function lightSprite(color) {
  let s = lightSprites.get(color);
  if (s) return s;
  const n = 96;
  s = makeCanvas(n, n);
  const g = s.getContext('2d');
  // stepped radial falloff for a pixel-art feel
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const t = 1 - i / steps;
    g.globalAlpha = 0.2;
    g.fillStyle = color;
    g.beginPath(); g.ellipse(n / 2, n / 2, (n / 2) * t, (n / 2) * t, 0, 0, TAU); g.fill();
  }
  lightSprites.set(color, s);
  return s;
}

function ambientColor() {
  const m = G.map;
  if (!m) return null;
  if (!m.outdoor) { const d = m.dark; return [Math.round(lerp(255, 34, d)), Math.round(lerp(255, 30, d)), Math.round(lerp(255, 58, d))]; }
  const t = G.dayTime;
  const K = [[0, [62, 72, 140]], [0.17, [62, 72, 140]], [0.24, [250, 190, 160]], [0.31, [255, 255, 255]], [0.67, [255, 255, 255]], [0.745, [255, 176, 128]], [0.82, [62, 72, 140]], [1, [62, 72, 140]]];
  for (let i = 0; i < K.length - 1; i++) {
    if (t >= K[i][0] && t <= K[i + 1][0]) {
      const f = (t - K[i][0]) / (K[i + 1][0] - K[i][0] || 1);
      return [0, 1, 2].map((k) => Math.round(lerp(K[i][1][k], K[i + 1][1][k], f)));
    }
  }
  return [255, 255, 255];
}
export function isNight() { const t = G.dayTime; return t > 0.8 || t < 0.2; }

// world-space polygon helpers for telegraphs
function ellipsePath(ctx, x, y, r, r2 = r) {
  const [sx, sy] = toScreen(x, y);
  ctx.beginPath(); ctx.ellipse(sx, sy, r * 22.63, r2 * 11.31, 0, 0, TAU);
}
function polyPath(ctx, pts) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) { const [sx, sy] = toScreen(pts[i][0], pts[i][1]); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); }
  ctx.closePath();
}
function zonePath(ctx, z) {
  if (z.shape === 'circle') ellipsePath(ctx, z.x, z.y, z.r);
  else if (z.shape === 'cone') {
    const pts = [[z.x, z.y]];
    const n = 10;
    for (let i = 0; i <= n; i++) { const a = z.ang - z.arc / 2 + (z.arc * i) / n; pts.push([z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * z.r]); }
    polyPath(ctx, pts);
  } else if (z.shape === 'line') {
    const dx = Math.cos(z.ang), dy = Math.sin(z.ang), nx = -dy * z.w / 2, ny = dx * z.w / 2;
    polyPath(ctx, [[z.x + nx, z.y + ny], [z.x + dx * z.len + nx, z.y + dy * z.len + ny], [z.x + dx * z.len - nx, z.y + dy * z.len - ny], [z.x - nx, z.y - ny]]);
  } else if (z.shape === 'ring') {
    const [sx, sy] = toScreen(z.x, z.y);
    ctx.beginPath(); ctx.ellipse(sx, sy, z.r * 22.63, z.r * 11.31, 0, 0, TAU); ctx.ellipse(sx, sy, Math.max(0.1, z.r - z.w) * 22.63, Math.max(0.1, z.r - z.w) * 11.31, 0, 0, TAU, true);
  }
}

export function spr(s, sx, sy, alpha) {
  const ctx = R.ctx;
  if (alpha !== undefined && alpha < 1) { ctx.globalAlpha = alpha; ctx.drawImage(s.c, sx - s.ax, sy - s.ay); ctx.globalAlpha = 1; }
  else ctx.drawImage(s.c, sx - s.ax, sy - s.ay);
}
R.spr = spr;
// rotated sprite about its anchor (nearest-neighbour)
export function sprRot(s, sx, sy, ang, flip) {
  const ctx = R.ctx;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(s.c, -s.ax, -s.ay); ctx.restore();
}
R.sprRot = sprRot;
export function text(str, sx, sy, color = '#ffffff', scale = 1, outline = P.ink) {
  const s = textSprite(str, color, outline, scale);
  R.ctx.drawImage(s.c, Math.round(sx - s.w / 2), Math.round(sy - s.h));
}
R.text = text;

const rowBuckets = [];
let glowList = [];

export function addGlow(x, y, z, r, color, a = 0.5) { glowList.push([x, y, z, r, color, a]); }
R.addGlow = addGlow;

export function render(dt) {
  const t0 = performance.now();
  const ctx = R.ctx, map = G.map, S = G.S;
  R.frame++;
  if (!map) { ctx.fillStyle = '#0d0a12'; ctx.fillRect(0, 0, R.W, R.H); return; }
  if (chunkMap !== map || chunkMap.version !== R._ver) { chunks.clear(); chunkMap = map; R._ver = map.version; }
  if (map.dirtyChunks.size) { for (const k of map.dirtyChunks) chunks.delete(k); map.dirtyChunks.clear(); }
  // camera
  R.shake = Math.max(0, R.shake - dt * 28);
  const sh = R.shake * (G.settings.shake ?? 1);
  R.shakeX = sh ? Math.round((Math.random() - 0.5) * sh) : 0; R.shakeY = sh ? Math.round((Math.random() - 0.5) * sh) : 0;
  R.camX = Math.round((R.cx - R.cy) * 16 - R.W / 2) + R.shakeX;
  R.camY = Math.round((R.cx + R.cy) * 8 - R.H / 2 - 8) + R.shakeY;
  const time = G.time;

  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = map.bg; ctx.fillRect(0, 0, R.W, R.H);

  // --- ground chunks
  const corners = [toWorld(0, 0), toWorld(R.W, 0), toWorld(0, R.H), toWorld(R.W, R.H)];
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
  for (const c of corners) { minx = Math.min(minx, c[0]); maxx = Math.max(maxx, c[0]); miny = Math.min(miny, c[1]); maxy = Math.max(maxy, c[1]); }
  const c0x = Math.max(0, Math.floor(minx / CHUNK) - 1), c1x = Math.min(Math.ceil(map.w / CHUNK) - 1, Math.floor(maxx / CHUNK) + 1);
  const c0y = Math.max(0, Math.floor(miny / CHUNK) - 1), c1y = Math.min(Math.ceil(map.h / CHUNK) - 1, Math.floor(maxy / CHUNK) + 1);
  { const span = Math.max(c1x - c0x, c1y - c0y); keepR = Math.max(3, Math.ceil(span / 2) + 1); keepMax = Math.max(70, (span + 1) * (span + 1) + 16); }
  for (let s = c0x + c0y; s <= c1x + c1y; s++) for (let cx = c0x; cx <= c1x; cx++) {
    const cy = s - cx; if (cy < c0y || cy > c1y) continue;
    const sx = (cx * CHUNK - cy * CHUNK) * 16 - CHUNK * 16 - R.camX, sy = (cx * CHUNK + cy * CHUNK) * 8 - PAD - R.camY;
    if (sx > R.W || sy > R.H || sx + CHUNK * 32 < 0 || sy + CHUNK * 16 + PAD < 0) continue;
    ctx.drawImage(getChunk(map, cx, cy), sx, sy);
  }

  // --- visible tile rows
  const aMin = Math.floor(R.camY / 8) - 2, aMax = Math.ceil((R.camY + R.H) / 8) + 8;
  const bMin = Math.floor(R.camX / 16) - 2, bMax = Math.ceil((R.camX + R.W) / 16) + 2;
  const rows = aMax - aMin + 1;
  for (let i = 0; i < rows; i++) { if (rowBuckets[i]) rowBuckets[i].length = 0; else rowBuckets[i] = []; }
  const bucket = (d, item) => { const i = clamp(Math.ceil(d - 1) - 1 - aMin, 0, rows - 1); rowBuckets[i].push(item); };

  // animated water sparkles / lava
  const sparkF = Math.floor(time * 2.5);
  for (let a = aMin; a <= aMax - 6; a++) for (let b = bMin + ((a + bMin) & 1); b <= bMax; b += 2) {
    const x = (a + b) >> 1, y = (a - b) >> 1;
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
    const t = map.t[y * map.w + x];
    if (t === T.WATER || t === T.DEEP || t === T.BOG) {
      const h = hash2(x, y, 99);
      if (h < 0.22) { const f = (sparkF + Math.floor(h * 40)) % 6; if (f < 3) { const s = S.sparkle[f]; ctx.drawImage(s.c, (x - y) * 16 - R.camX - 4 + ((h * 97) % 9) - 4, (x + y) * 8 - R.camY + 6 + ((h * 61) % 5)); } }
    } else if (t === T.LAVA) {
      const h = hash2(x, y, 98);
      if (h < 0.3) { const f = (sparkF + Math.floor(h * 40)) % 4; if (f < 2) { const s = S.lavaGlow[f]; ctx.drawImage(s.c, (x - y) * 16 - R.camX - 4 + ((h * 97) % 9) - 4, (x + y) * 8 - R.camY + 5 + ((h * 61) % 5)); } }
    }
  }

  // --- ground effects: zones (telegraphs + persistent), shadows
  for (const z of G.zones) {
    const p = z.delay > 0 ? 1 - z.t / z.delay : 1;
    if (z.t > 0) { // warning phase
      zonePath(ctx, z);
      ctx.fillStyle = z.col || 'rgba(230,60,50,0.16)'; ctx.fill('evenodd');
      ctx.strokeStyle = z.edge || 'rgba(255,90,70,0.75)'; ctx.lineWidth = 1; ctx.stroke();
      // fill-in indicator grows toward trigger time
      if (z.shape === 'circle') { ellipsePath(ctx, z.x, z.y, z.r * p); ctx.fillStyle = z.col2 || 'rgba(255,90,60,0.3)'; ctx.fill(); }
      else if (z.shape === 'cone') { zonePath(ctx, { ...z, r: z.r * p }); ctx.fillStyle = z.col2 || 'rgba(255,90,60,0.3)'; ctx.fill(); }
      else if (z.shape === 'line') { zonePath(ctx, { ...z, len: z.len * p }); ctx.fillStyle = z.col2 || 'rgba(255,90,60,0.3)'; ctx.fill(); }
    } else if (z.dur > 0) { // lingering ground effect
      zonePath(ctx, z);
      ctx.fillStyle = z.gcol || 'rgba(240,120,50,0.25)'; ctx.fill('evenodd');
      if (z.gedge) { ctx.strokeStyle = z.gedge; ctx.lineWidth = 1; ctx.stroke(); }
    }
  }
  // interact highlight ring
  if (G.focus) { const f = G.focus; ellipsePath(ctx, f.x, f.y, 0.55 + Math.sin(time * 5) * 0.04); ctx.strokeStyle = 'rgba(248,201,106,0.9)'; ctx.lineWidth = 1; ctx.stroke(); }
  if (G.player && G.player.target && G.player.target.hp > 0) { const f = G.player.target; ellipsePath(ctx, f.x, f.y, f.r + 0.18); ctx.strokeStyle = 'rgba(255,110,90,0.85)'; ctx.lineWidth = 1; ctx.stroke(); }
  if (G.moveMarker && G.moveMarker.t > 0) { const f = G.moveMarker; ellipsePath(ctx, f.x, f.y, 0.3 * (f.t / 0.5)); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.stroke(); }

  glowList = [];
  // shadows
  ctx.fillStyle = 'rgba(20,16,30,0.35)';
  const shadow = (e) => {
    if (e.noShadow || e.dead) return;
    const [sx, sy] = toScreen(e.x, e.y);
    if (sx < -30 || sy < -30 || sx > R.W + 30 || sy > R.H + 30) return;
    const r = (e.r || 0.3) * 16 * (e.z ? Math.max(0.5, 1 - e.z / 60) : 1);
    ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.45, 0, 0, TAU); ctx.fill();
  };
  for (const e of G.ents) shadow(e);
  if (G.player) shadow(G.player);
  for (const p of G.projs) if (p.z > 2) { const [sx, sy] = toScreen(p.x, p.y); ctx.fillRect(sx - 1, sy, 3, 1); }

  // --- collect dynamic drawables into rows
  for (const e of G.ents) bucket(e.x + e.y + (e.depthBias || 0), e);
  if (G.player) bucket(G.player.x + G.player.y, G.player);
  for (const p of G.projs) bucket(p.x + p.y, p);
  for (const d of G.drops) bucket(d.x + d.y, d);
  for (const f of G.fx) bucket(f.x + f.y + (f.bias || 0), f);
  for (const it of map.inter) { if (!it.hidden) bucket(it.x + it.y, it); }
  for (const pr of map.props) bucket(pr.x + pr.y + (pr.w + pr.d) / 2, pr);

  const pl = G.player;
  let plS = null;
  if (pl) plS = toScreen(pl.x, pl.y);
  const plD = pl ? pl.x + pl.y : 0;
  const animF = Math.floor(time * 6);

  for (let a = aMin; a <= aMax; a++) {
    // static objects on this row
    for (let b = bMin + ((a + bMin) & 1); b <= bMax; b += 2) {
      const x = (a + b) >> 1, y = (a - b) >> 1;
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      const i = y * map.w + x, o = map.o[i];
      if (!o) continue;
      const d = OBJ[o];
      if (d.kind === 'flat') continue;
      const s = d.anim ? d.spr[(animF + x) % d.spr.length] : d.spr[map.ov[i] % d.spr.length];
      if (d.kind === 'block') {
        ctx.drawImage(s.c, (x - y) * 16 - R.camX - s.ax, (x + y) * 8 - R.camY - s.ay);
      } else {
        const sx = (x - y) * 16 - R.camX, sy = (x + y) * 8 + 8 - R.camY;
        if (d.fade && pl && a + 1 > plD && Math.abs(sx - plS[0]) < s.w * 0.4 && plS[1] < sy - 2 && plS[1] > sy - s.h * 0.7) { ctx.globalAlpha = 0.4; ctx.drawImage(s.c, sx - s.ax, sy - s.ay); ctx.globalAlpha = 1; }
        else ctx.drawImage(s.c, sx - s.ax, sy - s.ay);
      }
      if (d.light) glowList.push([x + 0.5, y + 0.5, 12, d.light[0], d.light[1], 0.0]);
    }
    const list = rowBuckets[a - aMin];
    if (list.length > 1) list.sort((p, q) => (p.x + p.y + (p.depthBias || 0)) - (q.x + q.y + (q.depthBias || 0)));
    for (const e of list) {
      if (e.spr && e.w !== undefined && e.d !== undefined) { // building prop
        const [sx, sy] = toScreen(e.x, e.y);
        const hide = pl && pl.x > e.x - 2.5 && pl.x < e.x + e.w && pl.y > e.y - 2.5 && pl.y < e.y + e.d && (pl.x < e.x || pl.y < e.y);
        if (hide) ctx.globalAlpha = 0.45;
        ctx.drawImage(e.spr.c, sx - e.spr.ax, sy - e.spr.ay);
        ctx.globalAlpha = 1;
        continue;
      }
      const [sx, sy] = toScreen(e.x, e.y, e.z || 0);
      if (sx < -80 || sy < -40 || sx > R.W + 80 || sy > R.H + 90) continue;
      if (e.render) e.render(ctx, sx, sy, R);
    }
  }

  // --- particles
  for (const p of G.parts) {
    const [sx, sy] = toScreen(p.x, p.y, p.z);
    if (sx < 0 || sy < 0 || sx >= R.W || sy >= R.H) continue;
    ctx.fillStyle = p.c;
    if (p.a !== undefined) ctx.globalAlpha = clamp(p.a * (p.life / p.max), 0, 1);
    ctx.fillRect(sx, sy, p.s, p.s);
    if (p.a !== undefined) ctx.globalAlpha = 1;
  }

  // --- lighting
  const amb = ambientColor();
  const dark = amb ? 1 - (amb[0] + amb[1] + amb[2]) / 765 : 0;
  R.darkness = dark;
  if (dark > 0.02) {
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgb(${amb[0]},${amb[1]},${amb[2]})`; lctx.fillRect(0, 0, R.W, R.H);
    lctx.globalCompositeOperation = 'lighter';
    const addLight = (x, y, z, r, col, inten = 1) => {
      const [sx, sy] = toScreen(x, y, z);
      const rw = r * 22.6, rh = r * 14;
      if (sx + rw < 0 || sy + rh < 0 || sx - rw > R.W || sy - rh > R.H) return;
      lctx.globalAlpha = clamp(inten, 0, 1);
      lctx.drawImage(lightSprite(col), sx - rw, sy - rh, rw * 2, rh * 2);
    };
    const flick = 1 + Math.sin(time * 11) * 0.03 + Math.sin(time * 23) * 0.02;
    if (pl) addLight(pl.x, pl.y, 10, (pl.lightR || 5.2) * flick, '#ffd9a0', 1);
    for (const l of map.lights) addLight(l.x, l.y, l.z || 10, l.r * (l.flicker ? flick : 1), l.c || '#ffcf80', l.i || 1);
    for (const g of glowList) addLight(g[0], g[1], g[2], g[3], g[4], 1);
    for (const it of map.inter) if (it.light && !it.hidden) addLight(it.x, it.y, 10, it.light * flick, it.lightCol || '#ffcf80', 1);
    for (const e of G.ents) if (e.light) addLight(e.x, e.y, (e.z || 0) + 8, e.light, e.lightCol || '#ffcf80', 0.9);
    for (const p of G.projs) if (p.light) addLight(p.x, p.y, p.z || 8, p.light, p.lightCol || '#ffcf80', 0.9);
    for (const f of G.fx) if (f.light) addLight(f.x, f.y, f.z || 8, f.light * (f.life / f.max), f.lightCol || '#ffcf80', 0.9);
    lctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(light, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  // emissive glows (fires, magic) on top of lighting
  ctx.globalCompositeOperation = 'lighter';
  for (const g of glowList) {
    if (!g[5]) continue;
    const [sx, sy] = toScreen(g[0], g[1], g[2]);
    const rw = g[3] * 16;
    if (sx + rw < 0 || sy + rw < 0 || sx - rw > R.W || sy - rw > R.H) continue;
    ctx.globalAlpha = g[5];
    ctx.drawImage(lightSprite(g[4]), sx - rw, sy - rw * 0.8, rw * 2, rw * 1.6);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

  // --- x-ray silhouette so the hero is never lost behind scenery
  if (pl && pl.render && !pl.dead) { ctx.globalAlpha = 0.25; pl.render(ctx, plS[0], plS[1] - (pl.z || 0), R, true); ctx.globalAlpha = 1; }

  // --- a small chevron orbiting the hero points at the tracked objective when it is far away
  if (pl && !pl.dead && G.questDir && G.questDir.d > 7) {
    const q = G.questDir, pulse = 1 + Math.sin(time * 5) * 0.08;
    const dx = (Math.cos(q.a) - Math.sin(q.a)), dy = (Math.cos(q.a) + Math.sin(q.a)) * 0.5, l = Math.hypot(dx, dy) || 1;
    const ux = dx / l, uy = dy / l, cx2 = plS[0] + ux * 26 * pulse, cy2 = plS[1] - 8 + uy * 26 * pulse;
    ctx.beginPath(); ctx.moveTo(cx2 + ux * 5, cy2 + uy * 5); ctx.lineTo(cx2 - ux * 3 - uy * 4, cy2 - uy * 3 + ux * 4); ctx.lineTo(cx2 - ux * 1, cy2 - uy * 1); ctx.lineTo(cx2 - ux * 3 + uy * 4, cy2 - uy * 3 - ux * 4); ctx.closePath();
    ctx.fillStyle = 'rgba(242,193,78,0.9)'; ctx.fill(); ctx.strokeStyle = 'rgba(26,20,35,0.9)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // --- overhead UI in world space
  for (const e of G.ents) if (e.overhead) { const [sx, sy] = toScreen(e.x, e.y, e.z || 0); if (sx > -40 && sy > -20 && sx < R.W + 40 && sy < R.H + 60) e.overhead(ctx, sx, sy, R); }
  for (const it of map.inter) if (it.overhead && !it.hidden) { const [sx, sy] = toScreen(it.x, it.y); if (sx > -40 && sy > -20 && sx < R.W + 40 && sy < R.H + 60) it.overhead(ctx, sx, sy, R); }
  for (const d of G.drops) if (d.overhead) { const [sx, sy] = toScreen(d.x, d.y); if (sx > -40 && sy > -20 && sx < R.W + 40 && sy < R.H + 40) d.overhead(ctx, sx, sy, R); }
  if (G.drawOver) G.drawOver(ctx); // build mode: the cursor tile and a ghost of the piece
  if (G.net && G.net.peers) for (const id in G.net.peers) { const p = G.net.peers[id]; if (p.map === map.id && p.render) { const [sx, sy] = toScreen(p.x, p.y); p.render(ctx, sx, sy, R); } }
  for (const f of G.floaters) {
    const [sx, sy] = toScreen(f.x, f.y, f.z);
    const k = f.t / f.life;
    const s = textSprite(f.text, f.color, P.ink, f.scale || 1);
    ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
    const pop = f.t < 0.08 ? 1 : 0;
    ctx.drawImage(s.c, Math.round(sx - s.w / 2), Math.round(sy - s.h - pop));
  }
  ctx.globalAlpha = 1;

  // --- weather (screen space)
  drawWeather(ctx, dt);

  // --- screen effects
  if (R.hurt > 0) { R.hurt = Math.max(0, R.hurt - dt * 2.2); vignette(ctx, 0.3, 0.62, '200,30,30', 0.55 * R.hurt); }
  if (pl && pl.hp > 0 && pl.hp / pl.maxHp < 0.3) { const k = (0.3 - pl.hp / pl.maxHp) / 0.3 * (0.5 + 0.2 * Math.sin(time * 6)); vignette(ctx, 0.35, 0.65, '160,20,30', 0.4 * k); }
  if (R.flash > 0) { R.flash = Math.max(0, R.flash - dt * 3); ctx.globalAlpha = R.flash * 0.7; ctx.fillStyle = R.flashCol; ctx.fillRect(0, 0, R.W, R.H); ctx.globalAlpha = 1; }
  if (R.fade !== R.fadeTarget) R.fade = R.fade < R.fadeTarget ? Math.min(R.fadeTarget, R.fade + dt * 3.2) : Math.max(R.fadeTarget, R.fade - dt * 2.4);
  if (R.fade > 0) { ctx.globalAlpha = R.fade; ctx.fillStyle = R.fadeCol; ctx.fillRect(0, 0, R.W, R.H); ctx.globalAlpha = 1; }
  R.drawMs = lerp(R.drawMs, performance.now() - t0, 0.05);
}

// Edge tint. Up to 16:9 it is a circle sized from the view; on wider screens that circle is stretched sideways into an
// ellipse, so the warning still frames the whole view instead of flooding the sides and missing the top and bottom.
function vignette(ctx, inner, outer, rgb, alpha) {
  const we = Math.min(R.W, R.H * 16 / 9);
  ctx.save(); ctx.translate(R.W / 2, R.H / 2); ctx.scale(R.W / we, 1);
  const g = ctx.createRadialGradient(0, 0, R.H * inner, 0, 0, we * outer);
  g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},${alpha})`);
  ctx.fillStyle = g; ctx.fillRect(-we / 2, -R.H / 2, we, R.H); ctx.restore();
}

function drawWeather(ctx, dt) {
  const w = G.weather;
  if (!w || !w.type) { weatherP.length = 0; return; }
  const want = Math.round(w.amount * (R.W * R.H) / 2600);
  while (weatherP.length < want) weatherP.push({ x: Math.random() * R.W, y: Math.random() * R.H, v: 0.6 + Math.random() * 0.8, p: Math.random() * 6 });
  while (weatherP.length > want) weatherP.pop();
  const dx = R.camX - (R._wx ?? R.camX), dy = R.camY - (R._wy ?? R.camY);
  R._wx = R.camX; R._wy = R.camY;
  for (const p of weatherP) {
    p.x -= dx; p.y -= dy;
    if (w.type === 'rain') { p.x -= 60 * dt * p.v; p.y += 240 * dt * p.v; ctx.fillStyle = 'rgba(170,200,230,0.55)'; ctx.fillRect(p.x | 0, p.y | 0, 1, 3); }
    else if (w.type === 'snow') { p.p += dt * 2; p.x += Math.sin(p.p) * 12 * dt - 6 * dt; p.y += 26 * dt * p.v; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(p.x | 0, p.y | 0, p.v > 1 ? 2 : 1, p.v > 1 ? 2 : 1); }
    else if (w.type === 'ash') { p.p += dt * 1.5; p.x += Math.sin(p.p) * 10 * dt + 8 * dt; p.y += 16 * dt * p.v; ctx.fillStyle = p.v > 1.15 ? 'rgba(242,154,74,0.9)' : 'rgba(150,140,145,0.7)'; ctx.fillRect(p.x | 0, p.y | 0, 1, 1); }
    else if (w.type === 'leaf') { p.p += dt * 2; p.x += Math.sin(p.p) * 14 * dt + 10 * dt; p.y += 14 * dt * p.v; ctx.fillStyle = p.v > 1 ? 'rgba(148,197,92,0.8)' : 'rgba(99,160,74,0.8)'; ctx.fillRect(p.x | 0, p.y | 0, 2, 1); }
    else if (w.type === 'mote') { p.p += dt; p.x += Math.sin(p.p * 1.3) * 6 * dt; p.y -= 8 * dt * p.v; ctx.fillStyle = `rgba(183,131,230,${0.4 + 0.4 * Math.sin(p.p * 3)})`; ctx.fillRect(p.x | 0, p.y | 0, 1, 1); }
    else if (w.type === 'firefly') { p.p += dt; p.x += Math.sin(p.p * 1.1) * 8 * dt; p.y += Math.cos(p.p * 0.9) * 6 * dt; const a = 0.5 + 0.5 * Math.sin(p.p * 4); if (a > 0.4) { ctx.fillStyle = `rgba(248,240,140,${a})`; ctx.fillRect(p.x | 0, p.y | 0, 1, 1); } }
    if (p.y > R.H + 4) { p.y = -4; p.x = Math.random() * R.W; } else if (p.y < -6) { p.y = R.H + 2; p.x = Math.random() * R.W; }
    if (p.x < -4) p.x += R.W + 8; else if (p.x > R.W + 4) p.x -= R.W + 8;
  }
}

// HP bar helper used by entities
export function hpBar(ctx, sx, sy, w, frac, col = '#e0524a', back = '#1a1423') {
  ctx.fillStyle = back; ctx.fillRect(sx - w / 2 - 1, sy - 1, w + 2, 4);
  ctx.fillStyle = '#3a2a34'; ctx.fillRect(sx - w / 2, sy, w, 2);
  ctx.fillStyle = col; ctx.fillRect(sx - w / 2, sy, Math.ceil(w * clamp(frac, 0, 1)), 2);
}
R.hpBar = hpBar;
export { tinted };
