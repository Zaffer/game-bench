// Vale generator — scenery scatter: dense walls from masks, clumped biome dressing on open ground.
import { Gen, W, H, T, REGION, WALL, LOW, M_NONE, M_WOOD, M_PINE, M_CRAG, M_BRAMBLE, K_OPEN, fbm, hash2 } from './core';

export function scatter(g: Gen): void {
  const openNear = (x: number, y: number): boolean => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      if (g.mask[yy * W + xx] === M_NONE) return true;
    }
    return false;
  };
  const tree = (f: string, x: number, y: number, h: number) =>
    g.deco('prop/' + f, x + 0.5 + (h - 0.5) * 0.3, y + 0.5 + (hash2(x, y, 5) - 0.5) * 0.3, { fadeWhenBehind: true, flipX: hash2(x, y, 9) < 0.5 });
  const soft = (f: string, x: number, y: number, sway = false) => g.deco('prop/' + f, x + 0.5, y + 0.5, sway ? { sway: true } : undefined);
  const hard = (f: string, x: number, y: number, fl: number, fade = false) => { g.solid[y * W + x] |= fl; g.deco('prop/' + f, x + 0.5, y + 0.5, fade ? { fadeWhenBehind: true, flipX: hash2(x, y, 9) < 0.5 } : undefined); };

  // depth of every wall cell from open ground (two-pass chamfer): deep interiors get sparse / no scenery
  const depth = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) depth[i] = g.mask[i] === M_NONE ? 0 : 60;
  for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; depth[i] = Math.min(depth[i], depth[i - 1] + 1, depth[i - W] + 1, depth[i - W - 1] + 1, depth[i - W + 1] + 1); }
  for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x >= 1; x--) { const i = y * W + x; depth[i] = Math.min(depth[i], depth[i + 1] + 1, depth[i + W] + 1, depth[i + W + 1] + 1, depth[i + W - 1] + 1); }

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, m = g.mask[i], h = hash2(x, y, 101);
    if (m !== M_NONE) {
      const dp = depth[i], edge = dp <= 1 && openNear(x, y);
      const on = edge || (dp <= 4 ? ((x + y) & 1) === 0 : dp <= 14 ? (x & 1) === 0 && (y & 1) === 0 : false);
      if (m === M_BRAMBLE) { g.solid[i] |= LOW; soft('bramble', x, y); continue; }
      g.solid[i] |= WALL;
      if (!on) continue;
      if (m === M_WOOD) tree(h < 0.12 ? 'birch_a' : h < 0.56 ? 'oak_a' : 'oak_b', x, y, h);
      else if (m === M_PINE) tree(h < 0.5 ? 'pine_a' : 'pine_b', x, y, h);
      else if (m === M_CRAG) g.deco('prop/' + (h < 0.5 ? 'cliff_a' : 'cliff_b'), x + 0.5, y + 0.5, { fadeWhenBehind: true });
      continue;
    }
    if (g.keep[i] > K_OPEN || g.solid[i]) continue;
    const t = g.g[i], reg = g.region[i], c = fbm(x, y, 0.08, 2, 77), wet = t === T.water || t === T.shallows;
    if (t === T.water || t === T.planks || t === T.path || t === T.cobble || t === T.flagstone) continue;
    if (g.keep[i] === K_OPEN) {            // verges & clearings: soft dressing only
      if (wet) { if (h < 0.3) soft(h < 0.15 ? 'reeds_a' : 'reeds_b', x, y, true); continue; }
      if (reg === REGION.thornwood) { if (h < 0.1) soft(h < 0.05 ? 'tallgrass_a' : 'tallgrass_b', x, y, true); else if (h < 0.125) soft('mushrooms_glow', x, y); else if (h < 0.15) soft('flowers_a', x, y); else if (h < 0.17) soft('bush_a', x, y); }
      else if (reg === REGION.marsh) { if (h < 0.18) soft(h < 0.09 ? 'reeds_a' : 'reeds_b', x, y, true); }
      else if (reg === REGION.village) { if (h < 0.025) soft('flowers_a', x, y); }
      else if (reg === REGION.quarry) { /* bare */ }
      else if (h < 0.06) soft(h < 0.03 ? 'tallgrass_a' : 'tallgrass_b', x, y, true);
      continue;
    }
    switch (reg) {
      case REGION.marsh:
        if (wet) { if (c > 0.48 && h < 0.4) soft(h < 0.2 ? 'reeds_a' : 'reeds_b', x, y, true); }
        else if (c > 0.55 && h < 0.42) soft(h < 0.2 ? 'reeds_a' : 'reeds_b', x, y, true);
        else if (h > 0.985) hard('willow_a', x, y, WALL, true);
        else if (h > 0.972) hard('dead_tree_a', x, y, WALL, true);
        else if (h > 0.94 && fbm(x, y, 0.07, 2, 88) > 0.62) hard(h > 0.955 ? 'gravestone_b' : 'grave_cross', x, y, LOW);
        break;
      case REGION.quarry:
        if (c > 0.62 && h < 0.2) hard(h < 0.1 ? 'rock_a' : 'rock_b', x, y, LOW);
        else if (h > 0.992) hard('crystal_a', x, y, LOW);
        break;
      case REGION.rise:
        if (wet) break;
        if (h > 0.982) hard(h > 0.991 ? 'dead_tree_a' : 'dead_tree_b', x, y, WALL, true);
        else if (c > 0.6 && h < 0.3) soft(h < 0.15 ? 'tallgrass_a' : 'tallgrass_b', x, y, true);
        else if (h > 0.968) hard(h > 0.975 ? 'boulder_moss' : 'rock_b', x, y, LOW);
        else if (h > 0.962) hard('gravestone_a', x, y, LOW);
        break;
      case REGION.shore:
        if (!wet && h < 0.03) hard('rock_a', x, y, LOW);
        break;
      case REGION.village: break;
      default:                              // road fields, homestead, stray thornwood floor
        if (wet) { if (h < 0.3) soft('reeds_a', x, y, true); break; }
        if (c > 0.6) { if (h < 0.2) hard(h < 0.1 ? 'oak_a' : h < 0.17 ? 'oak_b' : 'birch_a', x, y, WALL, true); else if (h < 0.3) soft(h < 0.25 ? 'bush_a' : 'bush_b', x, y); }
        else if (c < 0.38) { if (h < 0.45) soft(h < 0.22 ? 'tallgrass_a' : 'tallgrass_b', x, y, true); }
        else if (h > 0.99) hard('rock_a', x, y, LOW);
        else if (h > 0.965) soft('flowers_a', x, y);
        else if (h > 0.96) hard('stump', x, y, LOW);
    }
  }
}
