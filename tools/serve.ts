// Tiny static server for dist/ (dev + tests).
import { join, normalize } from 'node:path';
const ROOT = join(import.meta.dir, '..', 'dist');
/** `quietPads`: tests run on a machine with a real controller attached that other things move; hide it from the page unless the test brings its own emulated pads (window.__pads). */
export function serve(port = 0, quietPads = true) {
  return Bun.serve({
    port,
    async fetch(req) {
      let p = decodeURIComponent(new URL(req.url).pathname); if (p.endsWith('/')) p += 'index.html';
      const f = Bun.file(join(ROOT, normalize(p)));
      if (!(await f.exists())) return new Response('not found', { status: 404 });
      if (quietPads && p.endsWith('index.html')) { const html = (await f.text()).replace('<head>', "<head><script>if(!window.__pads){Object.defineProperty(Navigator.prototype,'getGamepads',{value:function(){return []},configurable:true});}</script>"); return new Response(html, { headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/html; charset=utf-8' } }); }
      return new Response(f, { headers: { 'Cache-Control': 'no-store' } });
    },
  });
}
if (import.meta.main) { const s = serve(+(process.argv[2] ?? 8177), false); console.log('http://localhost:' + s.port + '/'); }
