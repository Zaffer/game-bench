// Online co-op, "remote couch": the HOST runs the whole game and streams canvas + audio; each GUEST is a thin client
// that sends its InputFrame and shows the stream with a mirrored copy of the host's DOM UI on top.
// Nothing in here runs (and trystero is not even evaluated) until host() or join() is called.
import { G } from '../core/game';
import { Btn, emptyFrame } from '../core/types';
import type { InputFrame, UiAction, Vec2 } from '../core/types';
import type { Room, MessageAction } from 'trystero';

export const APP_ID = 'gloamwick:coop:v1';
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';   // letters only: the pixel font's 2/Z and 5/S are too alike
export const MAX_GUESTS = 3;
const NBTN = 15, IN_BYTES = 28;
const UI_ACTIONS: UiAction[] = ['up', 'down', 'left', 'right', 'confirm', 'cancel', 'tabL', 'tabR', 'menu', 'journal', 'alt', 'alt2'];
const SILENCE_MS = 500, TIMEOUT_MS = 5000, KEEPALIVE_MS = 100, MIRROR_MS = 125, AWAY_MS = 2000, RECONNECT_MS = 12000;
/** the stream is the internal pixel-art picture at this integer multiple (sharp when shown with image-rendering: pixelated) */
export const STREAM_MULT = 2;

export type NetRole = 'none' | 'host' | 'guest';
export type NetState = 'idle' | 'connecting' | 'waiting' | 'connected' | 'hostleft' | 'error';
export interface NetGuestInfo { slot: number; name: string; ping: number }
interface Hi { t: 'host' | 'hello' | 'welcome' | 'full' | 'bye' | 'hb'; slot?: number; name?: string; color?: number; hud?: number; n?: number }
interface MirrorMsg { w: number; h: number; hs: string; cls: string; html: string; im?: Record<string, string> }
interface Guest { id: string; name: string; slot: number; frame: InputFrame; last: number; seq: number; cnt: Uint8Array | null; ping: number; tuned: boolean; ptr: boolean; px: number; py: number; joined: boolean; sil: boolean }

export const net = {
  role: 'none' as NetRole, state: 'idle' as NetState, code: '', error: '', ping: -1, slot: -1,
  /** guest: who the host made us ('' until welcomed), accent as #rrggbb, HUD card index */
  name: '', color: '', hud: -1,
  /** guest: no picture / word from the host for 2 s; guest: trying to find the host again */
  away: false, reconnecting: false,
  /** bumps on every visible change (screens re-render when it moves) */
  version: 0,
};
let room: Room | null = null;
let aHi: MessageAction<Hi> | null = null, aIn: MessageAction<Uint8Array> | null = null, aUi: MessageAction<MirrorMsg> | null = null, aCk: MessageAction<number[]> | null = null;
let timers: number[] = [], offs: (() => void)[] = [];
let epoch = 0;

function setState(s: NetState, error = ''): void {
  net.state = s; net.error = error; net.version++;
  try { G.events.emit('netState', { role: net.role, state: s, code: net.code }); } catch { /* listeners must not break the session */ }
}
export function randomCode(): string {
  const r = new Uint8Array(5); crypto.getRandomValues(r);
  let s = ''; for (let i = 0; i < 5; i++) s += CODE_ALPHABET[r[i] % CODE_ALPHABET.length];
  return s;
}
export function cleanCode(raw: string): string {
  let s = ''; const u = (raw || '').toUpperCase();
  for (let i = 0; i < u.length && s.length < 5; i++) if (CODE_ALPHABET.indexOf(u[i]) >= 0) s += u[i];
  return s;
}
function uiRoot(): HTMLElement { return document.getElementById('ui') as HTMLElement; }
function every(ms: number, fn: () => void): void { timers.push(window.setInterval(() => { try { fn(); } catch (e) { console.error('[gloamwick] net tick failed', e); } }, ms)); }

async function open(code: string): Promise<{ my: number; T: typeof import('trystero') }> {
  await leave(true);
  const my = ++epoch;
  net.code = code; net.ping = -1; net.slot = -1; net.name = ''; net.color = ''; net.hud = -1; net.away = false; net.reconnecting = false;
  setState('connecting');
  const T = await import('trystero');
  if (my !== epoch) return { my: -1, T };
  room = T.joinRoom({ appId: APP_ID }, 'gloamwick:' + code);
  aHi = room.makeAction<Hi>('hi'); aIn = room.makeAction<Uint8Array>('in'); aUi = room.makeAction<MirrorMsg>('ui'); aCk = room.makeAction<number[]>('ck');
  let warned = false;
  offs.push(room.onError((e) => {
    if (!warned) { warned = true; console.warn('[gloamwick] net: a relay or peer link failed (' + e.code + '); carrying on with the others'); }
    if (e.code === 'relay-failed' && net.state !== 'connected') setState('error', 'The relay could not be reached.');
  }));
  // no relay socket open after a while = signalling is unreachable from here
  const t0 = performance.now(); let relayOk = false;
  every(1000, () => {
    if (relayOk || my !== epoch) return;
    const socks = T.getRelaySockets(); let n = 0;
    for (const k in socks) if (socks[k] && socks[k].readyState === 1) n++;
    if (n > 0) { relayOk = true; if (net.role === 'guest' && net.state === 'connecting') setState('waiting'); }
    else if (performance.now() - t0 > 12000 && net.state !== 'connected' && net.state !== 'error') setState('error', 'The relay could not be reached.');
  });
  return { my, T };
}

