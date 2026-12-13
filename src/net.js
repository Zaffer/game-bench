// Optional multiplayer presence over WebRTC (trystero). Friends in the same room see each other in the world,
// chat with emotes, and share a small "Kindred Flame" bonus when adventuring side by side.
import { G } from './state.js';
import { el, dist } from './util.js';
import { panel, toast } from './ui.js';
import { spr, text as drawText, addGlow } from './render.js';
import { tinted } from './pixel.js';
import { sfx } from './snd.js';

// The origin is shared with other games, so the app id and every room name start with this game's id.
const APP = 'wickbound:chapter-one', ROOM = 'wickbound:';
let room = null, sendPos = null, sendChat = null, tAcc = 0, mpApi = null;
const HALL = 'duel-hall'; // one well-known room where anyone looking for a duel can meet
function refreshMp() { if (mpApi) { try { mpApi.refresh(); } catch (e) { /* closed */ } } }
const N = { peers: {}, code: null, status: 'offline' };
function peerRender(ctx, sx, sy) {
  const set = G.S.human[this.spr] || G.S.human.player_blade;
  const d = set[this.dir] || set.fr;
  const s = this.moving ? d.walk[Math.floor(G.time * 9) % 4] : d.idle[Math.floor(G.time * 2) % 2];
  ctx.globalAlpha = 0.85; spr(tinted(s, '#a8e8f0'), sx - 1, sy); ctx.globalAlpha = 1; spr(s, sx, sy);
  drawText(this.name + ' ' + this.level, sx, sy - 30, '#5ae0e6');
  if (this.say && this.sayT > G.time) drawText(this.say, sx, sy - 38, '#ffffff');
  addGlow(this.x, this.y, 8, 0.6, '#5ae0e6', 0.2);
}
let trystero = null;
async function loadTrystero() {
  if (trystero) return trystero;
  try { const mod = await import('./vendor/trystero-torrent.js'); if (mod && mod.joinRoom) trystero = mod; } catch (e) { /* the file could not be fetched */ }
  return trystero;
}
async function join(code) {
  if (room) leave();
  N.status = 'connecting'; N.code = code;
  const mod = await loadTrystero();
  if (!mod) { N.status = 'offline'; toast('Multiplayer library could not be loaded (offline?).', 'warn'); return false; }
  try {
    room = mod.joinRoom({ appId: APP }, ROOM + code);
    const [sp, gp] = room.makeAction('pos'); const [sc, gc] = room.makeAction('chat');
    sendPos = sp; sendChat = sc;
    if (G.duelAttach) G.duelAttach(room);
    room.onPeerJoin((id) => { N.peers[id] = { x: 0, y: 0, map: null, name: 'Wickbearer', level: 1, spr: 'player_blade', dir: 'fr', render: peerRender }; toast('A Wickbearer joined your world.', 'quest'); sfx('quest'); refreshMp(); });
    room.onPeerLeave((id) => { delete N.peers[id]; toast('A Wickbearer departed.', 'info'); if (G.duelPeerLeft) G.duelPeerLeft(id); refreshMp(); });
    gp((d, id) => { const q = N.peers[id]; if (!q || !d) return; q.tx = d.x; q.ty = d.y; if (q.map !== d.m) { q.x = d.x; q.y = d.y; } q.map = d.m; q.name = String(d.n || 'Wickbearer').slice(0, 16); q.level = d.l | 0; q.spr = d.s; q.dir = d.d; q.moving = !!d.v; const k = q.name + q.level + (d.r | 0) + (d.du ? 1 : 0); q.rating = d.r | 0 || 1000; q.duel = !!d.du; if (q.key !== k) { q.key = k; refreshMp(); } });
    gc((d, id) => { const q = N.peers[id]; if (!q) return; q.say = String(d).slice(0, 40).toUpperCase(); q.sayT = G.time + 5; toast(`${q.name}: ${String(d).slice(0, 80)}`, 'info'); });
    N.status = 'online'; G.netActive = true; G.net = N;
    toast(`Joined room "${code}". Share the code with a friend.`, 'quest');
    return true;
  } catch (e) { N.status = 'offline'; toast('Could not join: ' + e.message, 'warn'); return false; }
}
function leave() { if (G.duelDetach) G.duelDetach(); try { if (room) room.leave(); } catch (e) { /* ignore */ } room = null; sendPos = sendChat = null; N.peers = {}; N.status = 'offline'; G.netActive = false; }
export function updateNet(dt) {
  if (!room || !G.player) return;
  const p = G.player;
  let near = 0;
  for (const id in N.peers) { const q = N.peers[id]; if (q.tx !== undefined) { q.x += (q.tx - q.x) * Math.min(1, dt * 10); q.y += (q.ty - q.y) * Math.min(1, dt * 10); } if (q.map === G.map.id && dist(p.x, p.y, q.x, q.y) < 9) near++; }
  if (near && !p.hasBuff('kindred')) p.addBuff({ id: 'kindred', name: 'Kindred Flame', dur: 3, dmgPct: 10, xp: 10 }); else if (near) { const b = p.buffs.find((x) => x.id === 'kindred'); if (b) b.t = 3; }
  tAcc += dt;
  if (tAcc > 0.1 && sendPos) { tAcc = 0; try { sendPos({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, m: G.duel ? '-' : G.map.id, r: p.pvp ? p.pvp.r : 1000, du: G.duel ? 1 : 0, n: p.name, l: p.level, s: p.sprKey, d: p.dir, v: p.moving ? 1 : 0 }); } catch (e) { /* ignore */ } }
}
export function initNet() {
  G.net = N;
  if (G.duelLobby) G.duelLobby(refreshMp);
  G.openMultiplayer = () => {
    G.lobbyOpen = true;
    mpApi = panel({ title: 'Multiplayer — Kindred Flames', cls: 'small', onClose: () => { mpApi = null; G.lobbyOpen = false; }, build: (b, api) => {
      const p = G.player, on = N.status === 'online', rec = p.pvp || { w: 0, l: 0, d: 0, r: 1000 };
      const inp = el('input', { type: 'text', maxlength: 16, placeholder: 'room code, e.g. ember-42', value: N.code || '', 'data-k': 'mp-code' });
      const nm = el('input', { type: 'text', maxlength: 14, value: p.name || 'Wickbearer', 'data-k': 'mp-name', onchange: () => { p.name = nm.value.replace(/[<>&]/g, '').trim().slice(0, 14) || 'Wickbearer'; nm.value = p.name; } });
      const msg = el('input', { type: 'text', maxlength: 60, placeholder: 'say something…' });
      const go = async (c) => { await join(c); refreshMp(); };
      if (G.coopPanel) { G.coopPanel(b, refreshMp); b.append(el('h3', { style: { marginTop: '0.7rem' } }, 'Online')); }
      b.append(el('p', { style: { marginTop: 0 } }, 'Pick a room code and share it. Anyone who joins the same code appears in your world (peer-to-peer, no accounts). Fighting side by side grants +10% damage and experience — or challenge them to a duel.'),
        el('label', { class: 'opt' }, el('span', {}, 'Your name'), nm),
        el('div', { class: 'row' }, inp, el('button', { class: 'btn gold', 'data-k': 'mp-join', onclick: () => go(inp.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '') || 'vael') }, on ? 'Switch' : 'Join')),
        el('p', { class: on ? 'good' : 'dim', 'data-k': 'mp-status' }, on ? `Connected to "${N.code}" · ${Object.keys(N.peers).length} other Wickbearer(s) here` : N.status === 'connecting' ? 'Connecting…' : 'Not connected.'),
        on && N.code === HALL ? null : el('div', { class: 'row' }, el('button', { class: 'btn', 'data-k': 'mp-hall', onclick: () => go(HALL) }, 'Enter the public duelling hall')));
      // duels
      b.append(el('h3', { style: { marginTop: '0.7rem' } }, 'Duels'),
        el('p', { class: 'dim', style: { margin: '0 0 0.4rem' } }, `Your duel rating: ${rec.r} · ${rec.w} won · ${rec.l} lost` + (rec.d ? ` · ${rec.d} drawn` : '')));
      if (G.duel) b.append(el('div', { class: 'row' }, el('button', { class: 'btn danger', 'data-k': 'duel-forfeit', onclick: () => { api.close(); G.duelApi.leave(); } }, 'Forfeit the duel')));
      const pend = G.duelPending ? G.duelPending() : null;
      const ids = Object.keys(N.peers);
      if (!on) b.append(el('p', { class: 'dim' }, 'Join a room to find an opponent. A duel is first to two rounds in the Proving Ring; damage and health are evened out so level and gear do not decide it.'));
      else if (!ids.length) b.append(el('p', { class: 'dim' }, 'Nobody else is here yet. Share the room code with a friend.'));
      else for (const id of ids) {
        const q = N.peers[id];
        const waiting = pend && pend.out && pend.id === id;
        b.append(el('div', { class: 'row peer' }, el('span', { style: { flex: 1 } }, `${q.name} · level ${q.level} · rating ${q.rating || 1000}`),
          el('button', { class: 'btn small gold', 'data-k': 'duel-' + id, disabled: !!(q.duel || G.duel || pend), onclick: () => { if (G.duelApi) G.duelApi.challenge(id); } }, q.duel ? 'In a duel' : waiting ? 'Waiting…' : 'Challenge')));
      }
      if (on) b.append(el('div', { class: 'row', style: { marginTop: '0.6rem' } }, msg, el('button', { class: 'btn', onclick: () => { if (msg.value && sendChat) { sendChat(msg.value); toast('You: ' + msg.value, 'info'); msg.value = ''; } } }, 'Send'), el('button', { class: 'btn danger', 'data-k': 'mp-leave', onclick: () => { leave(); refreshMp(); } }, 'Leave')));
      b.append(el('p', { class: 'dim', style: { fontSize: '0.8rem' } }, 'While connected the world no longer pauses in menus.'));
    } });
  };
  const q = new URLSearchParams(location.search);
  if (q.get('room')) setTimeout(() => join(q.get('room')), 1500);
  G.netJoin = join; G.netLeave = leave;
}
