// Online co-op. Host-authoritative world; clients stream inputs and render interpolated snapshots,
// with local movement prediction for their own character. Transports: WebRTC (trystero) or BroadcastChannel (tests / same-machine tabs).
import { World, DT } from '../sim/world';
import { Ent, K, PS, AS, BTN, emptyInput, type Input, type Ev } from '../sim/ent';
import { newChar, computeStats, type Char } from '../sim/items';
import { initPlayer } from '../sim/player';
import * as Actions from '../sim/actions';
import { ENEMIES } from '../sim/enemies';
import { clamp, TAU } from '../sim/util';

const APP = 'wrecklight:v1';
const KEY_GUEST = 'wrecklight:guest';
const PROTO = 3;

interface Transport { send(ch: string, data: any, to?: string): void; close(): void; ready: boolean }
type OnMsg = (from: string, ch: string, data: any) => void;

function bcTransport(code: string, self: string, onMsg: OnMsg, onJoin: (id: string) => void, onLeave: (id: string) => void): Transport {
  const bc = new BroadcastChannel('wrecklight:net:' + code); const peers = new Set<string>();
  bc.onmessage = (ev) => { const m = ev.data; if (!m || m.from === self || (m.to && m.to !== self)) return; if (m.ch === '_hi') { if (!peers.has(m.from)) { peers.add(m.from); onJoin(m.from); bc.postMessage({ from: self, ch: '_hi', to: m.from }); } return; } if (m.ch === '_bye') { if (peers.delete(m.from)) onLeave(m.from); return; } onMsg(m.from, m.ch, m.data); };
  bc.postMessage({ from: self, ch: '_hi' });
  const bye = () => bc.postMessage({ from: self, ch: '_bye' }); addEventListener('pagehide', bye);
  return { ready: true, send: (ch, data, to) => bc.postMessage({ from: self, ch, data, to }), close: () => { bye(); removeEventListener('pagehide', bye); bc.close(); } };
}
async function rtcTransport(code: string, onMsg: OnMsg, onJoin: (id: string) => void, onLeave: (id: string) => void, onErr: (m: string) => void): Promise<Transport> {
  const { joinRoom } = await import('trystero');
  // identity 'none': nothing is persisted outside our own localStorage keys
  // signalling relays checked reachable on 2026-12-18; six are used at once, so a few can be down
  const urls = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.snort.social', 'wss://offchain.pub', 'wss://purplerelay.com', 'wss://nostr.mom', 'wss://relay.nostr.net'];
  const room: any = joinRoom({ appId: APP, identity: 'none', relayConfig: { urls, redundancy: 6 } } as any, 'wrecklight:' + code);
  const j = room.makeAction('j'), b = room.makeAction('b');
  j.onMessage((data: any, ctx: any) => onMsg(ctx.peerId, data.ch, data.d));
  b.onMessage((data: any, ctx: any) => onMsg(ctx.peerId, 's', data instanceof ArrayBuffer ? data : data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
  room.onPeerJoin((ctx: any) => onJoin(ctx.peerId)); room.onPeerLeave((ctx: any) => onLeave(ctx.peerId));
  room.onError?.((e: any) => onErr(String(e?.code ?? e?.message ?? e)));
  const t: Transport = { ready: true, send: (ch, data, to) => { const o = to ? { target: to } : undefined; (ch === 's' ? b.send(data, o) : j.send({ ch, d: data }, o)).catch(() => {}); }, close: () => { room.leave().catch(() => {}); } };
  return t;
}

// ---- binary snapshot helpers
class Wr { dv: DataView; o = 0; u8: Uint8Array; constructor(n = 65536) { const b = new ArrayBuffer(n); this.dv = new DataView(b); this.u8 = new Uint8Array(b); }
  b(v: number) { this.dv.setUint8(this.o++, v & 255); } i8(v: number) { this.dv.setInt8(this.o++, clamp(Math.round(v), -128, 127)); } u16(v: number) { this.dv.setUint16(this.o, v & 65535, true); this.o += 2; } i16(v: number) { this.dv.setInt16(this.o, clamp(Math.round(v), -32768, 32767), true); this.o += 2; } u32(v: number) { this.dv.setUint32(this.o, v >>> 0, true); this.o += 4; } f32(v: number) { this.dv.setFloat32(this.o, v, true); this.o += 4; }
  str(s: string) { this.b(s.length); for (let i = 0; i < s.length; i++) this.b(s.charCodeAt(i)); } out() { return this.dv.buffer.slice(0, this.o); } }
class Rd { dv: DataView; o = 0; constructor(b: ArrayBuffer) { this.dv = new DataView(b); }
  b() { return this.dv.getUint8(this.o++); } i8() { return this.dv.getInt8(this.o++); } u16() { const v = this.dv.getUint16(this.o, true); this.o += 2; return v; } i16() { const v = this.dv.getInt16(this.o, true); this.o += 2; return v; } u32() { const v = this.dv.getUint32(this.o, true); this.o += 4; return v; } f32() { const v = this.dv.getFloat32(this.o, true); this.o += 4; return v; }
  str() { const n = this.b(); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(this.b()); return s; } }

interface Peer { id: string; slot: number; ent: Ent | null; queue: Input[]; last: Input; strs: Map<string, number>; newStrs: string[]; charJson: string; worldJson: string; joined: boolean; name: string }
interface Rep { e: Ent; x0: number; y0: number; z0: number; t0: number; x1: number; y1: number; z1: number; t1: number; seen: number }

const LIGHTS: [number, number, number][] = [[0, 0, 0], [1, 0.62, 0.28], [0.27, 0.85, 0.75], [1, 0.5, 0.42], [1, 0.72, 0.32]];
function lightCode(c: [number, number, number] | null) { if (!c) return 0; if (c[1] > 0.75 && c[0] < 0.5) return 2; if (c[2] > 0.38 && c[0] > 0.9 && c[1] < 0.56) return 3; if (c[1] > 0.68) return 4; return 1; }

export class Net {
  role: '' | 'host' | 'client' = '';
  t: Transport | null = null; self = 'p' + Math.random().toString(36).slice(2, 10); code = '';
  peers = new Map<string, Peer>(); evOut: Ev[] = []; snapT = 0; hostId = '';
  // client state
  reps = new Map<number, Rep>(); strs: string[] = []; myEnt = 0; mySlot = 0; clock = 0; clockInit = false; lastSnap = 0; inSeq = 0; sendBuf: any[] = [];
  pred = new Ent(); predInit = false; priv: any = null; roster: any[] = []; evIn: Ev[] = []; zoneId = ''; predAtk = 0; pending: (() => void)[] = []; welcomeT = 0; myChar: Char | null = null;
  constructor(public g: any) {}
  private status(s: string) { this.g.online.status = s; this.g.online.role = this.role; this.g.online.code = this.code; this.g.online.peers = this.role === 'host' ? this.peers.size : Math.max(0, this.roster.length - 1); if (this.g.ui?.menu?.name === 'online') this.g.ui.render(); }

  // ------------------------------------------------------------------ session control
  private async open(code: string) {
    this.code = code; const useBc = new URLSearchParams(location.search).get('net') === 'bc';
    const onMsg: OnMsg = (from, ch, data) => { try { this.onMsg(from, ch, data); } catch (e) { console.warn('[wrecklight] net message error', ch, e); } };
    const onJoin = (id: string) => this.onPeerJoin(id), onLeave = (id: string) => this.onPeerLeave(id);
    try { this.t = useBc ? bcTransport(code, this.self, onMsg, onJoin, onLeave) : await rtcTransport(code, onMsg, onJoin, onLeave, (m) => this.status('network: ' + m)); }
    catch (e) { console.warn('[wrecklight] net open failed', e); this.status('could not open a connection'); this.role = ''; }
  }
  host() {
    if (this.role) return; if (this.g.state !== 'play') { if (this.g.hasSave()) this.g.continueGame(); else this.g.newGame(); }
    this.role = 'host'; const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let c = ''; for (let i = 0; i < 5; i++) c += A[Math.floor(Math.random() * A.length)];
    const forced = new URLSearchParams(location.search).get('room'); this.status('opening…'); this.open(forced ?? c).then(() => this.status('waiting for crew'));
  }
  join(code: string) {
    if (this.role) return; this.role = 'client'; this.reps.clear(); this.strs = []; this.myEnt = 0; this.clockInit = false; this.roster = []; this.zoneId = ''; this.hostId = '';
    this.code = code; this.status('looking for the crossing…'); this.open(code).then(() => { this.welcomeT = 0; });
    setTimeout(() => { if (this.role === 'client' && !this.hostId && this.code === code) { this.g.ui.onlineMsg = `Nobody answered to ${code}. Check the code with your host and try again.`; this.leave(); } }, 14000);
  }
  leave() {
    if (!this.role) return; const was = this.role;
    if (was === 'client') this.saveGuest();
    try { this.t?.send('bye', {}); } catch { /* closing anyway */ }
    this.t?.close(); this.t = null; this.role = ''; this.code = '';
    if (was === 'host') { for (const p of this.peers.values()) if (p.ent) this.g.world.removePlayer(p.ent); this.peers.clear(); }
    this.status('');
    if (was === 'client' && this.g.state === 'play') this.g.toTitle();
  }
  saveGuest() { if (this.myChar) try { localStorage.setItem(KEY_GUEST, JSON.stringify(this.myChar)); } catch { /* ignore */ } }
  private guestChar(): Char {
    try { const c = JSON.parse(localStorage.getItem(KEY_GUEST) || 'null'); if (c && c.gear && c.gear.weapon) return c; } catch { /* fresh */ }
    try { const s = JSON.parse(localStorage.getItem('wrecklight:save') || 'null'); if (s && s.chars && s.chars[0]) return s.chars[0]; } catch { /* fresh */ }
    return newChar(1);
  }

  // ------------------------------------------------------------------ transport events
  private onPeerJoin(id: string) { if (this.role === 'host') this.t?.send('host', { v: PROTO }, id); }
  private onPeerLeave(id: string) {
    if (this.role === 'host') { const p = this.peers.get(id); if (p) { if (p.ent) { this.g.world.emit({ t: 'toast', s: `${p.name} left the crossing` }); this.g.world.removePlayer(p.ent); } this.peers.delete(id); this.status('crew aboard'); } }
    else if (this.role === 'client' && id === this.hostId) { this.g.ui.toast('The crossing closed.'); this.leave(); }
  }
  private onMsg(from: string, ch: string, d: any) {
    const g = this.g;
    if (this.role === 'host') {
      if (ch === 'hello') {
        if (this.peers.has(from)) return;
        const w: World = g.world; let slot = 0; while (w.players.some((p) => p.pl!.slot === slot)) slot++;
        if (d.v !== PROTO || slot > 3) { this.t?.send('full', { why: d.v !== PROTO ? 'version' : 'full' }, from); return; }
        const char: Char = d.char && d.char.gear ? d.char : newChar(slot); char.look = slot;
        const ent = w.addPlayer(slot, char); ent.pl!.online = true;
        const p: Peer = { id: from, slot, ent, queue: [], last: emptyInput(), strs: new Map(), newStrs: [], charJson: '', worldJson: '', joined: true, name: char.name };
        this.peers.set(from, p);
        this.t?.send('welcome', { slot, ent: ent.id, v: PROTO }, from);
        w.emit({ t: 'toast', s: `<span class="gold">${char.name}</span> joins the crossing` }); w.sfx('revive'); this.status('crew aboard');
        g.resize?.();
      } else if (ch === 'in') { const p = this.peers.get(from); if (p) for (const a of d) { p.queue.push({ mx: a[0], my: a[1], ax: a[2], ay: a[3], aiming: !!a[4], ad: a[5], held: a[6], pressed: a[7], released: 0 }); if (p.queue.length > 12) p.queue.shift(); } }
      else if (ch === 'act') { const p = this.peers.get(from); if (p && p.ent && typeof (Actions as any)[d.n] === 'function' && /^[a-zA-Z]+$/.test(d.n)) { try { (Actions as any)[d.n](g.world, p.ent, ...(d.a ?? [])); } catch (e) { console.warn('[wrecklight] remote action failed', d.n, e); } } }
      else if (ch === 'bye') this.onPeerLeave(from);
    } else if (this.role === 'client') {
      if (ch === 'host') { if (!this.hostId) { this.hostId = from; this.status('boarding…'); const c = this.guestChar(); this.t?.send('hello', { v: PROTO, char: c }, from); } }
      else if (from !== this.hostId) return;
      else if (ch === 'full') { g.ui.toast(d.why === 'version' ? 'That crossing runs a different version.' : 'That crossing is full.'); this.leave(); }
      else if (ch === 'welcome') { this.mySlot = d.slot; this.myEnt = d.ent; this.startClient(); }
      else if (ch === 'w') this.applyWorld(d);
      else if (ch === 'c') { this.myChar = d; this.applyChar(); }
      else if (ch === 'p') this.priv = d;
      else if (ch === 'r') { this.roster = d; this.status('aboard'); }
      else if (ch === 'ev') { for (const ev of d) this.evIn.push(ev); }
      else if (ch === 's') this.readSnap(d);
    }
  }
  sendAct(name: string, args: any[]) { this.t?.send('act', { n: name, a: args }, this.hostId); }

  // ------------------------------------------------------------------ host side
  onLocalJoin(_l: any) {}
  preStep(inputs: (Input | null)[]) {
    if (this.role !== 'host') return;
    for (const p of this.peers.values()) { if (!p.ent) continue; let i = p.queue.shift(); if (p.queue.length > 4) { const j = p.queue.shift()!; j.pressed |= i ? i.pressed : 0; i = j; } if (i) p.last = i; else { p.last = { ...p.last, pressed: 0, released: 0 }; } inputs[p.slot] = p.last; }
  }
  postStep() {}
  onEvent(ev: Ev) { if (this.role === 'host' && this.peers.size && ev.t !== 'save') this.evOut.push(ev); }
  private sid(p: Peer, s: string) { let i = p.strs.get(s); if (i === undefined) { i = p.strs.size; p.strs.set(s, i); p.newStrs.push(s); } return i; }
  private hostSend(dt: number) {
    const g = this.g, w: World = g.world; if (!this.peers.size || !this.t) return;
    if (this.evOut.length) { this.t.send('ev', this.evOut); this.evOut = []; }
    this.snapT += dt; if (this.snapT < 0.05) return; this.snapT = 0;
    const worldJson = JSON.stringify({ z: w.zone.id, f: w.flags, st: w.story.serialize(), surge: w.story.surge ? { i: w.story.surge.i, n: w.story.surge.waves.length } : null });
    const roster = w.players.map((p) => ({ slot: p.pl!.slot, id: p.id, name: p.pl!.char.name, look: p.pl!.char.look, lvl: p.pl!.char.level, light: p.pl!.stats.light }));
    const rj = JSON.stringify(roster);
    for (const p of this.peers.values()) {
      if (!p.ent) continue; const pl = p.ent.pl!;
      if (worldJson !== p.worldJson) { p.worldJson = worldJson; this.t.send('w', JSON.parse(worldJson), p.id); }
      if ((w.tick % 30) < 4) { const cj = JSON.stringify(pl.char); if (cj !== p.charJson) { p.charJson = cj; this.t.send('c', JSON.parse(cj), p.id); } }
      if ((p as any).rj !== rj) { (p as any).rj = rj; this.t.send('r', roster, p.id); }
      const st = pl.stats;
      this.t.send('p', { stam: Math.round(pl.stam), cds: pl.cds.map((c) => +c.toFixed(2)), flask: pl.flask, ps: pl.ps, charge: +pl.charge.toFixed(2), prompt: pl.prompt, chT: +pl.channelT.toFixed(2), chN: pl.channelNeed, ammo: pl.ammo, rl: pl.reloadT > 0 ? 1 : 0, depth: +pl.depth.toFixed(2), swim: pl.swim ? 1 : 0, sp: +(st.speed * (p.ent.slow > 0 ? 0.6 : 1) * (p.ent.snare > 0 ? 0.15 : 1) * (pl.shanty > 0 ? 1.15 : 1)).toFixed(2), fish: pl.fish ? { st: pl.fish.st, got: pl.fish.got, prog: +(pl.fish.prog ?? 0).toFixed(2), tens: +(pl.fish.tens ?? 0).toFixed(2), run: pl.fish.run ? 1 : 0 } : null, bn: pl.buffs.barnacle > 0 ? 1 : 0, rp: pl.riposteT > 0 ? 1 : 0, ct: +pl.combatT.toFixed(1), pc: +pl.petCd.toFixed(1), x: p.ent.x, y: p.ent.y }, p.id);
      // snapshot: everything within range of any player
      const wr = new Wr(); wr.b(1); wr.u32(w.tick); wr.f32(w.dayT); wr.f32(w.tide); wr.u16(w.day); wr.b((w.timeFrozen ? 1 : 0) | (w.flags.surge ? 2 : 0) | (w.cine > 0 ? 4 : 0)); wr.b(Math.round(w.rain * 255)); wr.b(Math.round(w.fog * 255)); wr.f32(w.zone.sea); wr.u16(w.bossId); wr.u16(this.sid(p, w.zone.id));
      const list: Ent[] = [];
      for (const e of w.ents) { if (e.remove) continue; if (e.k === K.Player) { list.push(e); continue; } if (e.data?.asleep && e.k === K.Enemy) continue; let near = false; for (const q of w.players) if (Math.abs(q.x - e.x) + Math.abs(q.y - e.y) < 46) { near = true; break; } if (near) list.push(e); if (list.length >= 700) break; }
      const body = new Wr(list.length * 34 + 64);
      body.u16(list.length);
      for (const e of list) {
        body.u16(e.id); body.b(e.k);
        const ai = e.ai;
        body.b((e.alive ? 1 : 0) | (e.flash > 0 ? 2 : 0) | (e.flying ? 4 : 0) | (ai && ai.st === AS.Hidden ? 8 : 0) | (ai && ai.elite ? 16 : 0) | (ai && ai.boss ? 32 : 0) | (ai && ai.alert > 0 ? 64 : 0) | (e.data?.use ? 128 : 0));
        body.u16(this.sid(p, e.k === K.Drop ? e.s : e.def)); body.u16(this.sid(p, e.model)); body.u16(this.sid(p, e.anim)); body.u16(this.sid(p, e.k === K.Obj || e.k === K.Npc ? e.s : ''));
        body.i16(e.x * 64); body.i16(e.y * 64); body.i16(e.z * 64); body.i8((((e.face % TAU) + TAU) % TAU) / TAU * 255 - 128); body.i8(e.frame); body.u16(Math.round(e.animT * 60) & 65535);
        body.b(e.maxHp > 0 ? Math.ceil(clamp(e.hp / e.maxHp, 0, 1) * 255) : 0); body.b(e.pal); body.b(clamp(e.sink * 100, 0, 255));
        body.b((e.burn > 0 ? 1 : 0) | (e.shock > 0 ? 2 : 0) | (e.poison > 0 ? 4 : 0) | (e.snare > 0 ? 8 : 0) | (e.dazzle > 0 ? 16 : 0) | (e.wet > 0 ? 32 : 0) | (e.stagT > 0 ? 64 : 0) | (e.invuln > 0 ? 128 : 0));
        body.b(clamp(e.lightR * 10, 0, 255)); body.b(lightCode(e.lightC));
        body.b(e.k === K.Drop ? (e.item ? e.item.rar : 0) : e.k === K.Area ? clamp(e.r * 10, 0, 255) : e.pl ? e.pl.ps : ai ? ai.st : 0);
        body.b(e.k === K.Area ? clamp(e.ttl * 10, 0, 255) : e.maxPoise > 0 && e.maxPoise < 900 ? clamp((e.poise / e.maxPoise) * 255, 0, 255) : 255);
        body.b(e.pl ? e.pl.slot + 1 : e.k === K.Drop ? e.owner : 0); body.b(clamp(e.alpha * 255, 0, 255)); body.b(clamp(e.h * 20, 0, 255)); body.b(clamp(e.r * 50, 0, 255));
      }
      // new strings go first so the reader can resolve indices
      wr.b(p.newStrs.length); for (const s of p.newStrs) wr.str(s.slice(0, 250)); p.newStrs = [];
      const a = new Uint8Array(wr.o + body.o); a.set(wr.u8.subarray(0, wr.o), 0); a.set(body.u8.subarray(0, body.o), wr.o);
      this.t.send('s', a.buffer, p.id);
    }
  }

  // ------------------------------------------------------------------ client side
  private startClient() {
    const g = this.g; g.ui.hideTitle(); if (g.ui.menu) g.ui.close(true);
    const w = new World(1, true); g.world = w; g.state = 'play'; g.view.attract = null; g.view.camInit = false;
    const dev = g.input.devices().slice().sort((a: any, b: any) => b.lastUsed - a.lastUsed)[0] ?? g.input.kbm;
    const ent = new Ent(); ent.k = K.Player; ent.id = this.myEnt; this.myChar = this.myChar ?? this.guestChar(); initPlayer(w, ent, this.mySlot, this.myChar); ent.x = ent.px = 150; ent.y = ent.py = 150;
    w.ents.push(ent); w.byId.set(ent.id, ent); w.players.push(ent);
    g.locals = [{ dev, ent, slot: this.mySlot }]; this.predInit = false; this.pred.r = 0.32; this.pred.solid = true;
    this.status('aboard'); g.ui.banner('ABOARD', 'You have joined a friend\'s crossing.');
  }
  private applyWorld(d: any) {
    const w: World = this.g.world; if (!w.replica) { this.pending.push(() => this.applyWorld(d)); return; }
    Object.keys(w.flags).forEach((k) => delete w.flags[k]); Object.assign(w.flags, d.f); w.story.load(d.st); w.story.complete = !!d.st.complete;
    (w.story as any).surge = d.surge ? { i: d.surge.i, waves: new Array(d.surge.n) } : null;
    if (d.z !== this.zoneId) { this.zoneId = d.z; w.setZone(d.z); const me = this.mine(); this.reps.clear(); if (me) { w.ents.push(me); w.byId.set(me.id, me); w.players = [me]; } this.predInit = false; this.g.view.camInit = false; }
    // lit beacons show their fires
    const z = w.zone; for (const k of Object.keys(w.story.beacons)) { const p = z.propByTag(k); if (p && w.story.beacons[k] && p.model === 'beacon_off') z.swapProp(p, 'beacon_on'); }
    if (w.flags.ending === 1) { const nb = z.propByTag('nameboards'); if (nb && !nb.hidden) z.removeProp(nb); }
  }
  private mine(): Ent | undefined { return this.g.locals[0]?.ent; }
  private applyChar() { const me = this.mine(); if (!me || !this.myChar) return; const pl = me.pl!; pl.char = this.myChar; pl.stats = computeStats(pl.char); me.maxHp = pl.stats.maxHp; me.model = 'pl_' + pl.char.gear.weapon.wc; if (this.g.ui.menu) this.g.ui.render(); }
  private readSnap(buf: ArrayBuffer) {
    const g = this.g, w: World = g.world; if (!w.replica) return;
    const r = new Rd(buf); if (r.b() !== 1) return;
    const tick = r.u32(); w.dayT = r.f32(); w.tide = r.f32(); w.day = r.u16(); const fb = r.b(); w.timeFrozen = !!(fb & 1); w.cine = fb & 4 ? 1 : 0; w.rain = r.b() / 255; w.fog = r.b() / 255; const sea = r.f32(); if (w.zone.interior) w.zone.sea = sea; w.bossId = r.u16(); const zi = r.u16();
    const ns = r.b(); for (let i = 0; i < ns; i++) this.strs.push(r.str());
    if (this.strs[zi] !== w.zone.id) return; // world message for the new zone has not arrived yet
    w.tick = tick; w.time = tick * DT; const now = performance.now() / 1000; const ht = tick * DT;
    if (!this.clockInit || Math.abs(ht - now - this.clock) > 0.5) { this.clock = ht - now; this.clockInit = true; } else this.clock += (ht - now - this.clock) * 0.05;
    this.lastSnap = now;
    const n = r.u16(); const seen = tick;
    for (let i = 0; i < n; i++) {
      const id = r.u16(), k = r.b(), bits = r.b(), def = this.strs[r.u16()] ?? '', model = this.strs[r.u16()] ?? '', anim = this.strs[r.u16()] ?? 'idle', s = this.strs[r.u16()] ?? '';
      const x = r.i16() / 64, y = r.i16() / 64, z = r.i16() / 64, face = ((r.i8() + 128) / 255) * TAU, frame = r.i8(), animT = r.u16() / 60;
      const hp = r.b(), pal = r.b(), sink = r.b() / 100, stt = r.b(), lr = r.b() / 10, lc = r.b(), x1 = r.b(), x2 = r.b(), slot = r.b(), alpha = r.b() / 255, hh = r.b() / 20, rad = r.b() / 50;
      let rep = this.reps.get(id);
      if (!rep) {
        let e: Ent;
        if (id === this.myEnt && this.mine()) e = this.mine()!; else { e = new Ent(); e.id = id; e.k = k; w.ents.push(e); w.byId.set(id, e); if (k === K.Player) { initPlayer(w, e, slot - 1, newChar(slot - 1)); w.players.push(e); } if (k === K.Enemy) e.ai = { st: 0, boss: false, elite: false, alert: 0 } as any; if (k === K.Drop) e.item = { rar: 0 } as any; e.data = {}; }
        rep = { e, x0: x, y0: y, z0: z, t0: ht, x1: x, y1: y, z1: z, t1: ht, seen }; this.reps.set(id, rep); e.x = e.px = x; e.y = e.py = y; e.z = e.pz = z;
      }
      const e = rep.e; rep.x0 = rep.x1; rep.y0 = rep.y1; rep.z0 = rep.z1; rep.t0 = rep.t1; rep.x1 = x; rep.y1 = y; rep.z1 = z; rep.t1 = ht; rep.seen = seen;
      if (Math.hypot(rep.x1 - rep.x0, rep.y1 - rep.y0) > 6) { rep.x0 = x; rep.y0 = y; }
      e.k = k; e.alive = !!(bits & 1); e.flash = bits & 2 ? 0.1 : 0; e.flying = !!(bits & 4); e.def = def; e.model = model; e.s = k === K.Drop ? def : s; e.anim = anim; e.face = face; e.frame = frame; e.animT = animT; e.pal = pal; e.sink = sink; e.alpha = alpha; e.h = hh; e.r = rad;
      e.maxHp = hp || k === K.Enemy || k === K.Player ? 255 : 0; e.hp = hp; e.burn = stt & 1 ? 1 : 0; e.shock = stt & 2 ? 1 : 0; e.poison = stt & 4 ? 1 : 0; e.snare = stt & 8 ? 1 : 0; e.dazzle = stt & 16 ? 1 : 0; e.wet = stt & 32 ? 1 : 0; e.stagT = stt & 64 ? 1 : 0; e.invuln = stt & 128 ? 0.1 : 0;
      e.lightR = lr; e.lightC = lc ? LIGHTS[lc] : null; e.team = k === K.Enemy ? (ENEMIES[def]?.team ?? 2) : k === K.Player || k === K.Pet || k === K.Turret ? 1 : 0;
      if (k === K.Enemy && e.ai) { const ai: any = e.ai; ai.st = bits & 8 ? AS.Hidden : x1; ai.elite = !!(bits & 16); ai.boss = !!(bits & 32); ai.alert = bits & 64 ? 1 : 0; e.maxPoise = x2 < 255 ? 255 : 999; e.poise = x2; }
      if (k === K.Drop && e.item) { (e.item as any).rar = x1; e.owner = slot; }
      if (k === K.Area) { e.r = x1 / 10; e.ttl = x2 / 10; e.t = (e.t || 0); e.data = e.data ?? {}; }
      if (k === K.Obj) { e.data = e.data ?? {}; e.data.use = bits & 128 ? 'x' : ''; }
      if (k === K.Proj) e.data = { model: def };
      if (k === K.Player && e.pl) { const pl = e.pl; if (id !== this.myEnt) { pl.ps = x1; pl.slot = slot - 1; } const ro = this.roster.find((q) => q.id === id); if (ro) { pl.char.name = ro.name; pl.char.look = ro.look; pl.char.level = ro.lvl; pl.stats.light = ro.light; } if (id === this.myEnt) { e.maxHp = pl.stats.maxHp; e.hp = Math.ceil((hp / 255) * e.maxHp); } }
    }
    // drop what the host no longer sends
    for (const [id, rep] of this.reps) if (rep.seen !== seen && id !== this.myEnt) { this.reps.delete(id); w.byId.delete(id); const i = w.ents.indexOf(rep.e); if (i >= 0) w.ents.splice(i, 1); if (rep.e.k === K.Player) w.players = w.players.filter((p) => p !== rep.e); }
  }
  /** Client frame: send input, interpolate the world, predict our own movement, replay events. */
  private clientFrame(dt: number) {
    const g = this.g, w: World = g.world; const l = g.locals[0]; if (!l || !w.replica) return;
    while (this.pending.length) this.pending.shift()!();
    const me: Ent = l.ent; const pl = me.pl!;
    // input → host (one per frame; the host consumes one per tick and repeats when starved)
    const i: Input = g.input.build(l.dev, me, g.view, emptyInput());
    if (g.ui.menu && g.ui.menu.name !== 'fish') { i.pressed = 0; i.held = 0; i.mx = i.my = 0; }
    this.sendBuf.push([+i.mx.toFixed(3), +i.my.toFixed(3), +i.ax.toFixed(3), +i.ay.toFixed(3), i.aiming ? 1 : 0, +i.ad.toFixed(1), i.held, i.pressed]);
    if (this.sendBuf.length >= 1 && this.hostId) { this.t?.send('in', this.sendBuf, this.hostId); this.sendBuf = []; }
    // private state from the host
    const pv = this.priv;
    if (pv) { pl.stam = pv.stam; pl.cds = pv.cds; pl.flask = pv.flask; pl.ps = pv.ps; pl.charge = pv.charge; pl.prompt = pv.prompt; pl.channelT = pv.chT; pl.channelNeed = pv.chN; pl.ammo = pv.ammo; pl.reloadT = pv.rl; pl.depth = pv.depth; pl.swim = !!pv.swim; pl.fish = pv.fish; pl.buffs.barnacle = pv.bn; pl.riposteT = pv.rp; pl.combatT = pv.ct; pl.petCd = pv.pc ?? 0; pl.input = i; }
    if (i.aiming) { pl.aimX = i.ax; pl.aimY = i.ay; } else if (Math.hypot(i.mx, i.my) > 0.25) { const m = Math.hypot(i.mx, i.my); pl.aimX = i.mx / m; pl.aimY = i.my / m; }
    // interpolate everyone else ~100 ms in the past
    const rt = performance.now() / 1000 + this.clock - 0.1;
    for (const rep of this.reps.values()) {
      const e = rep.e; if (e === me) continue; const span = rep.t1 - rep.t0; const k = span > 0 ? clamp((rt - rep.t0) / span, 0, 1.4) : 1;
      e.x = e.px = rep.x0 + (rep.x1 - rep.x0) * k; e.y = e.py = rep.y0 + (rep.y1 - rep.y0) * k; e.z = e.pz = rep.z0 + (rep.z1 - rep.z0) * k;
      if (e.k === K.Area) e.t += dt; if (e.frame < 0) e.animT += dt;
    }
    // our own character: predicted locally, gently pulled to the host's truth
    const mr = this.reps.get(this.myEnt);
    if (mr) {
      const P = this.pred; if (!this.predInit) { P.x = mr.x1; P.y = mr.y1; this.predInit = true; }
      const sx = mr.x1, sy = mr.y1; const free = pl.ps === PS.Free || pl.ps === PS.Block || pl.ps === PS.Charge || pl.ps === PS.Cast || pl.ps === PS.Down;
      if (free) { const f = (pl.ps === PS.Free ? 1 : pl.ps === PS.Down ? 0.14 : 0.36) * (pv ? pv.sp : 1) * (pl.swim ? 0.5 : 1) * 5.6; if (i.mx || i.my) w.move(P, i.mx * f * dt, i.my * f * dt); const k = 1 - Math.exp(-dt * 5); P.x += (sx - P.x) * k; P.y += (sy - P.y) * k; }
      else { const k = 1 - Math.exp(-dt * 22); P.x += (sx - P.x) * k; P.y += (sy - P.y) * k; }
      if (Math.hypot(sx - P.x, sy - P.y) > 2.6) { P.x = sx; P.y = sy; }
      me.x = me.px = P.x; me.y = me.py = P.y; me.z = me.pz = mr.z1;
      // instant feedback for our own swings and turns
      if (this.predAtk > 0) this.predAtk -= dt;
      if (pl.ps === PS.Free && (i.pressed & BTN.ATK)) this.predAtk = 0.14;
      if (pl.ps === PS.Free) { if (this.predAtk > 0) { me.anim = 'a1'; me.frame = this.predAtk > 0.07 ? 0 : 1; me.face = Math.atan2(pl.aimY, pl.aimX); } else if (Math.hypot(i.mx, i.my) > 0.2) { me.face = Math.atan2(i.my, i.mx); if (me.anim === 'idle') { me.anim = 'run'; me.frame = -1; } } }
      if (me.frame < 0) me.animT += dt;
    }
    w.rebuildGrid();
    const evs = this.evIn; this.evIn = []; for (const ev of evs) g.onEvent(ev);
    // host silence → the crossing is gone
    if (this.lastSnap && performance.now() / 1000 - this.lastSnap > 12) { g.ui.toast('Lost the crossing.'); this.leave(); }
  }
  update(dt: number) {
    if (this.role === 'host') this.hostSend(dt);
    else if (this.role === 'client') { if (this.g.world?.replica) this.clientFrame(dt); else { this.welcomeT += dt; if (this.welcomeT > 25 && !this.hostId) { this.g.ui.toast('No crossing found with that code.'); this.leave(); } } }
  }
}
