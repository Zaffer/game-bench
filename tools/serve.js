// Tiny static server: bun tools/serve.js [dir=dist] [port=8080]
import { join, normalize } from 'node:path';
const dir = join(process.cwd(), process.argv[2] || 'dist');
const port = +(process.argv[3] || 8080);
export function makeServer(dir, port) { // dir: absolute path
  return Bun.serve({
    port,
    async fetch(req) {
      let p = decodeURIComponent(new URL(req.url).pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = Bun.file(join(dir, normalize(p)));
      if (!(await f.exists())) return new Response('404', { status: 404 });
      return new Response(f, { headers: { 'Cache-Control': 'no-store' } });
    },
  });
}
if (import.meta.main) { makeServer(dir, port); console.log(`serving ${dir} on http://localhost:${port}`); }
