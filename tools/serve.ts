// Tiny static server. usage: bun tools/serve.ts [root] [port] [prefix]
// With a prefix the game is served at /<prefix>/ and "/" is a stub site root, which is how it is deployed.
const root = process.argv[2] ?? new URL('..', import.meta.url).pathname;
const port = +(process.argv[3] ?? 47811);
const prefix = process.argv[4] ?? '';
Bun.serve({
  port, hostname: '127.0.0.1',
  async fetch(q) {
    let p = decodeURIComponent(new URL(q.url).pathname);
    if (p.includes('..')) return new Response('no', { status: 400 });
    if (p === '/__blank') return new Response('<!doctype html><title>blank</title>', { headers: { 'content-type': 'text/html' } });
    if (prefix) {
      if (p === '/') return new Response('<!doctype html><title>Site root</title><h1>SITE ROOT</h1>', { headers: { 'content-type': 'text/html' } });
      if (!p.startsWith('/' + prefix)) return new Response('404', { status: 404 });
      p = p.slice(prefix.length + 1) || '/';
    }
    if (p.endsWith('/')) p += 'index.html';
    const f = Bun.file(root + p);
    return (await f.exists()) ? new Response(f, { headers: { 'cache-control': 'no-store' } }) : new Response('404', { status: 404 });
  },
});
console.log(`http://127.0.0.1:${port}/${prefix ? prefix + '/' : ''}`);
