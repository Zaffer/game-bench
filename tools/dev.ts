// bun run dev: rebuild into .cache/dist on change and serve it on :8125
import { watch } from 'fs';
const root = new URL('..', import.meta.url).pathname; const build = () => Bun.spawnSync(['bun', 'tools/build.ts', '--dev'], { cwd: root, stdout: 'inherit', stderr: 'inherit' }); build();
let t: any; for (const d of ['src', 'public']) watch(root + d, { recursive: true }, () => { clearTimeout(t); t = setTimeout(build, 150); });
const port = +(process.env.PORT ?? 8125); Bun.serve({ port, async fetch(q) { const p = decodeURIComponent(new URL(q.url).pathname); if (p.includes('..')) return new Response('', { status: 400 }); const f = Bun.file(root + '.cache/dist' + (p.endsWith('/') ? p + 'index.html' : p)); return await f.exists() ? new Response(f, { headers: { 'cache-control': 'no-store' } }) : new Response('not found', { status: 404 }); } }); console.log(`http://localhost:${port}/`);
