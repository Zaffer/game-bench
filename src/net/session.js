// A room of up to four, found through Trystero and joined directly, browser to browser. The one who opens it hosts: that machine
// runs the fight and decides what the room plays next. Everyone else brings a soldier.
import { unpack } from './pack.js';
import { HostNet } from './host.js';
import { GuestNet } from './guest.js';
import { APP_ID, RELAYS, TURN } from './config.js';
import { SUPPORT_ORDER, W } from '../game/weapons.js';

export const MAX = 4, VERSION = 1;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PIECE = 15000;
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => LETTERS[n % LETTERS.length]).join('');
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const cleanName = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12);
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);

export class Session {
  // on: called whenever the lobby should be drawn again. gone(reason): the room is over for this machine.
  constructor(app, { host, code, name, on, gone }) {
    Object.assign(this, { app, host, guest: !host, code, name, on, gone, state: 'opening', game: null, hostPeer: null, mySeat: host ? 0 : -1, parts: new Map(), run: 0, votes: {} });
    this.list = host ? [{ seat: 0, name, me: true, peer: null, kit: this.kit(), ready: true, loaded: 0 }] : [];
  }
  get seats() { return this.list.filter((s) => !this.crew || this.crew.includes(s.seat)); }
  get others() { return this.list.filter((s) => !s.me); }
  kit() { const s = this.app.save; return { primary: s.loadout.primary, special: s.loadout.special, supports: s.supports.slice(0, 4) }; }

