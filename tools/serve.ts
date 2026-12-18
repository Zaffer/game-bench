// Tiny static server for dist/ (dev + tests).
import { join, normalize } from 'node:path';
const ROOT = join(import.meta.dir, '..', 'dist');
export function serve(port = 0) {
  return Bun.serve({
    port,
    async fetch(req) {
      let p = decodeURIComponent(new URL(req.url).pathname); if (p.endsWith('/')) p += 'index.html';
      const f = Bun.file(join(ROOT, normalize(p)));
      if (!(await f.exists())) return new Response('not found', { status: 404 });
      return new Response(f, { headers: { 'Cache-Control': 'no-store' } });
    },
  });
}
if (import.meta.main) { const s = serve(+(process.argv[2] ?? 8177)); console.log('http://localhost:' + s.port + '/'); }
