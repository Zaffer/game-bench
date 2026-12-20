// Online co-op ("play online with friends"): API on G.net + the Play Together screens. See session.ts for the transport.
// Solo play pays nothing: no connection, stream or trystero code runs until Host or Join is chosen.
import { G } from '../core/game';
import type { UiAction } from '../core/types';
import { el, para, rule, list, buttonRow, defineScreen, confirm, type ListItem, type ScreenCtx } from '../ui/widgets';
import { toggleFullscreen, isFullscreen } from '../ui/dom';
import { net, host, join, leave, guestList, guestInfo, mirrorText, rtcStats, setLeavePrompt, guestVolume, cleanCode, CODE_ALPHABET, type NetRole, type NetState, type NetGuestInfo } from './session';

export interface NetApi {
  readonly role: NetRole; readonly state: NetState; readonly code: string; readonly error: string;
  /** guest: round trip to the host in ms (-1 unknown) */
  readonly ping: number;
  /** guest: the name / party slot the host gave us ('' / -1 until welcomed) */
  readonly name: string; readonly slot: number;
  /** guest: no picture or word from the host for 2 s / looking for the host again after a drop */
  readonly away: boolean; readonly reconnecting: boolean;
  /** bumps whenever something a screen shows has changed */
  readonly version: number;
  /** host: connected friends */
  guests(): NetGuestInfo[];
  host(): Promise<void>;
  join(code: string): Promise<void>;
  leave(): Promise<void>;
  /** relative share link for the current code ('' when not hosting) */
  link(): string;
  /** guest diagnostics (tests) */
  info(): ReturnType<typeof guestInfo>;
  mirrorHtml(): string;
  /** WebRTC video stats (resolution, fps, buffer delay) */
  stats(): Promise<Record<string, number | string>>;
}
declare module '../core/types' {
  interface Game { net: NetApi }
  interface GameEvents { netState: { role: NetRole; state: NetState; code: string } }
}

const CSS = `
.gw-net-code{display:flex;justify-content:center;gap:.5rem;margin:.75rem 0 .5rem}
.gw-net-code b{display:grid;place-items:center;width:3.25rem;height:4rem;font-size:2.5rem;line-height:1;color:var(--flame-3,#ffd27a);background:rgba(0,0,0,.35);border:.125rem solid var(--flame-3,#ffd27a);border-radius:.375rem;font-weight:700}
.gw-net-code b.gw-net-empty{border-color:rgba(242,234,210,.3);color:rgba(242,234,210,.35)}
.gw-net-code b.gw-net-cur{box-shadow:0 0 .75rem rgba(255,210,122,.55)}
.gw-net-link{text-align:center;opacity:.8;font-size:.9375rem;margin:.25rem 0 .5rem;user-select:text;-webkit-user-select:text;word-break:break-all}
.gw-net-status{text-align:center;font-size:1.125rem;margin:.75rem 0}
.gw-net-status i{display:inline-block;width:.75rem;height:.75rem;border-radius:50%;background:var(--flame-3,#ffd27a);margin-right:.5rem;animation:gw-net-pulse 1s ease-in-out infinite}
@keyframes gw-net-pulse{50%{opacity:.25;transform:scale(.7)}}
.gw-net-friends{margin:.5rem auto;max-width:22rem}
.gw-net-friends div{display:flex;justify-content:space-between;padding:.25rem .5rem;border-bottom:.0625rem solid rgba(242,234,210,.15)}
.gw-net-keys{display:grid;grid-template-columns:repeat(8,1fr);gap:.375rem;margin:.75rem auto;max-width:30rem}
.gw-net-keys .gw-btn{min-width:0;padding:.5rem 0;text-align:center;font-size:1.25rem}
`;

function link(): string { return net.role === 'host' && net.code ? '?join=' + net.code : ''; }
function absLink(): string { try { return new URL(link(), location.href).href; } catch { return link(); } }
function codeRow(code: string, cursor = false): HTMLElement {
  const row = el('div', 'gw-net-code');
  for (let i = 0; i < 5; i++) row.appendChild(el('b', (i < code.length ? '' : 'gw-net-empty') + (cursor && i === code.length ? ' gw-net-cur' : ''), code[i] || '\u00b7'));
  return row;
}
function status(parent: HTMLElement, text: string, busy: boolean): void {
  const s = el('div', 'gw-net-status'); if (busy) s.appendChild(el('i')); s.appendChild(document.createTextNode(text)); parent.appendChild(s);
}
function backToTitle(): void { if (!(G.sim && G.sim.started)) { if (G.ui.currentScreen() === null) G.ui.showTitle(); } }

