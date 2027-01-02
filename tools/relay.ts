// A signalling relay for testing rooms with no internet: the few lines of the Nostr protocol that Trystero speaks.
// Like a real relay it keeps nothing: these are ephemeral kinds, and a replayed offer is an offer from someone who has gone.
// usage: bun tools/relay.ts [port], then open the game with ?relay=ws://127.0.0.1:47812
const port = +(process.argv[2] ?? 47812), subs = new Map<any, Map<string, any[]>>();
const fits = (e: any, f: any) => (!f.kinds || f.kinds.includes(e.kind)) && (!f.since || e.created_at >= f.since) && (!f['#x'] || e.tags.some((t: string[]) => t[0] === 'x' && f['#x'].includes(t[1])));
Bun.serve({
  port, hostname: '127.0.0.1', fetch: (q, s) => (s.upgrade(q) ? undefined : new Response('relay')),
  websocket: {
    open: (ws) => { subs.set(ws, new Map()); }, close: (ws) => { subs.delete(ws); },
    message: (ws, raw) => {
      const [t, a, ...r] = JSON.parse(String(raw));
      if (t === 'REQ') { subs.get(ws)!.set(a, r); ws.send(JSON.stringify(['EOSE', a])); }
      if (t === 'CLOSE') subs.get(ws)!.delete(a);
      if (t === 'EVENT') { ws.send(JSON.stringify(['OK', a.id, true, ''])); for (const [w, m] of subs) for (const [id, F] of m) if (F.some((f) => fits(a, f))) (w as any).send(JSON.stringify(['EVENT', id, a])); }
    },
  },
});
console.log(`ws://127.0.0.1:${port}`);
