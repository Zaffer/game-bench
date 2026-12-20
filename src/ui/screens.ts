// Built-in screens: title, pause, settings, help, couch co-op explainer.
import { G } from '../core/game';
import type { UIScreen, UiAction, Settings, BtnName, DeviceKind } from '../core/types';
import { el, sfx, deviceOf, btnGlyph, keycap, fmtPlaytime, isFullscreen, toggleFullscreen, textScale, setTextScale } from './dom';
import { Nav, nav, notePointerPick } from './nav';
import { defineScreen, list, button, slider, toggle, select, heading, para, rule, confirm, hintBar, keyFor, type ListItem, type ScreenCtx } from './widgets';

export const SCREEN_TITLE = 'title', SCREEN_PAUSE = 'pause', SCREEN_SETTINGS = 'settings', SCREEN_HELP = 'help', SCREEN_COOP_INFO = 'coop-info';

function prettyArea(a: string): string {
  if (!a) return 'Somewhere in the fog';
  if (/[A-Z ]/.test(a)) return a;
  return a.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
function exitToSite(): void {
  void confirm('Leave Gloamwick and return to the site? Your journal is saved first.', { title: 'Exit to site', yes: 'Leave', no: 'Stay' }).then((ok) => {
    if (!ok) return;
    try { if (G.sim && G.sim.started && G.save) G.save.save(true); } catch { /* still leave */ }
    location.href = '/';
  });
}
function unlockAudio(): void { try { if (G.audio) G.audio.unlock(); } catch { /* ignore */ } }

// ---------------------------------------------------------------------------------------------
// Title
// ---------------------------------------------------------------------------------------------
const FW = 11, FH = 16;
function drawTitleFlame(c: CanvasRenderingContext2D, f: number): void {
  c.clearRect(0, 0, FW, FH);
  const sway = [0, 1, 1, 0, -1, -1, 0, 1][f & 7], lift = [0, 1, 0, -1, 0, 1, 0, 0][f & 7];
  const H = 13 + lift, cx = 5.5;
  for (let j = 0; j < H; j++) {
    const t = j / (H - 1);
    const hw = Math.max(0.5, 4.4 * Math.sin(Math.PI * Math.pow(t, 0.62) * 0.95 + 0.14));
    const sx = Math.round(sway * t * t * 1.6);
    const x0 = Math.max(0, Math.round(cx - hw) + sx), x1 = Math.min(FW, Math.max(x0 + 1, Math.round(cx + hw) + sx));
    const y = FH - 1 - j;
    c.fillStyle = '#a33a14'; c.fillRect(x0, y, x1 - x0, 1);
    if (x1 - x0 > 2) { c.fillStyle = '#de6f1c'; c.fillRect(x0 + 1, y, x1 - x0 - 2, 1); }
    if (x1 - x0 > 4 && t < 0.78) { c.fillStyle = '#f5a93b'; c.fillRect(x0 + 2, y, x1 - x0 - 4, 1); }
    if (x1 - x0 > 6 && t < 0.5) { c.fillStyle = '#ffe08a'; c.fillRect(x0 + 3, y, x1 - x0 - 6, 1); }
  }
  // a stray spark
  if (f & 1) { c.fillStyle = '#f5a93b'; c.fillRect(5 + sway * 2, Math.max(0, FH - H - 2 - (f & 2)), 1, 1); }
}

function titleScreen(): UIScreen {
  let n: Nav | null = null;
  let flame: CanvasRenderingContext2D | null = null;
  let ft = 0, ff = 0;
  let fsRow: HTMLElement | null = null, fsState = false;
  let busy = false;

  const start = (fresh: boolean) => {
    if (busy) return;
    busy = true;
    unlockAudio();
    void G.ui.fade(() => {
      let ok = true;
      try { if (fresh) G.sim.newGame(); else ok = G.sim.continueGame(); } catch (e) { console.error('[gloamwick] could not start', e); ok = false; }
      if (ok) G.ui.closeScreen(SCREEN_TITLE);
      else G.ui.toast(fresh ? 'The lamps would not light. Try again.' : 'That journal will not open. Begin anew.', { kind: 'bad' });
    }, 520).then(() => { busy = false; });
  };

  return {
    id: SCREEN_TITLE,
    pauses: true,
    open(root) {
      busy = false;
      root.classList.add('gw-screen-title');
      const wrap = el('div', 'gw-title');
      const brand = el('div', 'gw-title-brand');
      const logo = el('h1', 'gw-logo');
      logo.setAttribute('aria-label', 'Gloamwick');
      const word = 'GLOAMWICK';
      for (let i = 0; i < word.length; i++) {
        const s = el('span', i < 5 ? 'gw-logo-fog' : 'gw-logo-wick', word[i]);
        s.style.setProperty('--i', String(i));
        if (word[i] === 'I') {
          s.classList.add('gw-logo-i');
          const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH; cv.className = 'gw-logo-flame';
          flame = cv.getContext('2d');
          if (flame) drawTitleFlame(flame, 0);
          const halo = el('i', 'gw-logo-halo');
          s.appendChild(halo); s.appendChild(cv);
        }
        logo.appendChild(s);
      }
      brand.appendChild(logo);
      brand.appendChild(el('div', 'gw-title-rule'));
      brand.appendChild(el('p', 'gw-tagline', 'The Beacon is dark. The fog remembers.'));
      wrap.appendChild(brand);

      const menu = el('div', 'gw-title-menu');
      const nv = n = nav({ memory: SCREEN_TITLE });
      const has = !!(G.save && G.save.hasSave());
      const meta = has ? G.save.meta() : null;
      const items: (ListItem & { act: () => void })[] = [];
      if (has) {
        const sub = meta
          ? prettyArea(meta.area) + '  \u00b7  ' + (meta.kindled === 1 ? '1 kindling' : meta.kindled + ' kindlings') + '  \u00b7  ' + fmtPlaytime(meta.playtime) + (meta.storyDone ? '  \u00b7  Beacon lit' : '')
          : undefined;
        items.push({ label: 'Continue', sub, kind: 'primary', act: () => start(false) });
      }
      items.push({
        label: 'New Game', act: () => {
          if (!has) { start(true); return; }
          void confirm('Begin again from the first lamp? Your current journal will be overwritten.', { title: 'New game', yes: 'Begin anew', no: 'Keep it', danger: true }).then((ok) => { if (ok) start(true); });
        },
      });
      items.push({ label: 'Play Together', act: () => G.ui.openScreen(G.ui.hasScreen('coop') ? 'coop' : SCREEN_COOP_INFO) });
      items.push({ label: 'Settings', act: () => G.ui.openScreen(SCREEN_SETTINGS) });
      items.push({ label: 'How to Play', act: () => G.ui.openScreen(SCREEN_HELP) });
      fsState = isFullscreen();
      items.push({ label: 'Fullscreen', right: fsState ? 'On' : 'Off', act: () => { unlockAudio(); toggleFullscreen(); } });
      items.push({ label: 'Exit to site', act: exitToSite });
      const lw = list(nv, menu, items, (it) => it.act(), { cls: 'gw-tmenu' });
      fsRow = lw.rows[items.length - 2].querySelector('.gw-item-right');
      wrap.appendChild(menu);

      const foot = el('div', 'gw-title-foot');
      hintBar(foot, [['up', ''], ['down', 'Browse'], ['confirm', 'Choose']]);
      foot.appendChild(el('span', 'gw-title-tap', 'Tap an entry to choose'));
      foot.appendChild(el('span', 'gw-title-note', 'Chapter One \u00b7 one to four lamplighters'));
      root.appendChild(wrap);
      root.appendChild(foot);
      // if we were opened fresh at boot, prefer Continue; otherwise the remembered row
      nv.ready(has && !G.sim?.started ? 0 : undefined);
      try { if (G.audio) G.audio.music('title'); } catch { /* ignore */ }
      return () => { n = null; flame = null; fsRow = null; };
    },
    onAction(a: UiAction) {
      if (busy) return true;
      if (a === 'cancel' || a === 'menu' || a === 'journal') return true;   // the title cannot be dismissed
      if (n) n.handle(a);
      return true;
    },
    update(dt) {
      ft += dt;
      if (ft >= 0.1) { ft = 0; ff = (ff + 1) & 7; if (flame) drawTitleFlame(flame, ff); }
      const fs = isFullscreen();
      if (fs !== fsState && fsRow) { fsState = fs; fsRow.textContent = fs ? 'On' : 'Off'; }
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Pause
// ---------------------------------------------------------------------------------------------
function pauseScreen(): UIScreen {
  return defineScreen({
    id: SCREEN_PAUSE, title: 'Paused', size: 'narrow', cls: 'gw-pause',
    hints: [['confirm', 'Choose'], ['cancel', 'Resume']],
    build({ body, nav: nv, close }) {
      const items: (ListItem & { act: () => void })[] = [{ label: 'Resume', kind: 'primary', act: close }];
      if (G.ui.hasScreen('journal')) items.push({ label: 'Journal', act: () => G.ui.openScreen('journal') });
      if (G.ui.hasScreen('coop')) items.push({ label: 'Play Together', act: () => G.ui.openScreen('coop') });
      items.push({ label: 'Settings', act: () => G.ui.openScreen(SCREEN_SETTINGS) });
      items.push({ label: 'How to Play', act: () => G.ui.openScreen(SCREEN_HELP) });
      items.push({
        label: 'Save and Quit to Title', act: () => {
          void G.ui.fade(() => {
            try { G.save.save(true); } catch (e) { console.error('[gloamwick] save failed', e); }
            try { G.sim.started = false; } catch { /* ignore */ }
            G.ui.showTitle();
          }, 420);
        },
      });
      items.push({ label: 'Exit to site', act: exitToSite });
      list(nv, body, items, (it) => it.act(), { cls: 'gw-menu' });
      if (G.ui.networked) para(body, 'Friends are still out there: the world does not wait while you rummage.', 'gw-note');
    },
    onAction(a) {
      if (a === 'menu') { G.ui.closeScreen(SCREEN_PAUSE); return true; }
      return false;
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------
function settingsScreen(): UIScreen {
  let dirty = 0;
  const flush = () => { if (dirty > 0) { dirty = 0; try { G.save.saveSettings(); } catch { /* storage may be unavailable */ } } };
  const applyVol = () => { try { G.audio.setVolumes(G.settings.volMaster, G.settings.volMusic, G.settings.volSfx); } catch { /* ignore */ } };
  return defineScreen({
    id: SCREEN_SETTINGS, title: 'Settings', size: 'normal', cls: 'gw-settings',
    hints: [['left', 'Adjust'], ['confirm', 'Toggle'], ['cancel', 'Back']],
    build({ body, nav: nv }) {
      const s: Settings = G.settings;
      const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
        s[k] = v;
        if (G.save && G.save.settings && G.save.settings !== s) G.save.settings[k] = v;
        dirty = 0.35;
      };
      const pct = (v: number) => Math.round(v * 100) + '%';

      heading(body, 'Sound');
      slider(nv, body, 'Master volume', { min: 0, max: 1, step: 0.05, value: s.volMaster, format: pct }, (v) => { set('volMaster', v); applyVol(); });
      slider(nv, body, 'Music', { min: 0, max: 1, step: 0.05, value: s.volMusic, format: pct }, (v) => { set('volMusic', v); applyVol(); });
      slider(nv, body, 'Effects', { min: 0, max: 1, step: 0.05, value: s.volSfx, format: pct }, (v) => { set('volSfx', v); applyVol(); });

      heading(body, 'Play');
      select<Settings['difficulty']>(nv, body, 'Difficulty', [
        { value: 'gentle', label: 'Gentle', desc: 'Softer blows and kinder timing. For the story and the company.' },
        { value: 'steady', label: 'Steady', desc: 'The intended trial. Mistakes cost; patience pays.' },
        { value: 'grim', label: 'Grim', desc: 'The fog shows no mercy. Bring friends, or stubbornness.' },
      ], s.difficulty, (v) => set('difficulty', v));
      toggle(nv, body, 'Aim assist', s.aimAssist, (v) => set('aimAssist', v), { desc: 'Attacks lean towards the nearest foe in front of you.' });
      toggle(nv, body, 'Damage numbers', s.damageNumbers, (v) => set('damageNumbers', v), { desc: 'Show the arithmetic of every blow. Off keeps the world unlabelled.' });
      toggle(nv, body, 'Hints', s.hints, (v) => set('hints', v), { desc: 'Pip offers the occasional pointer while you find your feet.' });
      slider(nv, body, 'Screen shake', { min: 0, max: 1.5, step: 0.1, value: s.shake, format: pct, desc: 'How hard the world rattles when blows land.' }, (v) => set('shake', v));

      heading(body, 'Controls and display');
      toggle(nv, body, 'Rumble', s.rumble, (v) => { set('rumble', v); if (v) { try { G.input.rumble(0, 0.6, 0.4, 160); } catch { /* ignore */ } } }, { desc: 'Controller vibration on hits, parries and heavy footfalls.' });
      slider(nv, body, 'Touch control size', { min: 0.7, max: 1.5, step: 0.1, value: s.touchScale, format: pct, desc: 'Size of the on-screen stick and buttons on phones and tablets.' }, (v) => set('touchScale', v));
      toggle(nv, body, 'Low-latency mode', s.lowLatency, (v) => set('lowLatency', v), { desc: 'Skips a compositor step for snappier input where the browser allows. Applies on next launch; switch off if you see tearing.' });
      toggle(nv, body, 'Show FPS', s.showFps, (v) => set('showFps', v), { desc: 'A small frame counter by the sun dial.' });
      slider(nv, body, 'Text size', { min: 0.875, max: 1.5, step: 0.125, value: textScale(), format: pct, desc: 'Scales every panel, label and hint. Larger suits a television across the room.' }, (v) => setTextScale(v));
      const fs = toggle(nv, body, 'Fullscreen', isFullscreen(), () => toggleFullscreen(), { desc: 'Fill the whole display. Also in your browser menu: Install app.' });
      const onFs = () => fs.set(isFullscreen(), true);
      document.addEventListener('fullscreenchange', onFs);
      heading(body, 'Reference');
      button(nv, body, 'Controls for this device', () => G.ui.openScreen(SCREEN_HELP));
      return () => { document.removeEventListener('fullscreenchange', onFs); dirty = dirty > 0 ? 1 : 0; flush(); };
    },
    update(dt) { if (dirty > 0) { dirty -= dt; if (dirty <= 0) { dirty = 1; flush(); } } },
  });
}

// ---------------------------------------------------------------------------------------------
// Help
// ---------------------------------------------------------------------------------------------
const TIPS: string[] = [
  'Stamina never locks you out. Overdraw it and you are winded: slow to recover, easy to hit.',
  'Roll through a blow at the last instant for a perfect dodge. Your next strike is a certain crit.',
  'Tap guard just before impact to parry. A staggered foe takes half again as much.',
  'Hold the heavy attack to charge it. It breaks guards and tempers alike.',
  'Landed hits, parries and perfect dodges feed your flame. Spend the pips on lantern arts.',
  'Kindled waylamps are safe ground: rest, refill your flask, bank your wax.',
  'The Gloam rises at night and pools in low ground. Shutter your lantern to pass unseen; open it to burn the fog back.',
  'Nobody marks your map. Listen to directions: your journal keeps their exact words.',
];
const DEVICE_NAMES: Record<DeviceKind, string> = { kbm: 'Keyboard and mouse', xbox: 'Xbox controller', ps: 'PlayStation controller', switch: 'Switch controller', touch: 'Touch screen', virtual: 'Keyboard and mouse' };

function controlRows(dev: DeviceKind): [string, (BtnName | string)[]][] {
  const pad = dev === 'xbox' || dev === 'ps' || dev === 'switch';
  const move = dev === 'touch' ? ['Left thumb'] : pad ? ['L stick'] : ['W', 'A', 'S', 'D'];
  const aim = dev === 'touch' ? ['Drag'] : pad ? ['R stick'] : ['Mouse'];
  return [
    ['Move', move.map(s => '=' + s)],
    ['Aim', aim.map(s => '=' + s)],
    ['Attack', ['Attack']],
    ['Heavy attack (hold to charge)', ['Heavy']],
    ['Dodge roll', ['Dodge']],
    ['Guard \u00b7 tap to parry', ['Block']],
    ['Lantern arts', ['Art1', 'Art2', 'Art3']],
    ['Interact \u00b7 hold to rekindle a friend', ['Interact']],
    ['Drink from flask', ['Flask']],
    ['Quick item \u00b7 next item', ['Item', 'ItemNext']],
    ['Shutter lantern', ['Lantern']],
    ['Call Pip', ['PetCmd']],
    ['Journal', ['Journal']],
    ['Pause', ['Pause']],
  ];
}

function helpScreen(): UIScreen {
  let dev: DeviceKind | '' = '';
  let table: HTMLElement | null = null, devLabel: HTMLElement | null = null;
  const fill = () => {
    if (!table) return;
    const d = deviceOf(0);
    dev = d;
    if (devLabel) devLabel.textContent = DEVICE_NAMES[d] || 'Controls';
    table.textContent = '';
    for (const [label, keys] of controlRows(d)) {
      const row = el('div', 'gw-ctl-row');
      row.appendChild(el('span', 'gw-ctl-label', label));
      const ks = el('span', 'gw-ctl-keys');
      let any = false;
      for (const k of keys) {
        const g = k.charAt(0) === '=' ? k.slice(1) : btnGlyph(k as BtnName, 0);
        if (!g) continue;
        ks.appendChild(keycap(g)); any = true;
      }
      if (!any) ks.appendChild(el('span', 'gw-ctl-none', d === 'touch' ? 'on screen' : '\u2014'));
      row.appendChild(ks);
      table.appendChild(row);
    }
  };
  return defineScreen({
    id: SCREEN_HELP, title: 'How to Play', size: 'wide', cls: 'gw-help',
    hints: [['cancel', 'Back']],
    build({ body, nav: nv, close }: ScreenCtx) {
      const cols = el('div', 'gw-help-cols');
      const left = el('div', 'gw-help-col');
      devLabel = heading(left, 'Controls');
      table = el('div', 'gw-ctl-table');
      left.appendChild(table);
      const right = el('div', 'gw-help-col');
      heading(right, 'Eight things worth knowing');
      const ol = el('ol', 'gw-tips');
      for (const t of TIPS) ol.appendChild(el('li', '', t));
      right.appendChild(ol);
      cols.appendChild(left); cols.appendChild(right);
      body.appendChild(cols);
      fill();
      const row = el('div', 'gw-btnrow');
      const b = el('div', 'gw-btn gw-btn-primary', 'Understood');
      row.appendChild(b); body.appendChild(row);
      nv.add(b, { onPick: close, sound: 'ui_back' });
      return () => { table = null; devLabel = null; dev = ''; };
    },
    onAction(a, ctx) {
      // let the stick scroll the page on small screens
      if (a === 'up' || a === 'down') { ctx.body.scrollBy({ top: (a === 'down' ? 1 : -1) * ctx.body.clientHeight * 0.4 }); return true; }
      return false;
    },
    update() { if (table && deviceOf(0) !== dev) fill(); },
  });
}

// ---------------------------------------------------------------------------------------------
// Couch co-op explainer (used until a real 'coop' screen is registered)
// ---------------------------------------------------------------------------------------------
function coopInfoScreen(): UIScreen {
  return defineScreen({
    id: SCREEN_COOP_INFO, title: 'Play Together', size: 'narrow', cls: 'gw-coop',
    hints: [['cancel', 'Back']],
    build({ body, nav: nv, close }) {
      const hero = el('div', 'gw-coop-hero');
      for (let i = 0; i < 4; i++) { const l = el('i', 'gw-coop-lamp gw-coop-lamp-' + i); hero.appendChild(l); }
      body.appendChild(hero);
      para(body, 'Couch co-op for two to four. Once the game is under way, press any button on another controller, or a key on a second keyboard layout, to join in.', 'gw-lead');
      para(body, 'Everyone shares this one screen (friends far away can share it too: Play Together, Host online game). Each lamplighter carries their own lantern and belt; the party shares the road.');
      para(body, 'Foes grow hardier with company, never crueller. A fallen friend can be rekindled: stand close and hold interact.');
      rule(body);
      const row = el('div', 'gw-btnrow');
      const b = el('div', 'gw-btn gw-btn-primary', 'Right then');
      row.appendChild(b); body.appendChild(row);
      nv.add(b, { onPick: close, sound: 'ui_back' });
    },
  });
}

export function coreScreens(): UIScreen[] {
  return [titleScreen(), pauseScreen(), settingsScreen(), helpScreen(), coopInfoScreen()];
}

// keep tree-shakers honest about helpers used only by other screen authors
export const _kit = { keyFor, notePointerPick, sfx };