function renderCoop(c: ScreenCtx): void {
  const { body, nav: nv, close } = c;
  body.textContent = ''; nv.clear();
  type Item = ListItem & { act: () => void };
  if (net.role === 'none') {
    const inGame = !!(G.sim && G.sim.started);
    para(body, 'Light the road together: on one couch, or with friends far away who see and play in your world.', 'gw-lead');
    const items: Item[] = [
      { label: 'Host online game', sub: 'Get a five-letter code to share. Up to three friends join your game.', kind: 'primary', act: () => { void host(); } },
      { label: 'Join online game', sub: inGame ? 'Return to the title screen to join a friend.' : 'Enter a friend\u2019s code.', disabled: inGame, act: () => G.ui.openScreen('coop-join') },
      { label: 'Couch co-op', sub: 'Two to four on this screen: press a button on another controller.', act: () => G.ui.openScreen('coop-info') },
    ];
    list(nv, body, items, (it) => it.act());
  } else if (net.role === 'host') {
    if (net.state === 'error') {
      status(body, net.error || 'The relay could not be reached.', false);
      buttonRow(nv, body, [{ label: 'Retry', kind: 'primary', onPick: () => { void host(); } }, { label: 'Stop', onPick: () => { void leave(); } }]);
    } else if (net.state !== 'connected') {
      status(body, 'Lighting the signal lamp\u2026', true);
      buttonRow(nv, body, [{ label: 'Cancel', onPick: () => { void leave(); } }]);
    } else {
      para(body, 'Your game is open. Friends choose Play Together \u2192 Join online game and enter:', 'gw-lead');
      body.appendChild(codeRow(net.code));
      body.appendChild(el('div', 'gw-net-link', 'or open  ' + absLink()));
      const gs = guestList(), fr = el('div', 'gw-net-friends');
      if (!gs.length) status(body, 'Waiting for friends\u2026', true);
      for (const g of gs) { const r = el('div'); r.appendChild(el('span', '', 'P' + (g.slot + 1) + '  ' + g.name)); r.appendChild(el('span', '', g.ping >= 0 ? g.ping + ' ms' : 'connected')); fr.appendChild(r); }
      if (gs.length) body.appendChild(fr);
      if (!(G.sim && G.sim.started)) para(body, 'Now go back and Continue or start a New Game: friends appear beside you on the road.');
      rule(body);
      buttonRow(nv, body, [
        { label: 'Done', kind: 'primary', onPick: close, sound: 'ui_back' },
        { label: 'Copy link', onPick: () => { try { void navigator.clipboard.writeText(absLink()).then(() => G.ui.toast('Link copied.', { kind: 'good' }), () => G.ui.toast('Could not copy: share the code instead.')); } catch { G.ui.toast('Could not copy: share the code instead.'); } } },
        { label: 'Stop hosting', kind: 'danger', onPick: () => { void leave(); } },
      ]);
    }
  } else {
    const busy = net.state === 'connecting' || net.state === 'waiting';
    if (net.code && busy) body.appendChild(codeRow(net.code));
    status(body, net.state === 'connecting' ? 'Connecting\u2026' : net.state === 'waiting' ? 'Waiting for the host\u2026' : net.state === 'connected' ? 'Connected.' : (net.error || 'Disconnected.'), busy);
    const code = net.code;
    if (busy) buttonRow(nv, body, [{ label: 'Cancel', onPick: () => { void leave(); } }]);
    else buttonRow(nv, body, [
      ...(net.state === 'error' && code.length === 5 ? [{ label: 'Retry', kind: 'primary' as const, onPick: () => { void join(code); } }] : []),
      { label: net.state === 'hostleft' ? 'Back to title' : 'Back', onPick: () => { void leave().then(() => { if (net.state === 'idle') { G.ui.closeScreen('coop'); backToTitle(); } }); } },
    ]);
  }
  c.panel.bindNav(nv);
  nv.ready();
}

