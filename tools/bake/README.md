# Sprite bake pipeline (how to author models)

Sprites for WRECKLIGHT are **small procedural 3D models made of SDF primitives**, sphere-traced by `sdf.ts` from a fixed isometric camera into palette-indexed, outlined, un-antialiased pixel sprites. You write TypeScript that emits primitives; you never draw pixels by hand.

## World + camera conventions
- World axes: **+x = east, +y = south, +z = up**. 1 unit ≈ 1 m. A ground tile is 1×1 unit = 32×16 px diamond.
- Screen: `sx = (x - y) * 16`, `sy = (x + y) * 8 - z * 20`. So +x goes right-down, +y goes left-down. 1 unit of height = 20 px. A sphere of radius r is a circle of radius ≈ 22.6·r px. A 1.75 u tall person is ≈ 36 px tall.
- The camera looks from the south-east-above. Faces pointing +x, +y and +z are the visible ones. Light comes from the upper-left of the screen (already handled).
- Model origin (0,0,0) = the sprite anchor = the point on the ground where the thing stands. Build upward from z=0.
- `facing` (radians) is given to `build`; for 8-direction models wrap everything in `s.push(mRotZ(facing))` … `s.pop()`. In model space: **forward = +x, right = +y, up = +z**.

## API (see `sdf.ts`, `registry.ts`; working example: `humanoid.ts` + `m_people.ts`)
```ts
import { Scene, mat, mTrans, mRotX, mRotY, mRotZ } from './sdf';
import { reg, prop } from './registry';

const shell = mat('shellRed', { spec: 1 });        // mat(rampName, opts) — create materials ONCE at module top level
// opts: dither 0..1 (banding dither, good on big rocks/hulls), spec (shiny), emit:1 + flat:0..4 (glows in the dark, fixed shade),
//       bias (-2..2 shade offset), flat (fixed shade 0..4), pat:(lx,ly,lz,wx,wy,wz)=>number|{ramp?,bias?} (procedural pattern in prim-local space; return shade offset, e.g. plank lines)
// ramp names: src/shared/palette.ts (skin, oilskin, cloth, leather, wood, woodWet, woodPale, iron, brass, rust, rope, sail, stone, stoneWarm, slate, bone, glass, kelp, seagrass, coralPink, coralOrange, coralPurple, shellRed, shellBlue, shellGold, flesh, bloom, bloomDeep, feather, fur, furPale, eel, flame, glim, ink …). Do not edit the palette.

reg({
  name: 'scuttler', dirs: 8, shadow: 0.4,           // shadow = blob shadow radius in units
  anims: { idle: { n: 4, fps: 6, loop: true }, atk: { n: 6, fps: 14, loop: false } },
  opts: { cw: 64, ch: 56, ay: 40 },                 // render cell in px and anchor row (ax defaults to cw/2). Cell must contain every frame; sprites are auto-trimmed.
  build: (s, anim, frame, n, facing) => {
    s.push(mRotZ(facing));
    s.group(0.08);                                   // smooth-union group (k = blend radius) → organic shapes
    s.ellipsoid(0, 0, 0.25, 0.4, 0.34, 0.2, shell);  // x,y,z, rx,ry,rz, mat, [rot]
    s.endGroup();
    s.capsule(ax,ay,az, bx,by,bz, r, m);             // also: sphere(x,y,z,r,m), box(x,y,z,hx,hy,hz,m,round,[rot]),
    s.roundCone(ax,ay,az, bx,by,bz, r1, r2, m);      // cyl(a…,b…,r,m), cone(a…,b…,r1,r2,m), torus(x,y,z,R,r,m,[rot]),
    s.wedge(x,y,z,hx,hy,hz,m,[rot]);                 // gable roof: ridge along local y
    s.carveSphere / carveBox / carveEllipsoid(...)   // subtract from the CURRENT group (must be inside s.group)
    s.push(mTrans(..), mRotY(..)); …; s.pop();       // transform stack for limbs (mRotY(+a) pitches forward/down for +x)
    s.anchor('tip', x, y, z);                        // optional named attach point exported per frame
    s.pop();
  },
});
prop('rock_m1', 64, 64, (s, frame, n) => { … }, { ay: 48, shadow: 0, frames: 1 });  // static / looping prop helper (anim name 'idle')
```
Notes: prims outside a group are hard-unioned. Thin things (< 1 px ≈ 0.044 u) are auto-widened to stay continuous; keep rods ≥ 0.02 radius. Keep ~10–60 prims per model. `frame`/`n` → animate with `const t = frame / n` and sin/cos, or per-frame tables.

## Preview loop (do this a LOT — look at your sprites)
```bash
bun run tools/bake/main.ts --only scuttler --anims idle,atk --dirs all --scale 4   # writes .cache/preview/scuttler.png and prints its size
# --only takes comma-separated name PREFIXES. --dirs: 'all' or e.g. 1,3,6. Rows = anim × dir, columns = frames.
tools/crop.sh .cache/preview/x.png /your/scratch/out.png X Y W H [scale]            # crop if the sheet is > ~1500 px on a side, then view the PNG
```
Never view an image larger than ~1600 px on a side (it gets downscaled and you can't judge pixels) — crop instead. Do not run the full bake (no `--only`) — the main developer does that.

## Quality bar
- Must read instantly at 1× on a sand/teal background: strong silhouette, 3–4 value steps per material, one accent colour, no mush. Compare with the player sprite (`--only pl_cutlass --anims idle,a1 --dirs all`).
- Style: grounded maritime, slightly chunky/cute proportions, mature tone. Organic things use smooth groups; man-made things use boxes/cylinders with plank/brick `pat` lines.
- Animation: exaggerate. Attack anims have a clearly readable wind-up pose (frames 0–1), a fast strike (2–3) and recovery (4–5). Idle loops must loop cleanly.
- 8-dir models must look right from all 8 directions (check `--dirs all`).
- Emissive (`emit:1`) for lamps, bioluminescence, eyes of deep things — it glows at night in game.
- Only create/modify your own `m_*.ts` file (and helper files you create with your own prefix). Do not edit sdf.ts, registry.ts, humanoid.ts, palette.ts, main.ts or other agents' files. If a primitive is missing, compose it from existing ones.
