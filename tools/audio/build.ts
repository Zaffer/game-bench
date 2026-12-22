// bun tools/audio/build.ts [names…]  Renders music and sounds into static/audio. Slow; the results are committed.
import { mkdirSync } from "node:fs"; import { cpus } from "node:os";
mkdirSync("static/audio", { recursive: true }); const only = process.argv.slice(2); const { TRACKS } = await import("./music"); const jobs = [...Object.keys(TRACKS), "sfx"].filter((k) => !only.length || only.includes(k)); const t0 = performance.now(); let next = 0;
await Promise.all(Array.from({ length: Math.min(jobs.length, 6, cpus().length >> 1) }, async () => { while (next < jobs.length) { const k = jobs[next++]!; const p = Bun.spawn(["bun", "tools/audio/one.ts", k], { stdout: "inherit", stderr: "inherit" }); await p.exited; console.log(k, ((performance.now() - t0) / 1000).toFixed(1) + "s"); } }));