export function initNet(): void {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('gloamwick-net-css')) { const st = document.createElement('style'); st.id = 'gloamwick-net-css'; st.textContent = CSS; document.head.appendChild(st); }
  G.net = {
    get role() { return net.role; }, get state() { return net.state; }, get code() { return net.code; }, get error() { return net.error; },
    get ping() { return net.ping; }, get version() { return net.version; }, get name() { return net.name; }, get slot() { return net.slot; },
    get away() { return net.away; }, get reconnecting() { return net.reconnecting; },
    guests: guestList, host, join, leave: () => leave(), link, info: guestInfo, mirrorHtml: mirrorText, stats: rtcStats,
  };

  let seen = -1, typed = '', typedAt = -1e9;
  G.ui.registerScreen(defineScreen({
    id: 'coop', title: 'Play Together', size: 'normal', cls: 'gw-coop',
    onAction() { return performance.now() - typedAt < 120; },          // the Enter that submitted a typed code is not also a pick here
    build(c) { seen = net.version; renderCoop(c); },
    update(_dt, c) { if (seen !== net.version) { seen = net.version; renderCoop(c); } },
  }));

  G.ui.registerScreen(defineScreen({
    id: 'coop-join', title: 'Join online game', size: 'normal', cls: 'gw-coop', nav: { cols: 8, memory: '' },
    hints: [['confirm', 'Pick'], ['cancel', 'Back']],
    build({ body, nav: nv, close }) {
      typed = '';
      para(body, 'Enter the five-letter code your friend sees on their screen. You can type it, too.', 'gw-lead');
      const slot = el('div'); body.appendChild(slot);
      const keys = el('div', 'gw-net-keys'); body.appendChild(keys);
      const go = () => { if (typed.length !== 5) return; const code = typed; close(); void join(code); };
      const show = () => { slot.textContent = ''; slot.appendChild(codeRow(typed, true)); goBtn.classList.toggle('gw-btn-primary', typed.length === 5); };
      const put = (ch: string) => { if (ch === '<') typed = typed.slice(0, -1); else if (typed.length < 5) typed += ch; show(); };
      for (const ch of CODE_ALPHABET) { const b = el('div', 'gw-btn', ch); keys.appendChild(b); nv.add(b, { onPick: () => put(ch) }); }
      const bk = el('div', 'gw-btn', '\u232b'); keys.appendChild(bk); nv.add(bk, { onPick: () => put('<'), sound: 'ui_back' });
      const row = el('div', 'gw-btnrow'), goBtn = el('div', 'gw-btn', 'Join'); row.appendChild(goBtn); body.appendChild(row);
      nv.add(goBtn, { onPick: go });
      show();
      const onKey = (ev: KeyboardEvent) => {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (ev.key === 'Backspace') { typedAt = performance.now(); put('<'); return; }
        if (ev.key === 'Enter' && typed.length === 5) { typedAt = performance.now(); go(); return; }
        const k = ev.key.length === 1 ? ev.key.toUpperCase() : '';
        if (k && /[A-Z0-9]/.test(k)) { typedAt = performance.now(); if (CODE_ALPHABET.indexOf(k) >= 0) put(k); }
      };
      const onPaste = (ev: ClipboardEvent) => { const t = ev.clipboardData ? ev.clipboardData.getData('text') : ''; const m = /join=([A-Za-z0-9]+)/.exec(t); const cc = cleanCode(m ? m[1] : t); if (cc) { typed = cc; show(); } };
      window.addEventListener('keydown', onKey, true); window.addEventListener('paste', onPaste);
      return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('paste', onPaste); };
    },
    // a typed letter is a letter, not also "confirm" (E), a direction (WASD) or a tab (Z/X)
    onAction(a: UiAction) { return a !== 'cancel' && performance.now() - typedAt < 120; },
  }));

  // guest: Esc / Start / the touch pause button opens a small menu of its own (the host's game never pauses for it)
  G.ui.registerScreen(defineScreen({
    id: 'net-guest', title: 'Online game', size: 'normal', cls: 'gw-coop',
    build(c) {
      const draw = (): void => {
        c.body.textContent = ''; c.nav.clear();
        para(c.body, (net.name ? 'You are ' + net.name + ' (P' + (net.slot + 1) + ') in a friend\u2019s game' : 'You are in a friend\u2019s game') + (net.ping >= 0 ? ' \u00b7 ' + net.ping + ' ms' : '') + '. The game goes on while this is open.', 'gw-lead');
        const vol = Math.round(guestVolume() * 4) * 25;
        type Item = ListItem & { act: () => void };
        const items: Item[] = [
          { label: 'Back to the game', kind: 'primary', act: () => c.close() },
          { label: 'Volume', right: vol ? vol + '%' : 'Muted', sub: 'Pick to change.', act: () => { guestVolume(vol <= 0 ? 1 : (vol - 25) / 100); draw(); } },
          { label: 'Fullscreen', right: isFullscreen() ? 'On' : 'Off', act: () => { toggleFullscreen(); window.setTimeout(draw, 300); } },
          { label: 'Leave session', kind: 'danger', sub: 'Return to your own title screen.', act: () => { c.close(); void leave().then(() => G.ui.showTitle()); } },
        ];
        list(c.nav, c.body, items, (it) => it.act());
        c.panel.bindNav(c.nav); c.nav.ready();
      };
      draw();
    },
  }));
  setLeavePrompt(() => { if (net.role === 'guest' && G.ui.currentScreen() !== 'net-guest') G.ui.openScreen('net-guest'); });
  G.events.on('netState', (s) => {
    if (s.role !== 'guest' || (s.state !== 'hostleft' && s.state !== 'error')) return;
    if (G.ui.currentScreen() === null) G.ui.showTitle();
    if (G.ui.currentScreen() !== 'coop') G.ui.openScreen('coop');
  });

  // shared link: ?join=CODE
  let want = '';
  try { want = cleanCode(new URLSearchParams(location.search).get('join') || ''); } catch { /* no location */ }
  if (want.length === 5) {
    let tries = 0;
    const iv = window.setInterval(() => {
      if (++tries > 100) { clearInterval(iv); return; }
      if (G.ui.currentScreen() !== 'title') return;
      clearInterval(iv);
      G.ui.openScreen('coop'); void join(want);
    }, 100);
  }
}
