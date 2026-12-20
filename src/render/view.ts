// View: camera follow (all local players) + per-frame submission of entities, shadows, lights, ground markers and Fx.
// Ground tiles, fringes, decos, fog and weather are drawn by the renderer itself (setArea/begin/end); the View only
// feeds it the dynamic world. render() never allocates: frame ids are cached per (sprite set, anim).
import { G } from '../core/game';
import { type Area, type Camera, type Entity, type SpriteOpts, type View, HALF_W, HALF_H, Z_PX, dir8, TEAM_PLAYER, TEAM_FOLK, TEAM_GLOAM } from '../core/types';
import type { RendererX } from './renderer';
import type { FxX } from './fx';

interface KB { kx?: number; ky?: number; mob?: { atk: { heavy?: boolean; guardBreak?: boolean } | null; phase: number; locked: boolean } | null }
interface AnimIds { ids: Int32Array; frames: number; dirs: number; loop: boolean }

const CAM_OMEGA = 9;            // spring stiffness (critically damped)
const LOOK_AHEAD = 0.22;        // seconds of player velocity the camera leads by
const LOOK_MAX = 1.4;           // tiles
const CULL_PX = 96;             // sprite pre-cull margin around the view
const SHADOW_COL = 0x0d0b14;
const HP_BACK = 0x1a1420, HP_FRONT = 0xc7383e;
const FRONT = Math.PI / 4;      // world angle that points straight down the screen
const TAU = Math.PI * 2;
const SLOT_LABEL = ['P1', 'P2', 'P3', 'P4'];

