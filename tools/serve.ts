import { existsSync } from "node:fs";
/** The dev build when there is one, else what ships. DIST=dir overrides. */
const D = process.env.DIST ?? (existsSync(".devdist/app.js") ? ".devdist" : "dist");
export const serve = (port = 0) => Bun.serve({ port, async fetch(q) { let p = decodeURIComponent(new URL(q.url).pathname); if (p.endsWith("/")) p += "index.html"; const f = Bun.file(D + p); return (await f.exists()) ? new Response(f, { headers: { "cache-control": "no-store" } }) : new Response("404", { status: 404 }); } });
if (import.meta.main) console.log("http://localhost:" + serve(+(process.argv[2] ?? 8123)).port);
