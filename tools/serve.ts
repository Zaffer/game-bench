// Tiny static file server for local play and tests.
//   bun run tools/serve.ts [dir=dist] [port=4173]
// No caching headers (every request revalidates), correct MIME types, directory -> index.html.
import { resolve, join, extname, sep } from 'node:path';
import { statSync } from 'node:fs';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

export interface StaticServer { port: number; url: string; dir: string; stop(): void }

/** Serve `dir` on `port` (0 = any free port). Returns the bound port and a stop() handle. */
export function start(dir = 'dist', port = 4173, opts: { quiet?: boolean; host?: string } = {}): StaticServer {
  const root = resolve(dir);
  const server = Bun.serve({
    port,
    hostname: opts.host ?? '127.0.0.1',
    fetch(req) {
      const url = new URL(req.url);
      let rel: string;
      try { rel = decodeURIComponent(url.pathname); } catch { return new Response('Bad request', { status: 400 }); }
      let path = resolve(join(root, rel));
      if (path !== root && !path.startsWith(root + sep)) return new Response('Forbidden', { status: 403 });
      let st: ReturnType<typeof statSync> | null = null;
      try { st = statSync(path); } catch { st = null; }
      if (st && st.isDirectory()) {
        if (!url.pathname.endsWith('/')) return Response.redirect(url.pathname + '/' + url.search, 302);
        path = join(path, 'index.html');
        try { st = statSync(path); } catch { st = null; }
      }
      if (!st || !st.isFile()) {
        if (!opts.quiet) console.log(`404 ${url.pathname}`);
        return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
      }
      const headers: Record<string, string> = {
        'Content-Type': MIME[extname(path).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      };
      if (req.method === 'HEAD') return new Response(null, { headers: { ...headers, 'Content-Length': String(st.size) } });
      return new Response(Bun.file(path), { headers });
    },
    error(e) { return new Response('Server error: ' + e.message, { status: 500 }); },
  });
  const bound = server.port ?? port;
  return { port: bound, url: `http://localhost:${bound}/`, dir: root, stop: () => server.stop(true) };
}

if (import.meta.main) {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const dir = args[0] ?? 'dist';
  const port = Number(args[1] ?? 4173);
  try { if (!statSync(resolve(dir)).isDirectory()) throw new Error('not a directory'); }
  catch { console.error(`[serve] "${dir}" does not exist - run \`bun run build\` first.`); process.exit(1); }
  const s = start(dir, port, { host: process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1' });
  console.log(`[serve] ${s.dir}\n[serve] ${s.url}   (agent mode: ${s.url}index.html?agent=1)`);
}
