# WORKLOG (newest at bottom). Times EST. Start 2026-12-17 23:26, deadline 2026-12-18 11:26.

- 23:26 Start. Tooling: bun 1.4.3, python 3.14, chrome + playwright chromium cache, blender, aseprite, ffmpeg. No node.
- 23:30 Branch `wrecklight` claimed + pushed. Research sub-agents launched (design + tech).
- 23:38 PLAN.md, GOALS.md written.
- 23:40 Research digests saved to RESEARCH.md. Next: bake pipeline (tools/bake), renderer.
- 00:15 Creature art agent done (8 models). 00:25 bosses/pets, town props (70), wild props (61) done. Audio agent still running (src/audio/).
- 00:45 Sim written: src/sim/{world,player,enemies,bosses,objs,skills,story,interiors,items,actions,save,map,props}.ts. Headless smoke test OK (tools/test/smoke.ts).
- 00:55 Renderer + view + input + UI + main written. First frame renders (tools/test/shot.ts with GPU=gl real GPU headless). Stubs remaining: src/net/net.ts, src/ui/cards.ts, src/bot.ts.
  Build: `bun run tools/build.ts [--dev]`. Screenshot: `bun tools/test/shot.ts out.png --wait ms --js "code" --js2 "code"`.
