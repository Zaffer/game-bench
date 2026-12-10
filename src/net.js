// Optional multiplayer presence over WebRTC (trystero). Friends in the same room see each other in the world,
// chat with emotes, and share a small "Kindred Flame" bonus when adventuring side by side.
import { G } from './state.js';
import { el, dist } from './util.js';
import { panel, toast } from './ui.js';
import { spr, text as drawText, addGlow } from './render.js';
import { tinted } from './pixel.js';
import { sfx } from './snd.js';

const CDNS = ['https://esm.run/trystero@0.21.4/torrent', 'https://cdn.jsdelivr.net/npm/trystero@0.21.4/torrent/+esm', 'https://esm.sh/trystero@0.21.4/torrent'];
let room = null, sendPos = null, sendChat = null, tAcc = 0;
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
async function join(code) {
  if (room) leave();
  N.status = 'connecting'; N.code = code;
  let mod = null;
  for (const url of CDNS) { try { mod = await import(/* @vite-ignore */ url); if (mod && mod.joinRoom) break; } catch (e) { mod = null; } }
  if (!mod || !mod.joinRoom) { N.status = 'offline'; toast('Multiplayer library could not be loaded (offline?).', 'warn'); return false; }
  try {
    room = mod.joinRoom({ appId: 'wickbound-chapter-one' }, 'wb-' + code);
    const [sp, gp] = room.makeAction('pos'); const [sc, gc] = room.makeAction('chat');
    sendPos = sp; sendChat = sc;
    room.onPeerJoin((id) => { N.peers[id] = { x: 0, y: 0, map: null, name: 'Wickbearer', level: 1, spr: 'player_blade', dir: 'fr', render: peerRender }; toast('A Wickbearer joined your world.', 'quest'); sfx('quest'); });
    room.onPeerLeave((id) => { delete N.peers[id]; toast('A Wickbearer departed.', 'info'); });
    gp((d, id) => { const q = N.peers[id]; if (!q || !d) return; q.tx = d.x; q.ty = d.y; if (q.map !== d.m) { q.x = d.x; q.y = d.y; } q.map = d.m; q.name = String(d.n || 'Wickbearer').slice(0, 16); q.level = d.l | 0; q.spr = d.s; q.dir = d.d; q.moving = !!d.v; });
    gc((d, id) => { const q = N.peers[id]; if (!q) return; q.say = String(d).slice(0, 40).toUpperCase(); q.sayT = G.time + 5; toast(`${q.name}: ${String(d).slice(0, 80)}`, 'info'); });
    N.status = 'online'; G.netActive = true; G.net = N;
    toast(`Joined room "${code}". Share the code with a friend.`, 'quest');
    return true;
  } catch (e) { N.status = 'offline'; toast('Could not join: ' + e.message, 'warn'); return false; }
}
function leave() { try { if (room) room.leave(); } catch (e) { /* ignore */ } room = null; sendPos = sendChat = null; N.peers = {}; N.status = 'offline'; G.netActive = false; }
export function updateNet(dt) {
  if (!room || !G.player) return;
  const p = G.player;
  let near = 0;
  for (const id in N.peers) { const q = N.peers[id]; if (q.tx !== undefined) { q.x += (q.tx - q.x) * Math.min(1, dt * 10); q.y += (q.ty - q.y) * Math.min(1, dt * 10); } if (q.map === G.map.id && dist(p.x, p.y, q.x, q.y) < 9) near++; }
  if (near && !p.hasBuff('kindred')) p.addBuff({ id: 'kindred', name: 'Kindred Flame', dur: 3, dmgPct: 10, xp: 10 }); else if (near) { const b = p.buffs.find((x) => x.id === 'kindred'); if (b) b.t = 3; }
  tAcc += dt;
  if (tAcc > 0.1 && sendPos) { tAcc = 0; try { sendPos({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, m: G.map.id, n: p.name, l: p.level, s: p.sprKey, d: p.dir, v: p.moving ? 1 : 0 }); } catch (e) { /* ignore */ } }
}
export function initNet() {
  G.net = N;
  G.openMultiplayer = () => {
    panel({ title: 'Multiplayer — Kindred Flames', cls: 'small', build: (b, api) => {
      const inp = el('input', { type: 'text', maxlength: 16, placeholder: 'room code, e.g. ember-42', value: N.code || '' });
      const msg = el('input', { type: 'text', maxlength: 60, placeholder: 'say something…' });
      b.append(el('p', { style: { marginTop: 0 } }, 'Pick a room code and share it. Anyone who joins the same code appears in your world (peer-to-peer, no accounts). Fighting side by side grants +10% damage and experience.'),
        el('div', { class: 'row' }, inp, el('button', { class: 'btn gold', onclick: async () => { const c = inp.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '') || 'vael'; await join(c); api.refresh(); } }, N.status === 'online' ? 'Switch' : 'Join')),
        el('p', { class: N.status === 'online' ? 'good' : 'dim' }, N.status === 'online' ? `Connected to "${N.code}" · ${Object.keys(N.peers).length} other Wickbearer(s) here` : N.status === 'connecting' ? 'Connecting…' : 'Not connected.'),
        N.status === 'online' ? el('div', { class: 'row' }, msg, el('button', { class: 'btn', onclick: () => { if (msg.value && sendChat) { sendChat(msg.value); toast('You: ' + msg.value, 'info'); msg.value = ''; } } }, 'Send'), el('button', { class: 'btn danger', onclick: () => { leave(); api.refresh(); } }, 'Leave')) : null,
        el('p', { class: 'dim', style: { fontSize: '0.8rem' } }, 'While connected the world no longer pauses in menus.'));
    } });
  };
  G.openSaveTools = () => {
    panel({ title: 'Export / Import Save', cls: 'small', build: (b, api) => {
      const ta = el('textarea', { rows: 6, style: { fontSize: '0.7rem' } });
      b.append(el('p', { style: { marginTop: 0 } }, 'Copy this text to move your save to another device, or paste a save and import it.'), ta,
        el('div', { class: 'row', style: { marginTop: '0.5rem' } }, el('button', { class: 'btn', onclick: () => { ta.value = G.exportSave(); ta.select(); try { navigator.clipboard.writeText(ta.value); toast('Save copied to clipboard.', 'info'); } catch (e) { /* ignore */ } } }, 'Export'), el('button', { class: 'btn gold', onclick: () => { try { G.importSave(ta.value); } catch (e) { toast('Import failed: ' + e.message, 'warn'); } } }, 'Import')));
    } });
  };
  const q = new URLSearchParams(location.search);
  if (q.get('room')) setTimeout(() => join(q.get('room')), 1500);
  G.netJoin = join; G.netLeave = leave;
}