function hash1(n: number): number { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function noise1(t: number, seed: number): number {
  const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
  return (hash1(i + seed) * (1 - u) + hash1(i + 1 + seed) * u) * 2 - 1;
}

export function createView(): View {
  const camera: Camera = { x: 0, y: 0, z: 0, zoom: 1 };
  const drawCam: Camera = { x: 0, y: 0, z: 0, zoom: 1 };
  let cvx = 0, cvy = 0, lookX = 0, lookY = 0;
  let tgtX = 0, tgtY = 0, haveTarget = false;
  let lastT = 0, clock = 0;
  let lastArea: Area | null = null;
  let needSnap = true;

  const animCache = new Map<string, Map<string, AnimIds | null>>();
  const opt: SpriteOpts = { alpha: 1, tint: 0xffffff, flash: 0, scale: 1, flipX: false, accent: 0, emissive: false, outline: 0, rot: 0, depthBias: 0, sway: false };
  const dec: { r?: number; r2?: number; angle?: number; arc?: number; len?: number; width?: number; color: number; alpha: number; fill?: number } =
    { r: 0, r2: 0, angle: 0, arc: 0, len: undefined, width: undefined, color: 0, alpha: 0, fill: undefined };
  const topt: { alpha?: number; scale?: number; outline?: boolean; align?: 'center' | 'left' } = { alpha: 1, scale: 1, outline: true, align: 'center' };

  // ---------------------------------------------------------------------------------------------
  // animation frame lookup (allocates only the first time a (set, anim) pair is seen)
  // ---------------------------------------------------------------------------------------------
  function buildAnim(rx: RendererX, set: string, anim: string): AnimIds | null {
    const metas = G.atlas && G.atlas.anims ? G.atlas.anims[set] : undefined;
    if (!metas) return null;
    let name = anim, m = metas[name];
    if (!m) { name = 'idle'; m = metas[name]; }
    if (!m) { for (const k in metas) { name = k; m = metas[k]; break; } }
    if (!m) return null;
    const frames = Math.max(1, m.frames | 0), dirs = m.dirs === 8 ? 8 : 1;
    const ids = new Int32Array(frames * dirs);
    let any = false;
    for (let d = 0; d < dirs; d++) for (let i = 0; i < frames; i++) {
      const id = rx.frameId(`${set}/${name}/${d}/${i}`);
      ids[d * frames + i] = id;
      if (id >= 0) any = true;
    }
    if (!any) return null;
    // holes: fall back to the same frame of dir 0, then to the first frame that exists
    let first = -1;
    for (let i = 0; i < ids.length; i++) if (ids[i] >= 0) { first = ids[i]; break; }
    for (let d = 0; d < dirs; d++) for (let i = 0; i < frames; i++) {
      const k = d * frames + i;
      if (ids[k] < 0) ids[k] = ids[i] >= 0 ? ids[i] : first;
    }
    return { ids, frames, dirs, loop: !!m.loop };
  }
  function animIds(rx: RendererX, set: string, anim: string): AnimIds | null {
    let sm = animCache.get(set);
    if (!sm) { sm = new Map(); animCache.set(set, sm); }
    let a = sm.get(anim);
    if (a === undefined) { a = buildAnim(rx, set, anim); sm.set(anim, a); }
    return a;
  }
  function entityFrame(rx: RendererX, e: Entity): number {
    if (e.frame) return rx.frameId(e.frame);
    if (!e.sprite) return -1;
    const a = animIds(rx, e.sprite, e.anim);
    if (!a) return -1;
    let f = Math.floor(e.animFrame);
    if (!(f >= 0)) f = 0;
    if (f >= a.frames) f = a.loop ? f % a.frames : a.frames - 1;
    const d = a.dirs === 8 ? dir8(e.facing) : 0;
    return a.ids[d * a.frames + f];
  }

  // ---------------------------------------------------------------------------------------------
  // camera
  // ---------------------------------------------------------------------------------------------
  function findTarget(): void {
    const pl = G.players;
    let n = 0, sx = 0, sy = 0, vx = 0, vy = 0;
    if (pl) {
      for (let pass = 0; pass < 2 && n === 0; pass++) {
        for (let i = 0; i < pl.length; i++) {
          const p = pl[i];
          if (!p || p.remove || p.hidden) continue;
          if (pass === 0 && !(p.player && p.player.local)) continue;   // pass 1: nobody local -> follow whoever is there
          sx += p.x; sy += p.y; n++;
          if (!(p.player && p.player.downed)) { vx += p.vx; vy += p.vy; }
        }
      }
    }
    if (n === 0) { haveTarget = false; return; }
    haveTarget = true;
    tgtX = sx / n; tgtY = sy / n;
    let lx = (vx / n) * LOOK_AHEAD, ly = (vy / n) * LOOK_AHEAD;
    const lm = Math.hypot(lx, ly);
    if (lm > LOOK_MAX) { lx *= LOOK_MAX / lm; ly *= LOOK_MAX / lm; }
    tgtVX = lx; tgtVY = ly;
  }
  let tgtVX = 0, tgtVY = 0;

  function updateCamera(dt: number): void {
    findTarget();
    if (!haveTarget) return;
    if (needSnap) {
      needSnap = false;
      camera.x = tgtX; camera.y = tgtY; cvx = cvy = 0; lookX = lookY = 0;
      return;
    }
    const lk = Math.min(1, dt * 3.5);
    lookX += (tgtVX - lookX) * lk; lookY += (tgtVY - lookY) * lk;
    const tx = tgtX + lookX, ty = tgtY + lookY;
    // a teleport (respawn, door) should not drag the camera across the map
    if (Math.abs(tx - camera.x) + Math.abs(ty - camera.y) > 40) { camera.x = tx; camera.y = ty; cvx = cvy = 0; return; }
    const ex = Math.exp(-CAM_OMEGA * dt);
    let d = camera.x - tx, t = (cvx + CAM_OMEGA * d) * dt;
    cvx = (cvx - CAM_OMEGA * t) * ex; camera.x = tx + (d + t) * ex;
    d = camera.y - ty; t = (cvy + CAM_OMEGA * d) * dt;
    cvy = (cvy - CAM_OMEGA * t) * ex; camera.y = ty + (d + t) * ex;
  }

  // ---------------------------------------------------------------------------------------------
  // entities
  // ---------------------------------------------------------------------------------------------
  function flat(r: number, r2: number, color: number, alpha: number): void {
    dec.r = r; dec.r2 = r2; dec.angle = 0; dec.arc = 0; dec.color = color; dec.alpha = alpha; dec.fill = undefined;
  }

  function drawEntity(rx: RendererX, e: Entity, multi: boolean): void {
    if (e.hidden || e.remove) return;
    const x = e.x, y = e.y, z = e.z > 0 ? e.z : 0;

    const L = e.light;
    if (L) {
      let k = 1;
      if (L.flicker) k += L.flicker * (noise1(clock * 9, e.id * 7.31) * 0.6 + noise1(clock * 23, e.id * 3.17) * 0.4);
      rx.light(x, y, e.z + (L.z !== undefined ? L.z : e.height * 0.6), L.radius * (0.97 + 0.03 * k), L.color, L.intensity * k);
    }

    // cheap pre-cull (lights reach further than sprites, so they are submitted above)
    const sx = (x - y) * HALF_W - camPX, sy = (x + y) * HALF_H - camPY;
    if (sx < -CULL_PX || sx > viewW + CULL_PX || sy < -CULL_PX || sy - e.z * Z_PX > viewH + CULL_PX * 2) return;

    const alpha = e.alpha;
    if (!(alpha > 0.004)) return;

    if (e.shadow > 0) {
      const k = 1 / (1 + z * 0.9);
      flat(e.shadow * (0.55 + 0.45 * k), 0, SHADOW_COL, 0.34 * alpha * (0.4 + 0.6 * k));
      rx.decal('circle', x, y, dec);
    }

    const p = e.player;
    if (p) {
      const col = p.color || e.accent || 0xf2ead2;
      if (p.downed) {
        const pulse = 0.5 + 0.5 * Math.sin(clock * 5.5 + e.id);
        const r = e.radius + 0.42 + pulse * 0.14;
        flat(r, r - 0.09, 0xc7383e, 0.45 + 0.4 * pulse);
        rx.decal('ring', x, y, dec);
        if (p.reviveT > 0) {
          flat(e.radius + 0.34, e.radius + 0.16, 0xffe08a, 0.9);
          dec.angle = FRONT + Math.PI; dec.arc = Math.max(0.05, Math.min(1, p.reviveT) * TAU);
          rx.decal('ring', x, y, dec);
        }
        topt.alpha = 0.55 + 0.45 * pulse; topt.scale = 1; topt.outline = true; topt.align = 'center';
        rx.text('HELP!', x, y, e.z + Math.max(0.6, e.height * 0.7) + 0.35 + pulse * 0.06, 0xffe08a, topt);
      } else if (!e.dead) {
        const r = e.radius + 0.24;
        if (multi) {
          // co-op: a bold accent ring + soft disc + facing notch so 2-4 lamplighters read apart at a glance
          flat(r + 0.04, 0, col, 0.16 * alpha); rx.decal('circle', x, y, dec);
          flat(r + 0.06, r - 0.1, col, 0.9 * alpha); rx.decal('ring', x, y, dec);
          flat(r + 0.3, r + 0.1, col, 0.9 * alpha); dec.angle = e.facing; dec.arc = 0.5; rx.decal('ring', x, y, dec);
        } else {
          flat(r, r - 0.075, col, 0.5 * alpha);
          rx.decal('ring', x, y, dec);
        }
        if (multi) {
          topt.alpha = 0.8 * alpha; topt.scale = 1; topt.outline = true; topt.align = 'center';
          rx.text(SLOT_LABEL[p.slot & 3], x, y, e.z + e.height + 0.55, col, topt);
        }
      }
    } else if (e.kind === 'mob' && !e.dead && e.maxHp > 0 && e.hp < e.maxHp && e.hp > 0) {
      const r = e.radius + 0.3, f = e.hp / e.maxHp;
      flat(r, r - 0.1, HP_BACK, 0.55);
      dec.angle = FRONT; dec.arc = Math.PI * 0.9;
      rx.decal('ring', x, y, dec);
      flat(r, r - 0.1, HP_FRONT, 0.95);
      dec.angle = FRONT; dec.arc = Math.max(0.12, Math.PI * 0.9 * f);
      rx.decal('ring', x, y, dec);
    }

    const id = entityFrame(rx, e);
    if (id < 0) return;
    let dx = 0, dz = 0;
    if (e.shake > 0) {
      const t = Math.floor(clock * 45);
      dx = (hash1(t + e.id * 13.7) - 0.5) * 2 * e.shake / 32;
      dz = (hash1(t * 1.7 + e.id * 5.3) - 0.5) * e.shake / Z_PX;
    }
    opt.alpha = alpha;
    opt.tint = e.tint ? e.tint : 0xffffff;
    opt.flash = e.flash;
    opt.scale = e.scale > 0 ? e.scale : 1;
    opt.accent = e.accent;
    opt.emissive = e.emissive;
    opt.outline = e.outline;
    opt.rot = 0;
    const char = e.kind === 'mob' || !!p;
    if (char) {
      // hit reaction: a pop in size on the flash frame, a lean + slide along the knockback
      const kx = (e as KB).kx || 0, ky = (e as KB).ky || 0;
      if (e.flash > 0.05 && e.kind === 'mob') opt.scale *= 1 + 0.14 * e.flash * e.flash;
      const ks = (kx - ky) * 0.03;
      if (ks !== 0 && !e.dead) opt.rot = ks > 0.22 ? 0.22 : ks < -0.22 ? -0.22 : ks;
    }
    if (e.kind === 'mob' && !e.dead && e.team > TEAM_PLAYER && e.team !== TEAM_FOLK) {
      const m = (e as KB).mob;
      const wind = m && m.atk && m.phase === 0;
      if (wind) {
        // wind-up: the whole silhouette is edged hot, blinking faster as the blow comes (magenta = unblockable)
        const hot = m!.atk!.guardBreak ? 0xff4ad8 : m!.atk!.heavy ? 0xff5a4a : 0xffc04a;
        if (m!.locked || Math.sin(clock * 26) > -0.2) opt.outline = hot;
      } else if (!opt.outline && dark > 0.12) {
        opt.outline = e.team === TEAM_GLOAM ? (dark > 0.6 ? 0x9a7fd6 : 0x5b4690) : (dark > 0.6 ? 0xc98a5a : 0x7a5236);
      } else if (!opt.outline && e.team === TEAM_GLOAM) {
        opt.outline = 0x6a559c;     // daylight: a faint violet rim so gloam-things never melt into shade or fog
      }
      if (dark > 0.3 && !wind && e.height > 0.3) {
        // eyes in the dark: two emissive pixels where the head is, so a foe outside the pool is never just a smudge
        const cf = Math.cos(e.facing - FRONT), ex = Math.sin(e.facing - FRONT);
        if (cf > -0.35) {
          const hx = Math.round(-ex * 3), eyeCol = e.team === TEAM_GLOAM ? 0xe6d8ff : 0xffd27a;
          const ez = e.z + e.height * 0.78;
          rx.dot(x, y, ez, 1, eyeCol, 1, true, 0.35, hx - 2, 0); rx.dot(x, y, ez, 1, eyeCol, 1, true, 0.35, hx + 1, 0);
        }
      }
    } else if (p && !e.dead && dark > 0.45 && !opt.outline) {
      opt.outline = 0x2a2238;       // a quiet dark rim keeps the hero's shape off dark ground at night
    }
    if (char && !e.dead) {
      rx.charNext = true;
      const hostile = !p && e.team > TEAM_PLAYER && e.team !== TEAM_FOLK;
      if (p || hostile) rx.silhouette(id, x + dx, y - dx, e.z + dz, p ? (p.color || e.accent || 0xf2ead2) : (e.team === TEAM_GLOAM ? 0xc8a6ff : 0xff8a5a), false, opt.scale || 1);
    }
    rx.spriteId(id, x + dx, y - dx, e.z + dz, opt);
  }

  // ---------------------------------------------------------------------------------------------
  let camPX = 0, camPY = 0, viewW = 0, viewH = 0, dark = 0;

  function render(): void {
    const rx = G.renderer as RendererX;
    if (!rx) return;
    const now = performance.now() / 1000;
    const dt = lastT > 0 ? Math.min(0.1, Math.max(0, now - lastT)) : 0;
    lastT = now;
    clock = (clock + dt) % 4096;

    const area = G.area;
    if (area !== lastArea) {
      lastArea = area || null;
      if (area) rx.setArea(area);
      needSnap = true;
    }
    // agent step-lock: game time runs in bursts between frames, so a real-time spring would trail far behind — stay locked on
    if ((G as unknown as { agentLock?: boolean }).agentLock) needSnap = true;
    updateCamera(dt);

    // screen shake is applied in whole-pixel space on top of the smooth camera
    const fx = G.fx as FxX | null;
    const shx = fx && fx.shakeX ? fx.shakeX : 0, shy = fx && fx.shakeY ? fx.shakeY : 0;
    drawCam.x = camera.x + (shx / HALF_W + shy / HALF_H) * 0.5;
    drawCam.y = camera.y + (shy / HALF_H - shx / HALF_W) * 0.5;
    drawCam.z = camera.z; drawCam.zoom = camera.zoom;

    rx.begin(drawCam, G.env);
    viewW = rx.viewW; viewH = rx.viewH;
    camPX = (drawCam.x - drawCam.y) * HALF_W - viewW * 0.5;
    camPY = (drawCam.x + drawCam.y) * HALF_H - drawCam.z * Z_PX - viewH * 0.5;

    {
      // how dark is the world right now (0 day .. 1 deep night): drives rim lights and eye glints
      const am = G.env ? G.env.ambient : 0xffffff;
      const lum = (((am >>> 16) & 255) * 0.3 + ((am >>> 8) & 255) * 0.5 + (am & 255) * 0.2) / 255;
      dark = lum >= 0.8 ? 0 : lum <= 0.35 ? 1 : (0.8 - lum) / 0.45;
    }
    if (area) {
      const pl = G.players;
      let locals = 0;
      if (pl) for (let i = 0; i < pl.length; i++) if (pl[i] && !pl[i].remove) locals++;
      const multi = locals > 1;
      const es = area.entities;
      for (let i = 0, n = es.length; i < n; i++) { const e = es[i]; if (e) drawEntity(rx, e, multi); }
    }
    if (fx) fx.draw(rx);
    rx.end();

    if (G.audio) G.audio.setListener(camera.x, camera.y);
  }

  return {
    init(): void { needSnap = true; lastArea = null; lastT = 0; },
    render,
    camera,
    snap(): void {
      needSnap = true;
      findTarget();
      if (haveTarget) { camera.x = tgtX; camera.y = tgtY; cvx = cvy = 0; lookX = lookY = 0; needSnap = false; }
    },
  };
}
