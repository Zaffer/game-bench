import { cpSync, mkdirSync, rmSync, readdirSync, statSync, existsSync } from "node:fs";
const dev = process.argv.includes("--dev"); mkdirSync("dist", { recursive: true });
for (const f of readdirSync("dist")) if (/^(app|sw).*\.js/.test(f)) rmSync("dist/" + f);
const r = await Bun.build({ entrypoints: ["src/main.ts"], outdir: "dist", naming: "app.js", target: "browser", minify: !dev, define: { DEV: dev ? "true" : "false", VERSION: JSON.stringify(process.env.VERSION ?? "1") } });
if (!r.success) { for (const l of r.logs) console.error(l); process.exit(1); }
if (existsSync("static")) cpSync("static", "dist", { recursive: true });
let n = 0; const walk = (d: string) => { for (const f of readdirSync(d)) { const p = d + "/" + f, s = statSync(p); if (s.isDirectory()) walk(p); else n += s.size; } }; walk("dist"); console.log("dist", (n / 1e6).toFixed(2), "MB");