// =====================================================================================================================
// HOST
// =====================================================================================================================
const guests = new Map<string, Guest>();
const CHIP_CSS = 'left:50%;bottom:6px;transform:translateX(-50%);padding:3px 10px;border-radius:10px;background:rgba(13,11,20,.72);color:#f2ead2;font:12px ui-monospace,Menlo,Consolas,monospace;white-space:nowrap;letter-spacing:.04em;pointer-events:none';
let stream: MediaStream | null = null, audioTap: MediaStreamAudioDestinationNode | null = null;
let origUiActions: (() => UiAction[]) | null = null;
const remoteUi: UiAction[] = [];
let observer: MutationObserver | null = null, mirrorDirty = true, lastHtml = '';
const imgIds = new Map<string, string>(), imgSent = new Set<string>(), imgCache = new WeakMap<HTMLCanvasElement, { url: string; t: number }>();
const tmp: Vec2 = { x: 0, y: 0 };

export function guestList(): NetGuestInfo[] {
  const out: NetGuestInfo[] = [];
  guests.forEach((g) => { const p = playerOf(g.slot); out.push({ slot: p ? p.player!.slot : g.slot, name: p ? p.player!.name : 'Lamplighter', ping: g.ping }); });
  return out.sort((a, b) => a.slot - b.slot);
}
function playerOf(inputSlot: number) {
  for (let i = 0; i < G.players.length; i++) if (G.players[i].player!.inputSlot === inputSlot) return G.players[i];
  return null;
}
function freeSlot(): number {
  for (let s = 1; s <= 3; s++) {
    let used = !!playerOf(s);
    guests.forEach((g) => { if (g.slot === s) used = true; });
    if (!used) return s;
  }
  return -1;
}
let cap: HTMLCanvasElement | null = null, capCtx: CanvasRenderingContext2D | null = null, capRaf = 0, hostChip: HTMLDivElement | null = null;
/** copy the game picture, nearest-neighbour, to internal x STREAM_MULT. Registered after the game's own frame callback, so it
 *  always sees the frame just drawn. Idle (one compare) while nobody is connected. */
