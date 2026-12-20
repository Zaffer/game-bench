// Scratch render check: fake area + fake entities through the real renderer / fx / view.
import { G } from '../../../src/core/game';
import type { Area, Entity, AtlasData } from '../../../src/core/types';
import { TILES } from '../../../src/content/tiles';
import { createRenderer, createFx, createView } from '../../../src/render/index';

function ent(id: number, kind: Entity['kind'], x: number, y: number, frame: string | null): Entity {
  return { id, kind, def: 'x', x, y, z: 0, vx: 0, vy: 0, vz: 0, radius: 0.3, height: 1.4, facing: 0, team: 0, sprite: '', frame, anim: 'idle', animFrame: 0,
    flash: 0, tint: 0xffffff, alpha: 1, scale: 1, accent: 0, shadow: 0.4, shake: 0, light: null, emissive: false, outline: 0, hidden: false,
    hp: 10, maxHp: 10, dead: false, remove: false, freeze: 0 };
}
async function main() {
  const q = new URLSearchParams(location.search);
  const N = +(q.get('n') || 60);
  const atlas: AtlasData = await fetch('./assets/atlas.json').then(r => r.json());
  const img = new Image(); img.src = './assets/atlas.png'; await img.decode();
  // synthetic anim set (no character art in this bake): alias static frames
  const src = ['prop/scarecrow', 'prop/statue_keeper'];
  atlas.anims.fake = { idle: { frames: 2, fps: 2, loop: true, dirs: 8 } };
  for (let d = 0; d < 8; d++) for (let i = 0; i < 2; i++) atlas.frames[`fake/idle/${d}/${i}`] = atlas.frames[src[i]];
  G.atlas = atlas; (G as any).tiles = TILES; (G as any).dev = true;
  const W = 256, H = 256;
  const area: Area = { id: 't', name: 't', w: W, h: H, outdoor: true, ground: new Uint8Array(W * H), variant: new Uint8Array(W * H), flags: new Uint8Array(W * H),
    elev: new Uint8Array(W * H), fog: new Float32Array(W * H), decos: [], decoVersion: 1, tilesVersion: 1, entities: [], ambient: null };
  const names = ['grass', 'meadow', 'dirt', 'path', 'cobble', 'water', 'shallows', 'sand', 'gloamrot', 'flagstone'];
  const idOf = (n: string) => TILES.find(t => t.name === n)!.id;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let t = 'grass';
    const dx = x - 128, dy = y - 128;
    if (Math.abs(dy - 6) < 2) t = 'path';
    if (Math.hypot(dx + 8, dy + 7) < 4.5) t = 'water'; else if (Math.hypot(dx + 8, dy + 7) < 6) t = 'shallows';
    if (dx > 5 && dx < 12 && dy > -9 && dy < -2) t = 'cobble';
    if (Math.hypot(dx - 2, dy - 12) < 4) t = 'gloamrot';
    if ((x >> 4) % 3 === 2 && (y >> 4) % 3 === 2 && Math.hypot(dx, dy) > 20) t = names[(x >> 4) % names.length];
    area.ground[i] = idOf(t); area.variant[i] = (x * 7 + y * 13) & 3;
    const f = 1 - Math.hypot(dx - 6, dy - 6) / 9; area.fog[i] = Math.max(0, Math.min(1, f * 1.6));
    if (Math.hypot(dx, dy) > 26) area.fog[i] = 0.9;
  }
  const D = area.decos;
  D.push({ frame: 'prop/house_a', x: 124.5, y: 124.5, fw: 3, fh: 3, fadeWhenBehind: true });
  D.push({ frame: 'prop/lamp_post_lit', x: 129.5, y: 126.5 }, { frame: 'prop/lamp_post_lit', x: 133.5, y: 133.5 });
  D.push({ frame: 'prop/barrel', x: 127.5, y: 123.5 }, { frame: 'prop/well', x: 136.5, y: 122.5, fw: 2, fh: 2 });
  let s = 12345; const r = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let i = 0; i < 4000; i++) { const x = r() * W, y = r() * H; if (Math.hypot(x - 128, y - 128) > 9) D.push({ frame: r() < 0.5 ? 'prop/oak_a' : 'prop/pine_a', x, y, sway: true, fadeWhenBehind: true }); }
  G.area = area;
  const pc = [0xef6e5a, 0x7ab8c8];
  for (let i = 0; i < 2; i++) {
    const p = ent(1 + i, 'player', 127 + i * 2.5, 128.5 + i, null); p.sprite = 'fake'; p.accent = pc[i];
    p.light = { radius: 4.5, color: 0xffd9a0, intensity: 1.1, flicker: 0.15 };
    p.player = { slot: i, name: 'p', color: pc[i], local: true, inputSlot: i, downed: i === 1, reviveT: i ? 0.4 : 0 } as any;
    area.entities.push(p); G.players.push(p);
  }
  const lamp = ent(900, 'prop', 129.5, 126.5, null); lamp.shadow = 0; lamp.light = { radius: 6, color: 0xffc070, intensity: 1.3, flicker: 0.1, z: 2 }; area.entities.push(lamp);
  const lamp2 = ent(901, 'prop', 133.5, 133.5, null); lamp2.shadow = 0; lamp2.light = { radius: 6, color: 0xffc070, intensity: 1.3, z: 2 }; area.entities.push(lamp2);
  const mobs: Entity[] = [];
  for (let i = 0; i < N; i++) {
    const m = ent(10 + i, 'mob', 128 + (r() - 0.5) * 18, 128 + (r() - 0.5) * 18, i % 3 ? 'prop/barrel' : null);
    if (!m.frame) m.sprite = 'fake';
    m.hp = 2 + (i % 9); m.vx = r() - 0.5; m.vy = r() - 0.5; if (i === 3) { m.flash = 1; } if (i === 4) m.outline = 0xffe08a; if (i === 5) m.shake = 3; if (i === 6) m.sprite = 'missing_set';
    mobs.push(m); area.entities.push(m);
  }
  // walk-behind probes around the 3x3 house
  for (const [x, y] of [[123.5, 125.5], [125.5, 123.2], [128.2, 126], [126, 128.2]] as const) { const e = ent(800 + x, 'npc', x, y, 'prop/scarecrow'); e.outline = 0x7ab8c8; area.entities.push(e); }
  G.env.ambient = q.get('day') ? 0xffffff : 0x4a4a78; G.env.gloam = 0.6; G.env.weather = (q.get('w') as any) || 'clear';
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  G.renderer = createRenderer(); G.renderer.init(canvas, atlas, img);
  G.fx = createFx(); G.view = createView(); G.view.init();
  let frames = 0, acc = 0, worst = 0, last = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const m of mobs) { m.x += m.vx * dt; m.y += m.vy * dt; m.animFrame += dt * 2; m.facing += dt; if (Math.abs(m.x - 128) > 10) m.vx = -m.vx; if (Math.abs(m.y - 128) > 10) m.vy = -m.vy; }
    if (frames % 30 === 0) {
      G.fx.burst('ember', 129.5, 126.5, 2, 6); G.fx.burst('spark', 131, 130, 0.5, 8); G.fx.burst('gloam', 134, 134, 0.3, 5);
      G.fx.floatText('12', 130, 129, 1.4, 0xf2ead2); G.fx.slash(127, 128.5, 0.7, 0.6, 2, 1.3, 0xffe08a, 0.5);
    }
    if (frames % 120 === 0) { G.fx.telegraph('circle', 131, 131, { r: 1.6, color: 0xc7383e }, 1.5); G.fx.telegraph('cone', 126, 131, { r: 3, angle: 1, arc: 1, color: 0xf5a93b }, 1.5); }
    G.fx.update(dt);
    const t0 = performance.now(); G.view.render(); const t = performance.now() - t0;
    if (frames > 30) { acc += t; worst = Math.max(worst, t); }
    frames++;
    (window as any).stats = { frames, avg: acc / Math.max(1, frames - 31), worst, ...(G.renderer as any).debugStats(), vw: G.renderer.viewW, vh: G.renderer.viewH, scale: G.renderer.scale, cam: G.view.camera.x };
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
main().catch(e => { console.error('BOOT', e && e.stack || e); });