  async start() {
    try {
      const { joinRoom } = await import('../../vendor/trystero/trystero.js'); await closing; if (this.over) return; const qs = new URLSearchParams(location.search), own = qs.getAll('relay').filter((u) => /^wss?:\/\//.test(u)), urls = own.length ? own : RELAYS;
      const cfg = { appId: APP_ID, password: 'dc-' + this.code, identity: 'none', maxUsers: MAX + 1, relayConfig: { ...(urls ? { urls } : { redundancy: 6 }), warnOnRelayFailure: false }, ...(TURN.length ? { turnConfig: TURN } : {}) };
      this.room = joinRoom(cfg, 'room-' + this.code); this.room.onError((e) => this.trouble(e)); this.ctl = this.room.makeAction('ctl'); this.dat = this.room.makeAction('dat'); this.ctl.onMessage((m, c) => { if (!this.over && obj(m)) this.control(m, c.peerId); }); this.dat.onMessage((b, c) => { if (!this.over) this.data(b, c.peerId); });
      this.room.onPeerJoin(({ peerId }) => { if (!this.over && this.guest) this.say({ t: 'hello', v: VERSION, name: this.name, kit: this.kit() }, peerId); }, { replay: true }); this.room.onPeerLeave(({ peerId }) => { if (!this.over) this.lost(peerId); });
      this.state = this.host ? 'open' : 'looking'; if (this.guest) this.timer = setTimeout(() => { if (this.state === 'looking') { this.slow = true; this.on(); } }, 20000); this.on(); this.beat = setInterval(() => this.pulse(), 2500);
    } catch (e) { console.error(e); this.end('This browser could not open a connection.'); }
  }
  trouble(e) { if (this.over) return; if (e.code === 'room-full' && this.guest && this.state === 'looking') this.end('That room is full.'); else if (e.code === 'peer-connect-failed' && this.guest && this.state === 'looking') { this.blocked = true; this.on(); } else if (e.code === 'relay-failed') { this.relays = false; this.on(); } }
  say(m, peer) { this.ctl?.send(m, peer ? { target: peer } : undefined).catch(() => {}); }
  toAll(m) { for (const s of this.others) if (s.peer) this.say(m, s.peer); }
  async pulse() { for (const s of this.list) { const id = this.host ? s.peer : s.seat === 0 ? this.hostPeer : null; if (!id) continue; try { const ms = Math.round(await this.room.ping(id)); if (s.ms === undefined || Math.abs(ms - s.ms) > 8) { s.ms = ms; if (this.app.menu.name === 'lobby') this.on(); } s.ms = ms; } catch { /* gone; onPeerLeave says so */ } } }

  // -- who is here ----------------------------------------------------------
  roster() { if (!this.host) return; this.toAll({ t: 'roster', list: this.list.map((s) => ({ seat: s.seat, name: s.name, kit: s.kit, ready: s.ready, loaded: s.loaded === this.run })), busy: !!this.playing }); this.on(); }
  control(m, peer) {
    if (this.host) {
      const s = this.list.find((q) => q.peer === peer);
      if (m.t === 'hello') { if (s) return; if (m.v !== VERSION) return this.say({ t: 'no', why: 'The host has a different version of the game. Reload the page on both machines.' }, peer); let seat = 1; while (this.list.some((q) => q.seat === seat)) seat++; if (seat >= MAX) return this.say({ t: 'no', why: 'That room is full.' }, peer); this.list.push({ seat, peer, name: cleanName(m.name) || 'Player ' + (seat + 1), kit: safeKit(m.kit), ready: false, loaded: 0 }); this.list.sort((a, b) => a.seat - b.seat); this.say({ t: 'welcome', seat, v: VERSION }, peer); this.roster(); this.app.audio.ui('confirm'); if (this.pending) this.say(this.pending, peer); return; }
      if (!s) return; if (m.t === 'kit') { s.kit = safeKit(m.kit); this.roster(); } else if (m.t === 'ready') { s.ready = !!m.on; this.roster(); } else if (m.t === 'loaded') { if (m.run !== this.run) return; s.mark = m.mark; if (m.mark !== this.mark && this.mark !== undefined) { this.say({ t: 'no', why: 'The ground came out differently on this machine. Reload the page on both.' }, peer); return this.lost(peer); } s.loaded = m.run; this.roster(); } else if (m.t === 'vote') this.vote(s.seat, m.k); else if (m.t === 'bye') this.lost(peer); return;
    }
    if (this.hostPeer && peer !== this.hostPeer) return;
    if (m.t === 'welcome') { this.hostPeer = peer; this.mySeat = m.seat; this.state = 'in'; clearTimeout(this.timer); this.on(); return; } if (m.t === 'no') return this.end(String(m.why)); if (!this.hostPeer) return;
    if (m.t === 'roster') { const old = this.list, L = []; for (const q of m.list ?? []) { const was = old.find((o) => o.seat === q.seat); L.push({ seat: q.seat | 0, name: cleanName(q.name) || 'Player', kit: safeKit(q.kit), ready: !!q.ready, loaded: !!q.loaded, me: q.seat === this.mySeat, ms: was?.ms }); } this.list = L; this.busy = m.busy; for (const o of old) if (!L.some((q) => q.seat === o.seat)) this.game?.net?.left?.(o.seat); this.on(); } else if (m.t === 'load') this.want = m; else if (m.t === 'deploy') this.want = m; else if (m.t === 'lobby') { this.want = { t: 'lobby' }; } else if (m.t === 'offer') this.app.netPerks(m); else if (m.t === 'votes') { this.votes = m.votes; this.app.menu.tally?.(m.votes); } else if (m.t === 'perk') this.app.netPicked(m.k);
    this.follow();
  }
  // A guest does what the host last said, one thing at a time: a level half built is finished before it is thrown away.
  async follow() {
    if (this.chasing || this.host) return; this.chasing = true; const A = this.app; try { while (this.want && !this.over) { const w = this.want; if (A.busy) { await new Promise((r) => setTimeout(r, 60)); continue; } this.want = null; if (w.t === 'load') { this.run = w.run; this.crew = null; this.game = null; await A.netLoad(w); if (!this.over && this.run === w.run && !this.want) this.say({ t: 'loaded', run: w.run, mark: groundMark(A.game) }, this.hostPeer); } else if (w.t === 'deploy') { if (w.run !== this.run || A.state !== 'brief') continue; if (!w.crew.includes(this.mySeat)) { await A.netLobby('They went without you. You are in the next one.'); continue; } this.crew = w.crew; A.netDeploy(w); } else await A.netLobby(); } } finally { this.chasing = false; }
  }
  lost(peer) {
    if (this.host) { const s = this.list.find((q) => q.peer === peer); if (!s) return; this.list = this.list.filter((q) => q !== s); this.game?.net?.left?.(s.seat); delete this.votes[s.seat]; this.app.toast(`${s.name} left`); this.roster(); if (this.polling) this.count(); } else if (peer === this.hostPeer) this.end('The host has left. That room is closed.');
  }

  // -- the host leads --------------------------------------------------------
  load(key, diff, seed) { this.run++; this.game = null; this.crew = null; this.playing = true; this.mark = undefined; this.pending = null; for (const s of this.list) { s.loaded = s.me ? this.run : 0; s.ready = !!s.me; } this.toAll((this.pending = { t: 'load', key, diff, seed, run: this.run })); this.roster(); }
  built(g) { this.mark = groundMark(g); for (const s of this.others) if (s.loaded === this.run && s.mark !== this.mark) this.control({ t: 'loaded', run: this.run, mark: s.mark }, s.peer); }
  waiting() { return this.others.filter((s) => s.loaded !== this.run); }
  deploy(conds) { this.pending = null; this.crew = this.list.filter((s) => s.me || s.loaded === this.run).map((s) => s.seat); this.votes = {}; this.toAll({ t: 'deploy', run: this.run, crew: this.crew, conds }); }
  lobby() { this.run++; this.game = null; this.playing = false; this.pending = null; this.crew = null; for (const s of this.list) s.ready = !!s.me; if (this.host) { this.toAll({ t: 'lobby' }); this.roster(); } }
  setReady(on) { const s = this.list.find((q) => q.me); if (s) s.ready = on; this.say({ t: 'kit', kit: this.kit() }, this.hostPeer); this.say({ t: 'ready', on }, this.hostPeer); this.on(); }
  kitChanged() { const s = this.list.find((q) => q.me); if (s) s.kit = this.kit(); if (this.guest && this.hostPeer) this.say({ t: 'kit', kit: this.kit() }, this.hostPeer); else if (this.host) this.roster(); }
  // A perk is for the whole side, so the side votes. Fifteen seconds after the first hand goes up it is settled.
  offer(list, wave, done) { this.votes = {}; this.polling = { list, done, t: 0 }; this.toAll({ t: 'offer', list: list.map(([k]) => k), wave }); }
  vote(seat, k) { if (this.guest) return this.say({ t: 'vote', k }, this.hostPeer); const P = this.polling; if (!P || !P.list.some(([q]) => q === k)) return; this.votes[seat] = k; if (!P.t) P.t = setTimeout(() => this.count(true), 15000); this.count(); }
  count(now) { const P = this.polling; if (!P) return; const v = this.votes, in_ = this.seats.map((s) => s.seat); this.toAll({ t: 'votes', votes: v }); this.app.menu.tally?.(v); const cast = in_.filter((s) => v[s]); if (!cast.length || (!now && cast.length < in_.length)) return; clearTimeout(P.t); this.polling = null; const n = {}; for (const s of cast) n[v[s]] = (n[v[s]] ?? 0) + 1 + (s === 0 ? 0.1 : 0); const k = Object.keys(n).reduce((a, b) => (n[b] > n[a] ? b : a)); this.toAll({ t: 'perk', k }); P.done(k); }

  // -- the fight itself ------------------------------------------------------
  open(g) { this.game = g; if (this.host) new HostNet(this, g); else new GuestNet(this, g); }
  // Trystero puts anything up to 16 KB in one frame and bargains over anything larger, so nothing larger is sent.
  post(kind, b, peer) { for (let i = 0, n = Math.max(1, Math.ceil(b.length / PIECE)); i < n; i++) { const c = b.subarray(i * PIECE, (i + 1) * PIECE), m = new Uint8Array(c.length + 2); m[0] = kind | (i < n - 1 ? 8 : 0); m[1] = this.run & 255; m.set(c, 2); this.dat.send(m, { target: peer }).catch(() => {}); } }
  cast(b) { for (const s of this.seats) if (s.peer) this.post(0, b, s.peer); }
  tell(peer, b) { this.post(1, b, peer); }
  report(b) { if (this.hostPeer) this.post(2, b, this.hostPeer); }
  data(m, peer) {
    const net = this.game?.net; if (!(m instanceof Uint8Array) || m.length < 3 || !net || m[1] !== (this.run & 255)) return; if (this.guest ? peer !== this.hostPeer : !this.list.some((s) => s.peer === peer)) return; const kind = m[0] & 7, key = peer + kind, held = this.parts.get(key) ?? []; held.push(m.subarray(2)); if (m[0] & 8) { this.parts.set(key, held); return; } this.parts.delete(key); let b = held[0]; if (held.length > 1) { b = new Uint8Array(held.reduce((a, q) => a + q.length, 0)); let o = 0; for (const q of held) { b.set(q, o); o += q.length; } }
    try { const v = unpack(b); if (!Array.isArray(v)) return; if (this.host) { if (kind === 2) net.hear(peer, v); } else if (kind === 0) net.hear(v); else if (kind === 1) net.whispered(v); } catch (e) { if (!this.grumbled) { this.grumbled = true; console.error('bad packet', e); } }
  }
  end(why) { if (this.over) return; this.over = true; clearTimeout(this.timer); clearInterval(this.beat); clearTimeout(this.polling?.t); if (this.guest && this.hostPeer) this.say({ t: 'bye' }, this.hostPeer); const room = this.room; if (room) closing = new Promise((r) => setTimeout(r, 120)).then(() => room.leave()).catch(() => {}); /* long enough for the goodbye to go out */ this.gone(why); }
}
let closing = null; // the last room, while it is being left: the same code cannot be joined again until it has been
const safeKit = (k) => ({ primary: Object.hasOwn(W, k?.primary ?? '') ? k.primary : 'carbine', special: Object.hasOwn(W, k?.special ?? '') ? k.special : null, supports: Array.isArray(k?.supports) ? k.supports.filter((s) => SUPPORT_ORDER.includes(s)).slice(0, 4) : [] });
// Everything that can be hit is known to both ends by its place in the list, so the two lists had better be the same.
const groundMark = (g) => { let h = 2166136261; for (const o of g?.world?.obs ?? []) { for (const c of o.type) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ Math.round(o.x / 4), 16777619); } return h | 0; };
