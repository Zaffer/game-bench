import { cpSync, mkdirSync, rmSync, readdirSync, statSync, existsSync } from "node:fs";
const dev = process.argv.includes("--dev"); mkdirSync("dist", { recursive: true });
for (const f of readdirSync("dist")) if (/^(app|sw).*\.js/.test(f)) rmSync("dist/" + f);
const r = await Bun.build({ entrypoints: ["src/main.ts"], outdir: "dist", naming: "app.js", target: "browser", minify: !dev, define: { DEV: dev ? "true" : "false", VERSION: JSON.stringify(process.env.VERSION ?? "1") } });
if (!r.success) { for (const l of r.logs) console.error(l); process.exit(1); }
if (existsSync("static")) cpSync("static", "dist", { recursive: true });
// Offline: the page and sounds first, music as it is needed or in quiet moments.
const files: string[] = []; const ls = (d: string, b = "") => { for (const f of readdirSync(d).sort()) { const p = d + "/" + f; if (statSync(p).isDirectory()) ls(p, b + f + "/"); else if (!/^(sw\.js|AGENTS\.md|game\.json)$/.test(b + f)) files.push(b + f); } }; ls("dist"); const hash = new Bun.CryptoHasher("sha1"); for (const f of files) hash.update(new Uint8Array(await Bun.file("dist/" + f).arrayBuffer())); const v = hash.digest("hex").slice(0, 10); const late = files.filter((f) => /audio\/(?!sfx)/.test(f)), core = files.filter((f) => !late.includes(f));
await Bun.write("dist/sw.js", `const C="coalbearers:${v}",CORE=${JSON.stringify(["./", ...core])},LATE=${JSON.stringify(late)};
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("coalbearers:")&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);if(r.method!=="GET"||!u.href.startsWith(self.registration.scope))return;e.respondWith(caches.open(C).then(async c=>{const k=r.mode==="navigate"?"./":r;const m=await c.match(k,{ignoreSearch:true});if(m)return m;const n=await fetch(r);if(n.ok&&n.status===200)c.put(k,n.clone());return n;}).catch(()=>fetch(r)));});
self.addEventListener("message",e=>{if(e.data==="late")e.waitUntil(caches.open(C).then(async c=>{for(const u of LATE)if(!await c.match(u))try{await c.add(u)}catch{}}));});
`);
let n = 0; const walk = (d: string) => { for (const f of readdirSync(d)) { const p = d + "/" + f, s = statSync(p); if (s.isDirectory()) walk(p); else n += s.size; } }; walk("dist"); console.log("dist", (n / 1e6).toFixed(2), "MB");
