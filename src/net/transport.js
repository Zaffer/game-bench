// BAD PENNY — network transport. Two interchangeable implementations behind one tiny interface:
//   openTransport(code, { onPeer(id), onLeave(id), onMsg(id, type, data) }) -> { id, kind, send(type, data, to?), close() }
// (a) trystero (WebRTC data channels; signalling over public Nostr relays AND BitTorrent trackers — no server of ours)
// (b) BroadcastChannel (same-browser tabs; `?net=bc`) — lets the whole protocol be tested offline/headlessly.
import { joinRoom as joinNostr, selfId } from 'trystero';
import { joinRoom as joinTorrent } from 'trystero/torrent';

const APP = 'bad-penny';
export const useBC = () => /[?&]net=bc/.test(location.search);

function openBC(code, cb) {
  const id = 'bc' + Math.random().toString(36).slice(2, 10);
  const ch = new BroadcastChannel(`${APP}:net:${code}`);
  const peers = new Set();
  let open = true;
  const raw = (o) => { try { ch.postMessage(o); } catch (e) { console.warn('[net] bc send failed', e); } };
  ch.onmessage = (ev) => {
    const m = ev.data; if (!open || !m || m.from === id || (m.to && m.to !== id)) return;
    if (m.t === '_hi' || m.t === '_hey') { if (m.t === '_hi') raw({ t: '_hey', from: id, to: m.from }); if (!peers.has(m.from)) { peers.add(m.from); cb.onPeer(m.from); } return; }
    if (m.t === '_bye') { if (peers.delete(m.from)) cb.onLeave(m.from); return; }
    if (!peers.has(m.from)) { peers.add(m.from); cb.onPeer(m.from); }
    cb.onMsg(m.from, m.t, m.d);
  };
  const bye = () => { if (open) raw({ t: '_bye', from: id }); };
  addEventListener('pagehide', bye);
  raw({ t: '_hi', from: id });
  return {
    id, kind: 'bc',
    send(type, data, to) { if (open) raw({ t: type, d: data, from: id, to: to || undefined }); },
    close() { bye(); open = false; removeEventListener('pagehide', bye); try { ch.close(); } catch {} },
  };
}

function openTrystero(code, cb) {
  // Both serverless strategies at once — Nostr relays and BitTorrent trackers — whichever finds the peer first wins.
  // (selfId is shared by both, so a peer reachable over two rooms is still one peer.)
  const rooms = [], where = new Map(); // peerId -> Set(room index)
  let open = true;
  const mk = (join, cfg) => {
    try {
      const room = join({ appId: APP, ...cfg }, `${APP}:${code}`), [tx, rx] = room.makeAction('m'), i = rooms.length;
      rooms.push({ room, tx });
      room.onPeerJoin((pid) => { if (!open) return; let s = where.get(pid); const first = !s || !s.size; if (!s) where.set(pid, (s = new Set())); s.add(i); if (first) cb.onPeer(pid); });
      room.onPeerLeave((pid) => { const s = where.get(pid); if (!s) return; s.delete(i); if (!s.size) { where.delete(pid); if (open) cb.onLeave(pid); } });
      rx((m, pid) => { if (open && Array.isArray(m)) cb.onMsg(pid, m[0], m[1]); });
    } catch (e) { console.warn('[net] signalling strategy unavailable', e); }
  };
  const only = (/[?&]net=(nostr|torrent)/.exec(location.search) || [])[1];
  if (only !== 'torrent') mk(joinNostr, { relayRedundancy: 6 });
  if (only !== 'nostr') mk(joinTorrent, {});
  const to1 = (pid, msg) => { const s = where.get(pid); if (!s || !s.size) return; try { const p = rooms[Math.min(...s)].tx(msg, pid); if (p && p.catch) p.catch(() => {}); } catch (e) { /* peer vanished mid-send */ } };
  return {
    id: selfId, kind: 'rtc',
    send(type, data, to) { if (!open) return; const msg = [type, data === undefined ? null : data]; if (to) to1(to, msg); else for (const pid of where.keys()) to1(pid, msg); },
    close() { open = false; for (const r of rooms) { try { const p = r.room.leave(); if (p && p.catch) p.catch(() => {}); } catch {} } },
  };
}

export function openTransport(code, cb) { return useBC() ? openBC(code, cb) : openTrystero(code, cb); }
