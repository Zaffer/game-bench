// Optional multiplayer presence over WebRTC (trystero). Friends in the same room see each other in the world,
// chat with emotes, and share a small "Kindred Flame" bonus when adventuring side by side.
import { G } from './state.js';
import { el, dist } from './util.js';
import { panel, toast, confirmBox } from './ui.js';
import { ORIGINS } from './data.js';
import { spr, text as drawText, addGlow } from './render.js';
import { tinted } from './pixel.js';
import { sfx } from './snd.js';

const CDNS = ['https://esm.run/trystero@0.21.4/torrent', 'https://cdn.jsdelivr.net/npm/trystero@0.21.4/torrent/+esm', 'https://esm.sh/trystero@0.21.4/torrent'];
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
  for (const url of CDNS) { try { const mod = await import(/* @vite-ignore */ url); if (mod && mod.joinRoom) { trystero = mod; return mod; } } catch (e) { /* try the next CDN */ } }
  return null;
}
async function join(code) {
  if (room) leave();
  N.status = 'connecting'; N.code = code;
  const mod = await loadTrystero();
  if (!mod) { N.status = 'offline'; toast('Multiplayer library could not be loaded (offline?).', 'warn'); return false; }
  try {
    room = mod.joinRoom({ appId: 'wickbound-chapter-one' }, 'wb-' + code);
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
// ---- moving a save between devices: a one-off encrypted peer-to-peer room keyed by a 6-character code
const XCHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0, 1: nothing to misread
let X = null; // { mode: 'send' | 'recv', code, status, room, data }
function saveSummary(str) {
  try { const d = typeof str === 'string' ? JSON.parse(str) : str; if (!d || !d.player) return null; const o = ORIGINS[d.player.origin]; return `Level ${d.player.level} ${o ? o.name : 'Wickbearer'} · ${Math.floor((d.player.playTime || 0) / 60)} min played`; } catch (e) { return null; }
}
function xferStop() { const x = X; X = null; if (x && x.room) { try { x.room.leave(); } catch (e) { /* ignore */ } } }
async function xferOpen(mode, code, onChange) {
  xferStop();
  const x = X = { mode, code, status: 'connecting' }; onChange();
  const mod = await loadTrystero();
  if (X !== x) return null;
  if (!mod) { x.status = 'failed'; onChange(); return null; }
  try { x.room = mod.joinRoom({ appId: 'wickbound-chapter-one', password: code }, 'xfer-' + code); } catch (e) { x.status = 'failed'; onChange(); return null; }
  x.status = 'waiting'; onChange();
  return x;
}
async function xferSend(onChange) {
  const data = G.exportSave();
  if (!data) { toast('There is no save on this device yet.', 'warn'); return; }
  const rnd = crypto.getRandomValues(new Uint8Array(6));
  const x = await xferOpen('send', [...rnd].map((v) => XCHARS[v % XCHARS.length]).join(''), onChange);
  if (!x) return;
  const [sendSave] = x.room.makeAction('save'); const [, onAck] = x.room.makeAction('ack');
  x.room.onPeerJoin((id) => { if (X !== x || x.status === 'done') return; x.status = 'sending'; onChange(); sendSave(data, id); });
  onAck(() => { if (X !== x) return; x.status = 'done'; sfx('quest'); onChange(); });
}
async function xferReceive(code, onChange) {
  const x = await xferOpen('recv', code, onChange);
  if (!x) return;
  const [, onSave] = x.room.makeAction('save'); const [sendAck] = x.room.makeAction('ack');
  onSave((data, id) => {
    if (X !== x || x.status === 'received' || !saveSummary(data)) return;
    x.data = typeof data === 'string' ? data : JSON.stringify(data); x.status = 'received';
    try { sendAck(1, id); } catch (e) { /* the sender just won't see "done" */ }
    sfx('quest'); onChange();
  });
}
function offerImport(str) {
  const sum = saveSummary(str);
  if (!sum) { toast('That is not a Wickbound save.', 'warn'); return; }
  const mine = saveSummary(localStorage.getItem('wickbound_save_v1'));
  confirmBox(`Load this save? ${sum}.` + (mine ? ` It replaces the one on this device (${mine}).` : ''), () => G.importSave(str), 'Load');
}
async function saveToFile(share) {
  const data = G.exportSave(); if (!data) return;
  const f = new File([data], 'wickbound-save.json', { type: 'application/json' });
  if (share) { try { await navigator.share({ files: [f], title: 'Wickbound save' }); } catch (e) { /* cancelled */ } return; }
  const a = el('a', { href: URL.createObjectURL(f), download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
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
  G.openSaveTools = () => {
    let showText = false;
    panel({ title: 'Move your save to another device', cls: 'small', onClose: xferStop, build: (b, api) => {
      const re = () => api.refresh();
      const mine = saveSummary(localStorage.getItem('wickbound_save_v1'));
      b.append(el('p', { style: { marginTop: 0 } }, 'Your progress is stored on this device. To carry it over, open this screen on both devices: one shows a code, the other types it in. The save travels directly between them.'));
      // --- send
      b.append(el('h3', {}, 'Send from this device'));
      if (!mine) b.append(el('p', { class: 'dim' }, 'There is no save on this device yet.'));
      else if (X && X.mode === 'send') {
        b.append(el('div', { class: 'xcode', 'data-k': 'xcode' }, X.code.slice(0, 3) + ' ' + X.code.slice(3)),
          el('p', { class: X.status === 'done' ? 'good' : X.status === 'failed' ? 'bad' : 'dim', 'data-k': 'xstatus', style: { textAlign: 'center' } }, { connecting: 'Connecting…', waiting: 'Type this code on the other device. Waiting for it…', sending: 'Other device found — sending…', done: 'Done. Your save arrived on the other device.', failed: 'Could not connect. Check your internet connection, or use a file below.' }[X.status]),
          el('div', { class: 'row' }, el('button', { class: 'btn', 'data-k': 'xcancel', onclick: () => { xferStop(); re(); } }, X.status === 'done' ? 'OK' : 'Cancel')));
      } else b.append(el('p', { class: 'dim' }, 'On this device: ' + mine), el('div', { class: 'row' }, el('button', { class: 'btn gold', 'data-k': 'xsend', onclick: () => xferSend(re) }, 'Show a transfer code')));
      // --- receive
      b.append(el('h3', { style: { marginTop: '0.7rem' } }, 'Receive on this device'));
      if (X && X.mode === 'recv' && X.status === 'received') {
        b.append(el('p', { class: 'good', 'data-k': 'xgot' }, 'Received: ' + saveSummary(X.data)), mine ? el('p', { class: 'dim' }, 'It will replace: ' + mine) : null,
          el('div', { class: 'row' }, el('button', { class: 'btn gold', 'data-k': 'xload', onclick: () => G.importSave(X.data) }, 'Load this save'), el('button', { class: 'btn', 'data-k': 'xcancel2', onclick: () => { xferStop(); re(); } }, 'Discard')));
      } else if (X && X.mode === 'recv') {
        b.append(el('p', { class: X.status === 'failed' ? 'bad' : 'dim', 'data-k': 'xstatus2' }, { connecting: 'Connecting…', waiting: `Looking for the device showing ${X.code.slice(0, 3)} ${X.code.slice(3)}…`, failed: 'Could not connect. Check your internet connection, or use a file below.' }[X.status]),
          el('div', { class: 'row' }, el('button', { class: 'btn', 'data-k': 'xcancel2', onclick: () => { xferStop(); re(); } }, 'Cancel')));
      } else {
        const inp = el('input', { type: 'text', maxlength: 9, placeholder: 'code from the other device', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false, 'data-k': 'xinput', style: { textTransform: 'uppercase' } });
        const go = () => { const c = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) { toast('The code has 6 characters.', 'warn'); return; } xferReceive(c, re); };
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.stopPropagation(); go(); } });
        b.append(el('div', { class: 'row' }, inp, el('button', { class: 'btn gold', 'data-k': 'xrecv', onclick: go }, 'Receive')));
      }
      // --- files and text
      const file = el('input', { type: 'file', accept: '.json,application/json,text/plain', style: { display: 'none' }, onchange: async () => { const f = file.files && file.files[0]; if (f) offerImport(await f.text()); file.value = ''; } });
      const canShare = !!(navigator.canShare && window.File && navigator.canShare({ files: [new File(['{}'], 'wickbound-save.json', { type: 'application/json' })] }));
      b.append(el('h3', { style: { marginTop: '0.7rem' } }, 'Or as a file'),
        el('div', { class: 'row', style: { flexWrap: 'wrap' } },
          mine ? el('button', { class: 'btn', 'data-k': 'xfile', onclick: () => saveToFile(false) }, 'Save to file') : null,
          mine && canShare ? el('button', { class: 'btn', 'data-k': 'xshare', onclick: () => saveToFile(true) }, 'Share…') : null,
          el('button', { class: 'btn', 'data-k': 'xopen', onclick: () => file.click() }, 'Load from file'),
          el('button', { class: 'btn', 'data-k': 'xtext', onclick: () => { showText = !showText; re(); } }, 'As text…'), file));
      if (showText) {
        const ta = el('textarea', { rows: 4, style: { fontSize: '0.7rem', marginTop: '0.5rem' }, placeholder: 'paste a save here, or press Copy' });
        b.append(ta, el('div', { class: 'row', style: { marginTop: '0.4rem' } },
          mine ? el('button', { class: 'btn', onclick: () => { ta.value = G.exportSave() || ''; ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => toast('Save copied to clipboard.', 'info'), () => {}); } catch (e) { /* select-all fallback */ } } }, 'Copy') : null,
          el('button', { class: 'btn gold', onclick: () => offerImport(ta.value) }, 'Import')));
      }
    } });
  };
  const q = new URLSearchParams(location.search);
  if (q.get('room')) setTimeout(() => join(q.get('room')), 1500);
  G.netJoin = join; G.netLeave = leave;
}
