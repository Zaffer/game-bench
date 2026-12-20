# Pixel-art pipeline: research findings

Tags: **[S]** = stated in a source below; **[D]** = our derived design rule (engineering judgment, not sourced; tune by eye).

## 1. Recommendations

### Sprite baker (3D -> pixels)
1. **Rasterise at final size, no AA, nearest sampling** [S: Dead Cells renders the mesh "very small, no antialiasing"]. Never render big and downscale. Bake per frame: albedo-index, **normal**, depth/height, and an ID mask [S: Dead Cells exports PNG + normal map, toon-shaded at runtime].
2. **Keep models primitive.** Dead Cells' hero is ~50 px tall and already uses crude geometry [S]. At our 24-32 px, use 8-12 boxes/capsules per character; exaggerate head (~1/3 of height), hands, weapon and lamp; no feature thinner than 2 px [D].
3. **Animate pose-to-pose on keyframes; add interpolated frames only before/after keys, never between** [S]. Attacks = key poses + VFX carrying motion [S]. Bake at 30 fps source timing [S], but hold poses: 3-4 key poses per attack, anticipation 2-4 frames, strike 1-2 frames with a smear quad, recovery 4-8 frames [D].
4. **Reuse rigs.** Swap armour/parts on one skeleton and recombine parts into new monsters: the single biggest time saver per Vasseur [S]. Design all humanoids on one rig; all four co-op players are palette/part swaps.
5. **Outlines from depth + normal buffers, 4-neighbour kernel (up/down/left/right) = exactly 1 px lines** [S]. Depth discontinuity -> silhouette outline; normal discontinuity on **convex** edges -> highlight line [S]. Outline colour = darkest ramp entry of the *local* material, not black; drop the outline on the lit side (selective outlining) [D].
6. **Flicker is the known unsolved defect of this pipeline** [S]. Mitigate at bake: snap the model root to whole pixels per frame, quantise bone rotations to ~5-7 degree steps, and run a pass deleting orphan pixels (pixels with no same-colour 4-neighbour) [D].
7. **Directions:** bake 8 facings for players/enemies, mirror to get 5 unique; 4 for props [D].

### Palette
8. **Ramps of 9 swatches, +20 degrees hue shift per step (the practical maximum)**; brightness rises monotonically and does not start at 0; saturation peaks mid-ramp and never hits 0 or 100%; larger saturation steps at the ends, smaller brightness steps near the top [S: Slynyrd]. Generate further ramps by rotating hue (8 ramps x 45 degrees) [S].
9. For Gloamwick: master palette of 48-64 colours; shadows shift toward blue-violet, highlights toward lamp amber; reserve the 3-4 most saturated warm colours **exclusively** for lamps/fire so light sources always read [D]. Store sprites as palette indices and resolve via a 256x1 LUT texture: gives free tinting, team colours and day/night swaps [D].
10. **Dithering:** only in light falloff and fog, via a 4x4 Bayer matrix anchored to world/screen-pixel coordinates; never on characters under ~32 px [D].

### Isometric conventions
11. **2:1 "2-step" lines (26.565 degrees, not 30)**; every ground edge follows it [S]. Even tile dimensions [S]: use 32x16 diamonds, with a 16 px height unit [D]. Bake camera: orthographic, yaw 45, pitch 30 degrees (yields exact 2:1 for a square ground plane).
12. **Depth sort by 3D boxes, not by screen Y.** Give each object a world AABB; two objects need ordering only if their screen hexagons overlap on x, y and h axes; the one separated on lower x / lower y / higher z is in front; then topological sort [S: Lebron]. Cycles are possible: detect and break by splitting the box [S]. Practical rule: **pre-split every multi-tile static prop into per-tile column slices at bake time** so runtime can sort by `(x+y, z)` alone, then write to a depth buffer [D].

### Renderer (WebGL2)
13. **Smooth scrolling without pixel creep:** snap the camera to the texel grid, render the low-res target 1 px oversized, then offset the upscale blit by the fractional snap error [S: Holland]. Upscale with `NEAREST` at integer factors only.
14. **Lighting:** accumulate lights into a low-res `RGBA8`/`RGBA16F` lightmap FBO (additive), then **quantise to 4-5 bands** with the Bayer threshold between bands; light sprites with baked normals (N.L, stepped) [S for normal-lit toon; banding D]. Smooth light attenuation over time to prevent band flicker when lamps flicker [S: Holland on shadow flicker].
15. **Fog (the Gloam):** 2-3 scrolling tileable noise layers at different speeds, thresholded into 3 opacity bands, drawn in the depth-sorted pass by height slab; lamps subtract from fog density via the same lightmap, so "light pushes fog back" is literally one texture [D].
16. **Day/night:** a 1D colour-grade LUT per time-of-day, lerped; apply *before* band quantisation so the result stays on-palette [D].

## 2. Pitfalls
- Downscaling/AA in the baker: produces mud and off-palette colours.
- Sorting isometric sprites by a single anchor Y: breaks for any footprint that is not 1x1.
- Uniform saturation/brightness steps in ramps: Slynyrd notes they do not give good results; curve them.
- Pure black outlines and unshifted (same-hue) ramps: flat, dirty look at night.
- Smooth gradients or bilinear filtering anywhere in the low-res target: breaks the pixel-art read.
- Tuning outline thresholds globally: they need per-asset tuning [S]; expose per-model parameters.
- Rotating/scaling sprites at runtime: bake rotations instead.
- Lighting after upscale: bands become screen-resolution, not pixel-resolution.

## 3. Sources
- Vasseur, "Art Design Deep Dive: Using a 3D pipeline for 2D animation in Dead Cells": https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-
- David Holland, "3D Pixel Art Rendering" (t3ssel8r-style): https://www.davidhol.land/articles/3d-pixel-art-rendering/
- Slynyrd, "Pixelblog 1: Color Palettes": https://www.slynyrd.com/blog/2018/1/10/pixelblog-1-color-palettes
- Slynyrd, "Pixelblog 41: Isometric Pixel Art": https://www.slynyrd.com/blog/2022/11/28/pixelblog-41-isometric-pixel-art
- Shaun Lebron, "Isometric Blocks" (depth sorting): https://shaunlebron.github.io/IsometricBlocks/
- Not fetched, for follow-up: Lospec palette list https://lospec.com/palette-list ; Dead Cells colour deep dive https://gamedeveloper.com/production/art-design-deep-dive-giving-back-colors-to-cryptic-worlds-in-i-dead-cells-i-