function capTick(): void {
  capRaf = requestAnimationFrame(capTick);
  if (!cap || !capCtx || !guests.size) return;
  const src = document.getElementById('game') as HTMLCanvasElement;
  const sc = Math.max(1, (G.renderer && G.renderer.scale) || 1), m = Math.min(sc, STREAM_MULT);
  const w = Math.max(2, Math.round(src.width * m / sc) & ~1), h = Math.max(2, Math.round(src.height * m / sc) & ~1);
  if (cap.width !== w || cap.height !== h) { cap.width = w; cap.height = h; }
  capCtx.imageSmoothingEnabled = false;
  try { capCtx.drawImage(src, 0, 0, w, h); } catch { /* context lost: keep the last picture */ }
}
function makeStream(): MediaStream {
  cap = document.createElement('canvas'); cap.width = 960; cap.height = 540;
  capCtx = cap.getContext('2d', { alpha: false });
  const st = cap.captureStream(60);
  capRaf = requestAnimationFrame(capTick);
  for (const t of st.getVideoTracks()) { try { t.contentHint = 'detail'; } catch { /* optional */ } }
  try {
    G.audio.unlock();
    const eng = (G.audio as unknown as { _engine?: () => { out: AudioNode } | null })._engine?.();
    if (eng) {
      audioTap = (eng.out.context as AudioContext).createMediaStreamDestination();
      eng.out.connect(audioTap);
      for (const t of audioTap.stream.getAudioTracks()) st.addTrack(t);
    }
  } catch (e) { console.warn('[gloamwick] net: no audio capture', e); }
  return st;
}
function tune(pc: RTCPeerConnection | null): boolean {
  if (!pc) return false;
  for (const s of pc.getSenders()) {
    if (!s.track || s.track.kind !== 'video') continue;
    const p = s.getParameters();
    if (!p.encodings || !p.encodings.length) return false;
    const e = p.encodings[0] as RTCRtpEncodingParameters & { minBitrate?: number };
    e.maxBitrate = 8_000_000; e.minBitrate = 1_500_000; e.maxFramerate = 60; e.scaleResolutionDownBy = 1; e.priority = 'high'; e.networkPriority = 'high';
    (p as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference = 'maintain-resolution';
    s.setParameters(p).catch(() => { /* browser may refuse; defaults still work */ });
    return true;
  }
  return false;
}
function dropGuest(id: string, why: string): void {
  const g = guests.get(id); if (!g) return;
  guests.delete(id);
  const p = playerOf(g.slot);
  try { if (p) G.sim.removePlayer(p.player!.slot); } catch (e) { console.error('[gloamwick] net removePlayer failed', e); }
  G.input.setVirtual(g.slot, null);
  if (g.joined) G.ui.toast((g.name || 'A friend') + ' ' + why + '.', { kind: 'info' });
  net.version++;
}
function onInput(d: Uint8Array, id: string): void {
  const g = guests.get(id); if (!g || !d || d.length < IN_BYTES) return;
  const seq = d[0] | (d[1] << 8), f = g.frame;
  if (g.cnt && ((seq - g.seq) & 0xffff) > 0x8000) return;             // stale
  g.seq = seq; g.last = performance.now(); g.sil = false;
  const held = (d[2] | (d[3] << 8)) & ~Btn.Pause;
  let pressed = 0;
  if (g.cnt) { for (let i = 0; i < NBTN; i++) if (d[4 + i] !== g.cnt[i]) pressed |= 1 << i; } else g.cnt = new Uint8Array(NBTN);
  for (let i = 0; i < NBTN; i++) g.cnt[i] = d[4 + i];
  pressed &= ~Btn.Pause;
  f.released |= (f.held & ~held) | (pressed & ~held);
  f.pressed |= pressed; f.held = held;
  f.moveX = ((d[19] << 24) >> 24) / 127; f.moveY = ((d[20] << 24) >> 24) / 127;
  f.aimX = ((d[21] << 24) >> 24) / 127; f.aimY = ((d[22] << 24) >> 24) / 127;
  g.ptr = (d[23] & 1) !== 0; g.px = (d[24] | (d[25] << 8)) / 65535; g.py = (d[26] | (d[27] << 8)) / 65535;
  if (!g.ptr) { f.hasAimPoint = false; f.aimWX = 0; f.aimWY = 0; }
  for (let i = IN_BYTES; i < d.length; i++) { const a = UI_ACTIONS[d[i]]; if (a && a !== 'menu') remoteUi.push(a); }
}
function welcome(g: Guest): void {
  const p = playerOf(g.slot);
  const m: Hi = p ? { t: 'welcome', slot: p.player!.slot, name: p.player!.name, color: p.player!.color, hud: G.players.indexOf(p) } : { t: 'welcome', slot: g.slot };
  if (aHi) void aHi.send(m, { target: g.id }).catch(() => { /* gone */ });
}
function hostChipTick(): void {
  if (!hostChip) return;
  const n = guests.size, on = !!(G.sim && G.sim.started) && !G.ui.capturing;
  const t = on ? 'ONLINE \u00b7 ' + net.code + ' \u00b7 ' + (n === 0 ? 'waiting for friends' : n === 1 ? '1 friend' : n + ' friends') : '';
  if (hostChip.textContent !== t) { hostChip.textContent = t; hostChip.style.display = t ? '' : 'none'; }
}
function hostTick(): void {
  const now = performance.now(), canPlay = G.sim && G.sim.started && !G.ui.blocking;
  let cw = 0, ch = 0;
  guests.forEach((g) => {
    if (now - g.last > TIMEOUT_MS) { dropGuest(g.id, 'lost the road (timed out)'); return; }
    const f = g.frame;
    if (now - g.last > SILENCE_MS && !g.sil) { g.sil = true; f.released |= f.held; f.held = 0; f.moveX = f.moveY = f.aimX = f.aimY = 0; f.hasAimPoint = false; g.ptr = false; }
    let p = playerOf(g.slot);
    if (!p && canPlay) {
      G.input.setVirtual(g.slot, f);
      try { G.sim.addPlayer(g.slot); p = playerOf(g.slot); } catch (e) { console.error('[gloamwick] net addPlayer failed', e); }
      if (p && !g.joined) { g.joined = true; g.name = p.player!.name; G.ui.toast(g.name + ' joined from afar.', { kind: 'good' }); }
      if (p) welcome(g);
      net.version++;
    }
    if (g.ptr && p && G.renderer) {                                    // mouse guests: cursor (normalised over the picture) -> world aim
      if (!cw) { const r = (document.getElementById('game') as HTMLElement).getBoundingClientRect(); cw = r.width || 1; ch = r.height || 1; }
      const cx = g.px * cw, cy = g.py * ch;
      try {
        G.renderer.screenToWorld(cx, cy, tmp);
        if (tmp.x === tmp.x && tmp.y === tmp.y) { f.aimWX = tmp.x; f.aimWY = tmp.y; f.hasAimPoint = true; }
        G.renderer.worldToScreen(p.x, p.y, p.z + p.height * 0.5, tmp);
        const dx = cx - tmp.x, dy = cy - tmp.y, m = Math.hypot(dx, dy);
        if (m > 2) { f.aimX = dx / m; f.aimY = dy / m; }
      } catch { f.hasAimPoint = false; }
    }
    if (!g.tuned && room) g.tuned = tune(room.getPeers()[g.id]?.connection ?? null);
  });
}
function snapshot(root: HTMLElement): { html: string; im: Record<string, string> | undefined } {
  const clone = root.cloneNode(true) as HTMLElement;
  const a = Array.from(root.getElementsByTagName('canvas')), b = Array.from(clone.getElementsByTagName('canvas'));
  const now = performance.now(); let im: Record<string, string> | undefined;
  for (let i = 0; i < a.length && i < b.length; i++) {
    const c = a[i]; if (c.closest('.gw-touch') || !c.width || !c.height) continue;
    let e = imgCache.get(c);
    if (!e || now - e.t > 2000) { let url = ''; try { url = c.toDataURL(); } catch { /* tainted / gl */ } e = { url, t: now }; imgCache.set(c, e); }
    if (!e.url) continue;
    let id = imgIds.get(e.url); if (!id) { id = (imgIds.size + 1).toString(36); imgIds.set(e.url, id); }
    if (!imgSent.has(id)) { imgSent.add(id); (im || (im = {}))[id] = e.url; }
    const img = document.createElement('img');
    img.className = c.className; img.setAttribute('style', (c.getAttribute('style') || '') + ';image-rendering:pixelated');
    img.setAttribute('width', String(c.width)); img.setAttribute('height', String(c.height)); img.setAttribute('data-gi', id);
    b[i].replaceWith(img);
  }
  clone.querySelectorAll('.gw-touch').forEach((t) => { t.innerHTML = ''; });   // the host's own touch pad is not for guests
  return { html: clone.innerHTML, im };
}
function mirrorTick(): void {
  if (!mirrorDirty || !guests.size || !aUi) return;
  mirrorDirty = false;
  const root = uiRoot(), s = snapshot(root);
  if (s.html === lastHtml && !s.im) return;
  lastHtml = s.html;
  void aUi.send({ w: window.innerWidth, h: window.innerHeight, hs: document.documentElement.getAttribute('style') || '', cls: root.className, html: s.html, im: s.im }).catch(() => { /* peer went away */ });
}

export async function host(): Promise<void> {
  const code = randomCode();
  net.role = 'host';
  const { my } = await open(code);
  if (my < 0 || !room) return;
  const r = room;
  stream = makeStream();
  origUiActions = G.input.uiActions;
  const orig = origUiActions.bind(G.input);
  G.input.uiActions = () => { const a = orig(); if (remoteUi.length) { for (let i = 0; i < remoteUi.length; i++) a.push(remoteUi[i]); remoteUi.length = 0; } return a; };
  observer = new MutationObserver(() => { mirrorDirty = true; });
  observer.observe(uiRoot(), { subtree: true, childList: true, attributes: true, characterData: true });
  offs.push(r.onPeerJoin((c) => { void aHi!.send({ t: 'host' }, { target: c.peerId }).catch(() => { /* gone */ }); }));
  offs.push(r.onPeerLeave((c) => dropGuest(c.peerId, 'left the vigil')));
  offs.push(aHi!.onMessage((m, c) => {
    if (m.t === 'bye') { dropGuest(c.peerId, 'left the vigil'); return; }
    if (m.t !== 'hello') return;
    const old = guests.get(c.peerId);
    if (old) { old.last = performance.now(); welcome(old); return; }   // a guest that lost us for a moment and found us again
    const slot = guests.size >= MAX_GUESTS ? -1 : freeSlot();
    if (slot < 0) { void aHi!.send({ t: 'full' }, { target: c.peerId }); return; }
    const g: Guest = { id: c.peerId, slot, name: '', frame: emptyFrame(), last: performance.now(), seq: 0, cnt: null, ping: -1, tuned: false, ptr: false, px: 0, py: 0, joined: false, sil: false };
    guests.set(c.peerId, g);
    G.input.setVirtual(slot, g.frame);
    welcome(g);
    if (stream) void r.addStream(stream, { target: c.peerId }).catch((e) => console.warn('[gloamwick] net addStream failed', e));
    lastHtml = ''; imgSent.clear(); mirrorDirty = true;                // newcomers need the whole picture
    net.version++;
  }));
  offs.push(aIn!.onMessage((d, c) => onInput(d, c.peerId)));
  offs.push(aCk!.onMessage((path, c) => {
    if (!guests.has(c.peerId) || !Array.isArray(path) || path.length > 40) return;
    let n: Element | null = uiRoot();
    for (let i = 0; i < path.length && n; i++) n = n.children[path[i]] || null;
    if (n && n !== uiRoot()) (n as HTMLElement).click();
  }));
  every(16, hostTick);
  every(MIRROR_MS, mirrorTick);
  every(1000, () => { if (guests.size && aHi) void aHi.send({ t: 'hb', n: G.players.length }).catch(() => { /* none */ }); });
  hostChip = document.createElement('div'); hostChip.id = 'gloamwick-net-chip';
  hostChip.style.cssText = CHIP_CSS + ';position:fixed;z-index:30;display:none';
  document.body.appendChild(hostChip);
  every(400, hostChipTick);
  every(2500, () => { guests.forEach((g) => { r.ping(g.id).then((ms) => { if (g.ping !== Math.round(ms)) { g.ping = Math.round(ms); net.version++; } }).catch(() => { /* gone */ }); }); });
  setState('connected');
  try { await r.ready; } catch { if (my === epoch) setState('error', 'The relay could not be reached.'); }
}

// =====================================================================================================================
// GUEST
// =====================================================================================================================
let hostId = '', layer: HTMLDivElement | null = null, video: HTMLVideoElement | null = null, frameEl: HTMLIFrameElement | null = null, chip: HTMLDivElement | null = null;
let raf = 0, lastMsg = 0, lastSend = 0, seq = 0, mirrorW = 0, mirrorH = 0, leaving = false, gotMirror = 0;
let notice: HTMLDivElement | null = null, youStyle: HTMLStyleElement | null = null, recon = 0, vidT = -1, vidAt = 0, volume = 1, chipKey = '';
const VOL_KEY = 'gloamwick:netvol';
/** guest: loudness of the host's mix on this machine, 0..1 (remembered) */
export function guestVolume(v?: number): number {
  if (typeof v === 'number') { volume = Math.max(0, Math.min(1, v)); if (video) video.volume = volume; try { localStorage.setItem(VOL_KEY, String(volume)); } catch { /* private mode */ } }
  return volume;
}
const cnt = new Uint8Array(NBTN), pkt = new Uint8Array(IN_BYTES), prev = new Uint8Array(IN_BYTES), outUi: number[] = [];
const dict: Record<string, string> = {};
const rect = { x: 0, y: 0, w: 1, h: 1, s: 1 };
let onLeavePrompt: (() => void) | null = null;
/** the guest's Esc / Start: index.ts supplies the "leave?" prompt */
export function setLeavePrompt(fn: () => void): void { onLeavePrompt = fn; }
export function guestInfo(): { video: { w: number; h: number; t: number } | null; mirrorLen: number; mirrors: number; hostId: string; sent: number } {
  const root = frameEl && frameEl.contentDocument ? frameEl.contentDocument.getElementById('ui') : null;
  return { video: video ? { w: video.videoWidth, h: video.videoHeight, t: video.currentTime } : null, mirrorLen: root ? root.innerHTML.length : 0, mirrors: gotMirror, hostId, sent: seq };
}
export function mirrorText(): string {
  const root = frameEl && frameEl.contentDocument ? frameEl.contentDocument.getElementById('ui') : null;
  return root ? root.innerHTML : '';
}

function morph(dst: Element, src: Element): void {
  const da = dst.attributes, sa = src.attributes;
  for (let i = da.length - 1; i >= 0; i--) { const n = da[i].name; if (!src.hasAttribute(n)) dst.removeAttribute(n); }
  for (let i = 0; i < sa.length; i++) { const a = sa[i]; if (dst.getAttribute(a.name) !== a.value) dst.setAttribute(a.name, a.value); }
  morphKids(dst, src);
}
function morphKids(dst: Element, src: Element): void {
  let d = dst.firstChild, s = src.firstChild;
  while (s) {
    const sn = s.nextSibling;
    if (!d) dst.appendChild(s);
    else if (d.nodeType === s.nodeType && d.nodeName === s.nodeName) {
      if (d.nodeType === 1) morph(d as Element, s as Element); else if (d.nodeValue !== s.nodeValue) d.nodeValue = s.nodeValue;
      d = d.nextSibling;
    } else { const nd = d.nextSibling; dst.replaceChild(s, d); d = nd; }
    s = sn;
  }
  while (d) { const nd = d.nextSibling; dst.removeChild(d); d = nd; }
}
function layout(): void {
  if (!layer || !video) return;
  const gw = window.innerWidth, gh = window.innerHeight;
  const w = mirrorW || video.videoWidth || gw, h = mirrorH || video.videoHeight || gh;
  const s = Math.min(gw / w, gh / h);
  rect.s = s; rect.w = w * s; rect.h = h * s; rect.x = (gw - rect.w) / 2; rect.y = (gh - rect.h) / 2;
  video.style.cssText = `position:absolute;left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${rect.h}px;object-fit:fill;image-rendering:pixelated;background:#0d0b14`;
  if (frameEl) frameEl.style.cssText = `position:absolute;left:${rect.x}px;top:${rect.y}px;width:${w}px;height:${h}px;border:0;transform-origin:0 0;transform:scale(${s});pointer-events:none;background:transparent`;
}
function onMirror(m: MirrorMsg): void {
  if (!frameEl || !frameEl.contentDocument) return;
  const doc = frameEl.contentDocument, root = doc.getElementById('ui'); if (!root) return;
  if (m.im) for (const k in m.im) dict[k] = m.im[k];
  if (m.w !== mirrorW || m.h !== mirrorH) { mirrorW = m.w; mirrorH = m.h; layout(); }
  if (doc.documentElement.getAttribute('style') !== m.hs) doc.documentElement.setAttribute('style', m.hs);
  if (root.className !== m.cls) root.className = m.cls;
  const tpl = doc.createElement('div'); tpl.innerHTML = m.html;
  tpl.querySelectorAll('img[data-gi]').forEach((im) => { const u = dict[im.getAttribute('data-gi') || '']; if (u) im.setAttribute('src', u); });
  morphKids(root, tpl);
  gotMirror++;
}
function buildView(): void {
  const ui = uiRoot();
  layer = document.createElement('div'); layer.id = 'gloamwick-net';
  layer.style.cssText = 'position:fixed;inset:0;background:#07060b;pointer-events:none;overflow:hidden';
  video = document.createElement('video'); video.autoplay = true; video.playsInline = true; video.disablePictureInPicture = true;
  frameEl = document.createElement('iframe'); frameEl.setAttribute('aria-hidden', 'true'); frameEl.tabIndex = -1;
  chip = document.createElement('div'); chip.id = 'gloamwick-net-chip';
  chip.style.cssText = CHIP_CSS + ';position:absolute';
  notice = document.createElement('div'); notice.id = 'gloamwick-net-notice';
  notice.style.cssText = 'position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);padding:10px 18px;border-radius:8px;border:1px solid rgba(255,210,122,.6);background:rgba(13,11,20,.86);color:#ffd27a;font:16px ui-monospace,Menlo,Consolas,monospace;text-align:center;display:none';
  try { const sv = parseFloat(localStorage.getItem(VOL_KEY) || ''); if (sv >= 0 && sv <= 1) volume = sv; } catch { /* private mode */ }
  video.volume = volume;
  layer.appendChild(video); layer.appendChild(frameEl); layer.appendChild(chip); layer.appendChild(notice);
  ui.parentNode!.insertBefore(layer, ui);
  let head = '';
  document.head.querySelectorAll('style,link[rel="stylesheet"]').forEach((n) => { head += n.outerHTML; });
  const doc = frameEl.contentDocument!;
  doc.open();
  doc.write('<!doctype html><html><head><meta name="color-scheme" content="dark"><base href="' + document.baseURI.replace(/"/g, '%22') + '">' + head
    + '<style>html,body{background:transparent!important;margin:0;overflow:hidden}#boot{display:none!important}</style></head><body><div id="ui"></div></body></html>');
  doc.close();
  youStyle = doc.createElement('style'); doc.head.appendChild(youStyle);
  layout();
  window.addEventListener('resize', layout);
  window.addEventListener('pointerup', onGuestTap, true);
  offs.push(() => { window.removeEventListener('resize', layout); window.removeEventListener('pointerup', onGuestTap, true); });
}
function onGuestTap(ev: PointerEvent): void {
  if (ev.button !== 0 || !frameEl || !frameEl.contentDocument || G.ui.capturing || net.state !== 'connected' || !aCk) return;
  const doc = frameEl.contentDocument, root = doc.getElementById('ui');
  let el = doc.elementFromPoint((ev.clientX - rect.x) / rect.s, (ev.clientY - rect.y) / rect.s);
  if (!root || !el || el === root || !root.contains(el)) return;
  const path: number[] = [];
  while (el && el !== root) { const p: Element | null = el.parentElement; if (!p) return; path.unshift(Array.prototype.indexOf.call(p.children, el)); el = p; }
  void aCk.send(path, { target: hostId }).catch(() => { /* gone */ });
}
function attach(st: MediaStream): void {
  if (!video) return;
  video.srcObject = st;
  const v = video;
  v.play().catch(() => {                                             // autoplay with sound refused: start muted, unmute on the next press
    v.muted = true; void v.play().catch(() => { /* shown as a still */ });
    const un = () => { v.muted = false; window.removeEventListener('pointerdown', un, true); window.removeEventListener('keydown', un, true); };
    window.addEventListener('pointerdown', un, true); window.addEventListener('keydown', un, true);
  });
  v.addEventListener('loadedmetadata', layout);
  const pc = room && hostId ? room.getPeers()[hostId]?.connection : null;
  if (pc) for (const r of pc.getReceivers()) { const x = r as RTCRtpReceiver & { playoutDelayHint?: number; jitterBufferTarget?: number }; try { x.playoutDelayHint = 0; x.jitterBufferTarget = 0; } catch { /* optional */ } }
}
function markYou(): void {
  if (!youStyle) return;
  const c = net.color || '#ffd27a';
  youStyle.textContent = net.hud < 0 ? '' : `.gw-hc-${net.hud}{filter:drop-shadow(0 0 .1875rem ${c}) drop-shadow(0 0 .0625rem ${c})}`
    + `.gw-hc-${net.hud} .gw-hc-main::before{content:"YOU";display:inline-block;margin:0 .375rem;padding:0 .3125rem;border-radius:.1875rem;background:${c};color:#0d0b14;font-size:.6875rem;font-weight:700;letter-spacing:.06em;line-height:1.35}`;
}
function guestChrome(now: number): void {
  if (video) { const t = video.currentTime; if (t !== vidT) { vidT = t; vidAt = now; } }
  const away = !recon && (now - lastMsg > AWAY_MS + 500 || (vidT > 0 && now - vidAt > AWAY_MS));
  if (away !== net.away || !!recon !== net.reconnecting) { net.away = away; net.reconnecting = !!recon; net.version++; }
  const nt = recon ? 'Lost the host \u2014 looking for them again\u2026' : away ? 'The host is away. Waiting for them to come back\u2026' : '';
  if (notice && notice.textContent !== nt) { notice.textContent = nt; notice.style.display = nt ? '' : 'none'; }
  if (!chip) return;
  const key = net.name + net.slot + net.color + net.ping + G.input.device(0);
  if (key === chipKey) return;
  chipKey = key;
  const dev = G.input.device(0);
  chip.textContent = '';
  const dot = document.createElement('i'); dot.style.cssText = 'display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:' + (net.color || '#ffd27a');
  chip.appendChild(dot);
  const ms = net.ping, q = ms < 0 ? '' : ms < 80 ? '' : ms < 160 ? ' (fair)' : ' (slow)';
  chip.appendChild(document.createTextNode((net.name ? 'You are ' + net.name : 'ONLINE') + ' \u00b7 P' + (net.slot + 1) + (ms >= 0 ? ' \u00b7 ' + ms + ' ms' + q : '') + ' \u00b7 ' + (dev === 'touch' ? 'pause' : dev === 'kbm' ? 'Esc' : 'Start') + ': menu'));
}
function guestTick(): void {
  raf = requestAnimationFrame(guestTick);
  if (net.state !== 'connected' || !aIn) return;
  const now = performance.now();
  if (!recon && now - lastMsg > TIMEOUT_MS) recon = now;               // silence: give the link a while to come back
  if (recon && now - recon > RECONNECT_MS) { void hostGone(); return; }
  guestChrome(now);
  const f = G.input.frame(0);
  for (let i = 0; i < NBTN; i++) if (f.pressed & (1 << i)) cnt[i] = (cnt[i] + 1) & 255;
  G.input.consume(0);
  const held = f.held & ~Btn.Pause;
  pkt[2] = held & 255; pkt[3] = (held >> 8) & 255;
  for (let i = 0; i < NBTN; i++) pkt[4 + i] = cnt[i];
  const q = (v: number) => Math.max(-127, Math.min(127, Math.round(v * 127))) & 255;
  pkt[19] = q(f.moveX); pkt[20] = q(f.moveY);
  const p = G.input.device(0) === 'kbm' ? G.input.pointer() : null;
  if (p) {
    const nx = Math.max(0, Math.min(1, (p.x - rect.x) / rect.w)), ny = Math.max(0, Math.min(1, (p.y - rect.y) / rect.h));
    const ix = Math.round(nx * 65535), iy = Math.round(ny * 65535);
    pkt[21] = 0; pkt[22] = 0; pkt[23] = 1; pkt[24] = ix & 255; pkt[25] = ix >> 8; pkt[26] = iy & 255; pkt[27] = iy >> 8;
  } else { pkt[21] = q(f.aimX); pkt[22] = q(f.aimY); pkt[23] = 0; pkt[24] = pkt[25] = pkt[26] = pkt[27] = 0; }
  let changed = outUi.length > 0;
  for (let i = 2; i < IN_BYTES && !changed; i++) if (pkt[i] !== prev[i]) changed = true;
  if (!changed && now - lastSend < KEEPALIVE_MS) return;
  seq = (seq + 1) & 0xffff; pkt[0] = seq & 255; pkt[1] = seq >> 8;
  prev.set(pkt); lastSend = now;
  const out = new Uint8Array(IN_BYTES + outUi.length); out.set(pkt);
  for (let i = 0; i < outUi.length; i++) out[IN_BYTES + i] = outUi[i];
  outUi.length = 0;
  void aIn.send(out, { target: hostId }).catch(() => { /* gone */ });
}
async function hostGone(): Promise<void> {
  if (leaving) return;
  await leave(true);
  net.role = 'guest'; setState('hostleft', 'The host has left. Their lamp went out on the road.');
}
function enterGuestView(): void {
  for (let i = 0; i < 8 && G.ui.currentScreen(); i++) G.ui.closeScreen();
  G.audio.setVolumes(0, 0, 0);                                        // the host's mix arrives with the picture
  try { G.input.setTouchVisible(true); } catch { /* no touch layer */ }
  origUiActions = G.input.uiActions;
  const orig = origUiActions.bind(G.input);
  G.input.uiActions = () => {
    const a = orig();
    if (G.ui.capturing || net.state !== 'connected') return a;         // a local prompt (Leave?) owns the keys
    let menu = false;
    for (let i = 0; i < a.length; i++) { if (a[i] === 'menu') menu = true; else outUi.push(UI_ACTIONS.indexOf(a[i])); }
    a.length = 0;
    if (menu && onLeavePrompt) onLeavePrompt();
    return a;
  };
  if (!raf) raf = requestAnimationFrame(guestTick);
}

export async function join(raw: string): Promise<void> {
  const code = cleanCode(raw);
  if (code.length !== 5) { net.role = 'guest'; setState('error', 'That code is not five letters long.'); return; }
  net.role = 'guest';
  const { my } = await open(code);
  if (my < 0 || !room) return;
  const r = room;
  hostId = ''; seq = 0; cnt.fill(0); prev.fill(0); mirrorW = mirrorH = 0; gotMirror = 0; leaving = false; recon = 0; vidT = -1; chipKey = '';
  let said = false;
  buildView();
  if (layer) layer.style.display = 'none';
  let pending: MediaStream | null = null;
  offs.push(aHi!.onMessage((m, c) => {
    lastMsg = performance.now();
    if (m.t === 'host' && (!hostId || recon)) { hostId = c.peerId; void aHi!.send({ t: 'hello' }, { target: hostId }).catch(() => { /* gone */ }); }
    else if (m.t === 'welcome' && c.peerId === hostId) {
      net.slot = typeof m.slot === 'number' ? m.slot : 1;
      recon = 0;
      if (m.name) {
        net.name = m.name; net.color = '#' + ((m.color || 0xffd27a) & 0xffffff).toString(16).padStart(6, '0'); net.hud = typeof m.hud === 'number' ? m.hud : -1;
        markYou(); net.version++;
        if (!said) { said = true; G.ui.toast('You are ' + net.name + ' (P' + (net.slot + 1) + ').', { kind: 'good', ms: 5000 }); }
      }
      if (net.state === 'connected') return;                           // a later welcome only corrects who we are
      if (layer) layer.style.display = '';
      setState('connected');
      enterGuestView();
      if (pending) { attach(pending); pending = null; }
    } else if (m.t === 'full' && c.peerId === hostId) { void leave(true).then(() => { net.role = 'guest'; setState('error', 'That game is full (four lamplighters at most).'); }); }
    else if (m.t === 'bye' && c.peerId === hostId) void hostGone();
  }));
  offs.push(aUi!.onMessage((m, c) => { if (c.peerId === hostId) { lastMsg = performance.now(); onMirror(m); } }));
  offs.push(r.onPeerStream((st, c) => { if (hostId && c.peerId !== hostId) return; if (net.state === 'connected') attach(st); else pending = st; }));
  offs.push(r.onPeerLeave((c) => { if (c.peerId !== hostId) return; if (net.state !== 'connected') void hostGone(); else if (!recon) recon = performance.now(); }));
  every(2000, () => { if (hostId && net.state === 'connected') r.ping(hostId).then((ms) => { net.ping = Math.round(ms); }).catch(() => { /* gone */ }); });
  const t0 = performance.now();
  every(1000, () => { if (!hostId && my === epoch && performance.now() - t0 > 45000 && net.state !== 'error') void leave(true).then(() => { net.role = 'guest'; setState('error', 'No game answered to that code.'); }); });
  try { await r.ready; if (my === epoch && net.state === 'connecting') setState('waiting'); } catch { if (my === epoch) setState('error', 'The relay could not be reached.'); }
}

// =====================================================================================================================
/** Tear everything down. `quiet` keeps role/state for the caller to set. */
export async function leave(quiet = false): Promise<void> {
  epoch++; leaving = true;
  const r = room, wasGuest = !!layer, wasHost = net.role === 'host' && !!r;
  if (r && aHi) { try { await Promise.race([aHi.send({ t: 'bye' }), new Promise((res) => setTimeout(res, 250))]); } catch { /* nobody there */ } }
  for (const t of timers) clearInterval(t); timers = [];
  for (const o of offs) { try { o(); } catch { /* already gone */ } } offs = [];
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  if (origUiActions) { G.input.uiActions = origUiActions; origUiActions = null; }
  remoteUi.length = 0; outUi.length = 0;
  if (wasHost) {
    Array.from(guests.keys()).forEach((id) => dropGuest(id, 'left the vigil'));
    if (observer) { observer.disconnect(); observer = null; }
    if (stream) { for (const t of stream.getTracks()) t.stop(); stream = null; }
    if (capRaf) { cancelAnimationFrame(capRaf); capRaf = 0; }
    cap = null; capCtx = null;
    if (hostChip) { hostChip.remove(); hostChip = null; }
    if (audioTap) { try { audioTap.disconnect(); } catch { /* fine */ } audioTap = null; }
    lastHtml = ''; imgSent.clear();
  }
  guests.clear();
  if (wasGuest) {
    if (video) { const so = video.srcObject as MediaStream | null; if (so) for (const t of so.getTracks()) t.stop(); video.pause(); video.srcObject = null; }
    if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    layer = null; video = null; frameEl = null; chip = null; notice = null; youStyle = null; hostId = ''; recon = 0;
    const s = G.settings; G.audio.setVolumes(s.volMaster, s.volMusic, s.volSfx);
  }
  room = null; aHi = aIn = aUi = aCk = null;
  if (r) { try { await Promise.race([r.leave(), new Promise((res) => setTimeout(res, 1500))]); } catch { /* fine */ } }
  leaving = false;
  net.away = false; net.reconnecting = false;
  if (!quiet) { net.role = 'none'; net.code = ''; net.ping = -1; net.name = ''; setState('idle'); }
}

/** WebRTC video numbers for the first peer (host: what is sent; guest: what arrives and how long it waits). */
let stBytes = 0, stAt = 0;
export async function rtcStats(): Promise<Record<string, number | string>> {
  const out: Record<string, number | string> = {};
  if (!room) return out;
  const peers = room.getPeers();
  for (const id in peers) {
    const pc = peers[id].connection; if (!pc) continue;
    const st = await pc.getStats();
    st.forEach((r: Record<string, any>) => {
      if (r.kind !== 'video') return;
      if (r.type === 'outbound-rtp') { out.sendW = r.frameWidth; out.sendH = r.frameHeight; out.sendFps = r.framesPerSecond; out.targetKbps = Math.round((r.targetBitrate || 0) / 1000); out.limit = r.qualityLimitationReason; out.encoder = r.encoderImplementation; out.bytes = r.bytesSent; }
      if (r.type === 'inbound-rtp') {
        out.bytes = r.bytesReceived; out.decoder = r.decoderImplementation;
        out.recvW = r.frameWidth; out.recvH = r.frameHeight; out.recvFps = r.framesPerSecond; out.decoded = r.framesDecoded;
        out.jitterBufferMs = r.jitterBufferEmittedCount ? Math.round(1000 * r.jitterBufferDelay / r.jitterBufferEmittedCount) : -1;
        out.processingMs = r.framesDecoded ? Math.round(1000 * (r.totalProcessingDelay || 0) / r.framesDecoded) : -1;
      }
    });
    break;
  }
  if (typeof out.bytes === 'number') { const now = performance.now(); if (stAt) out.kbps = Math.round((out.bytes - stBytes) * 8 / Math.max(1, now - stAt)); stBytes = out.bytes; stAt = now; }
  out.peers = Object.keys(peers).length;
  return out;
}
