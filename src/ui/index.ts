// GLOAMWICK UI service: screen stack, input routing, HUD, prompts, dialogue, toasts, banners, fades.
// Screen authors: see src/ui/widgets.ts (API summary at the top of that file).
import { G } from '../core/game';
import { Btn, type UIService, type UIScreen, type DialogLine, type BtnName, type UiAction, type DeviceKind, type Entity } from '../core/types';
import { el, icon, sfx, applyViewport, deviceOf } from './dom';
import { pointerPickedRecently, notePointerPick } from './nav';
import { Hud } from './hud';
import { TopCentre, BossBar, Prompts, Toasts, Banner, Fader } from './overlays';
import { DialogBox } from './dialog';
import { Hints, Speech, speechSafe } from './hints';
import { setMaxToasts } from './overlays';
import { coreScreens, SCREEN_TITLE, SCREEN_PAUSE } from './screens';
import { confirm, confirmScreen, refreshKeyHints, hideTooltip, type ConfirmOpts } from './widgets';

declare module '../core/types' {
  interface UIService {
    /** Set true by net code while a networked session is live: screens and dialogue then never pause the sim. */
    networked: boolean;
    /** true if a screen with this id has been registered */
    hasScreen(id: string): boolean;
    /** Modal yes/no (navigable with every device). Resolves false on cancel. */
    confirm(text: string, opts?: { title?: string; yes?: string; no?: string; danger?: boolean }): Promise<boolean>;
    /** World-anchored speech bubble (NPC barks). Pass `opts.ent` to follow an entity. */
    speech(text: string, x: number, y: number, z: number, who?: string, opts?: { life?: number; ent?: Entity | null }): void;
    /** What the non-modal overlays currently show (for agents and tests). */
    overlayState(): { hint: string; hintText: string; toasts: string[]; speech: string[] };
  }
}

interface Open { s: UIScreen; el: HTMLElement; cleanup: void | (() => void) }

class UI implements UIService {
  networked = false;
  private root!: HTMLElement;
  private wrap!: HTMLElement;
  private screensLayer!: HTMLElement;
  private readonly registry = new Map<string, UIScreen>();
  private readonly stack: Open[] = [];
  private hud!: Hud; private top!: TopCentre; private boss!: BossBar; private prompts!: Prompts;
  private toasts!: Toasts; private bannerW!: Banner; private fader!: Fader; private dialogW!: DialogBox;
  private hintsW!: Hints; private speechW!: Speech; private zoneT = 0; private zoneKey = '';
  private ready = false;
  private device: DeviceKind | '' = '';
  private pauseGuard = 0;
  private resizeDirty = true;
  private captureWas: boolean | null = null;
  private hadPlayers = false;

  // ---------- lifecycle ----------
  init(root: HTMLElement): void {
    if (this.ready) return;
    this.root = root;
    const wrap = this.wrap = el('div', 'gw-ui');
    this.hud = new Hud(); this.top = new TopCentre(); this.boss = new BossBar(); this.prompts = new Prompts();
    this.toasts = new Toasts(); this.bannerW = new Banner(); this.fader = new Fader(); this.dialogW = new DialogBox();
    this.hintsW = new Hints(); this.speechW = new Speech();
    this.hud.layer.appendChild(this.top.root);
    this.hud.layer.appendChild(this.hintsW.root);
    this.hud.layer.appendChild(this.boss.root);
    this.screensLayer = el('div', 'gw-layer gw-l-screens');
    const bannerLayer = el('div', 'gw-layer gw-l-banner'); bannerLayer.appendChild(this.bannerW.root);
    const toastLayer = el('div', 'gw-layer gw-l-toasts'); toastLayer.appendChild(this.toasts.layer);
    const rotate = el('div', 'gw-rotate');
    rotate.appendChild(el('i', 'gw-rotate-icon'));
    rotate.appendChild(el('span', '', 'Turn your device sideways: Gloamwick is a wide country.'));
    wrap.appendChild(this.speechW.layer);
    wrap.appendChild(this.prompts.layer);
    wrap.appendChild(this.hud.layer);
    wrap.appendChild(bannerLayer);
    wrap.appendChild(this.dialogW.layer);
    wrap.appendChild(this.screensLayer);
    wrap.appendChild(toastLayer);
    wrap.appendChild(el('div', 'gw-layer gw-l-tip'));
    wrap.appendChild(rotate);
    wrap.appendChild(this.fader.root);
    root.appendChild(wrap);

    for (const s of coreScreens()) this.registerScreen(s);
    this.registerScreen(confirmScreen());

    window.addEventListener('resize', () => { this.resizeDirty = true; });
    window.addEventListener('orientationchange', () => { this.resizeDirty = true; });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { this.resizeDirty = true; });
    applyViewport(root);

    // touch / mouse pause button (the stick and buttons belong to the input module; this is the one HUD control)
    this.top.menuBtn.addEventListener('click', (ev) => {
      ev.stopPropagation(); notePointerPick();
      if (!this.capturing && G.sim && G.sim.started) this.openScreen(SCREEN_PAUSE);
    });
    // first gesture wakes the audio context
    const unlock = () => { try { if (G.audio) G.audio.unlock(); } catch { /* ignore */ } };
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.addEventListener('keydown', unlock, { once: true, capture: true });

    const boot = document.getElementById('boot');
    if (boot) { boot.classList.add('gw-boot-out'); window.setTimeout(() => boot.remove(), 450); }
    this.ready = true;
  }

  // ---------- state ----------
  get blocking(): boolean {
    if (this.networked) return false;
    if (this.dialogW && this.dialogW.active) return true;
    for (let i = 0; i < this.stack.length; i++) if (this.stack[i].s.pauses !== false) return true;
    return false;
  }
  get capturing(): boolean { return this.stack.length > 0 || (!!this.dialogW && this.dialogW.active); }

  // ---------- screens ----------
  registerScreen(s: UIScreen): void { this.registry.set(s.id, s); }
  hasScreen(id: string): boolean { return this.registry.has(id); }
  currentScreen(): string | null { return this.stack.length ? this.stack[this.stack.length - 1].s.id : null; }

  openScreen(id: string, arg?: unknown): void {
    const s = this.registry.get(id);
    if (!s || !this.ready) { if (!s) console.warn('[gloamwick] unknown screen', id); return; }
    const at = this.indexOf(id);
    if (at >= 0) this.closeAt(at);
    const host = el('div', 'gw-screen gw-screen-' + id.replace(/[^a-z0-9_-]/gi, ''));
    this.screensLayer.appendChild(host);
    const entry: Open = { s, el: host, cleanup: undefined };
    this.stack.push(entry);
    try { entry.cleanup = s.open(host, arg); }
    catch (e) {
      console.error('[gloamwick] screen failed to open', id, e);
      this.stack.pop(); host.remove(); this.restack();
      return;
    }
    if (id !== SCREEN_TITLE) sfx('ui_open');
    this.hintsW.noteScreen(id);
    this.restack();
    this.syncCapture();
  }

  closeScreen(id?: string): void { this.close(id, 'ui_close'); }

  private close(id: string | undefined, sound: string): void {
    const i = id === undefined ? this.stack.length - 1 : this.indexOf(id);
    if (i < 0) return;
    const wasTitle = this.stack[i].s.id === SCREEN_TITLE;
    this.closeAt(i);
    if (sound && !wasTitle) sfx(sound);
    this.restack();
    this.pauseGuard = 0.25;
    this.syncCapture();
  }

  private indexOf(id: string): number { for (let i = this.stack.length - 1; i >= 0; i--) if (this.stack[i].s.id === id) return i; return -1; }

  private closeAt(i: number): void {
    const e = this.stack[i];
    this.stack.splice(i, 1);
    try { if (typeof e.cleanup === 'function') e.cleanup(); } catch (err) { console.error('[gloamwick] screen cleanup failed', e.s.id, err); }
    e.el.remove();
    hideTooltip();
  }

  private restack(): void {
    const n = this.stack.length;
    for (let i = 0; i < n; i++) this.stack[i].el.classList.toggle('gw-under', i < n - 1);
    this.screensLayer.classList.toggle('gw-on', n > 0);
    this.wrap.classList.toggle('gw-has-screen', n > 0);
    this.wrap.classList.toggle('gw-at-title', n > 0 && this.stack[0].s.id === SCREEN_TITLE);
  }

  private syncCapture(): void {
    const c = this.capturing;
    if (c !== this.captureWas) {
      this.captureWas = c;
      this.wrap.classList.toggle('gw-capturing', c);
    }
    if (G.input && G.input.uiCapture !== c) G.input.uiCapture = c;
  }

  showTitle(): void {
    while (this.stack.length) this.closeAt(this.stack.length - 1);
    this.boss.set(null);
    this.top.setObjective('');
    this.openScreen(SCREEN_TITLE);
  }

  // ---------- frame ----------
  update(dt: number): void {
    if (!this.ready) return;
    if (this.resizeDirty) { this.resizeDirty = false; applyViewport(this.root); }

    // device-dependent chrome
    const dev = deviceOf(0);
    if (dev !== this.device) {
      this.device = dev;
      const w = this.wrap.classList;
      w.toggle('gw-dev-touch', dev === 'touch');
      w.toggle('gw-dev-pad', dev === 'xbox' || dev === 'ps' || dev === 'switch');
      w.toggle('gw-dev-kbm', dev === 'kbm' || dev === 'virtual');
      this.hud.setTouch(dev === 'touch');
      refreshKeyHints(this.wrap);
    }

    this.routeInput(dt);

    for (let i = 0; i < this.stack.length; i++) {
      const s = this.stack[i].s;
      if (s.update) { try { s.update(dt); } catch (e) { console.error('[gloamwick] screen update failed', s.id, e); } }
    }

    this.dialogW.update(dt);
    const started = !!(G.sim && G.sim.started);
    const atTitle = this.stack.length > 0 && this.stack[0].s.id === SCREEN_TITLE;
    const showHud = started && !atTitle && G.players.length > 0;
    this.hud.update(dt, showHud);
    this.top.update(dt, showHud);
    if (this.hud.topRightBusy !== this.hadPlayers) { this.hadPlayers = this.hud.topRightBusy; this.wrap.classList.toggle('gw-tr-busy', this.hadPlayers); }
    this.prompts.update(this.capturing || !showHud);
    this.zoneT -= dt; if (this.zoneT <= 0) { this.zoneT = 0.25; this.zones(showHud); }
    this.toasts.update(dt);
    const quiet = this.capturing || !showHud || this.fader.busy;
    this.hintsW.update(dt, quiet);
    this.speechW.update(dt, this.capturing || !showHud);
    this.bannerW.update(dt);
    this.fader.update(dt);
    this.syncCapture();
  }

  private routeInput(dt: number): void {
    if (this.pauseGuard > 0) this.pauseGuard -= dt;
    const inp = G.input;
    if (!inp) return;
    const acts = inp.uiActions();
    let dismissed = false;   // one cancel/menu per frame: Esc is often both
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      if (this.fader.busy) continue;
      if (a === 'confirm' && pointerPickedRecently()) continue;
      if ((a === 'cancel' || a === 'menu') && dismissed) continue;
      const top = this.stack.length ? this.stack[this.stack.length - 1] : null;
      if (top) {
        let used = false;
        try { used = !!(top.s.onAction && top.s.onAction(a)); } catch (e) { console.error('[gloamwick] screen action failed', top.s.id, e); used = true; }
        if (a === 'cancel' || a === 'menu') dismissed = true;
        if (used) continue;
        // defaults: cancel/menu backs out of the top screen, journal toggles the journal
        if (a === 'cancel' || a === 'menu' || (a === 'journal' && top.s.id === 'journal')) {
          if (this.stack[this.stack.length - 1] === top) this.close(undefined, 'ui_back');
        }
        continue;
      }
      if (this.dialogW.active) { this.dialogW.handle(a); continue; }
      if (!G.sim || !G.sim.started) continue;
      if (a === 'menu' && this.pauseGuard <= 0) { dismissed = true; this.openScreen(SCREEN_PAUSE); }
      else if (a === 'journal' && this.registry.has('journal')) this.openScreen('journal');
    }
    // gameplay-button edges (Pause / Journal) while nothing is open
    if (!this.capturing && !this.fader.busy && G.sim && G.sim.started && this.pauseGuard <= 0 && !dismissed) {
      const slots = inp.localSlots();
      for (let s = 0; s < slots; s++) {
        const pressed = inp.frame(s).pressed;
        if (pressed & Btn.Pause) { this.openScreen(SCREEN_PAUSE); break; }
        if (pressed & Btn.Journal && this.registry.has('journal')) { this.openScreen('journal'); break; }
      }
    }
  }

  // ---------- dialogue ----------
  dialog(line: DialogLine): Promise<number> {
    if (!this.ready) return Promise.resolve(0);
    const p = this.dialogW.show(line);
    this.syncCapture();
    return p;
  }
  async say(lines: DialogLine[]): Promise<number> {
    let last = 0;
    for (let i = 0; i < lines.length; i++) last = await this.dialog(lines[i]);
    return last;
  }
  confirm(text: string, opts?: ConfirmOpts): Promise<boolean> { return confirm(text, opts); }

  // ---------- overlays ----------
  toast(text: string, opts?: { icon?: string; kind?: 'info' | 'good' | 'bad' | 'lore'; ms?: number }): void { if (this.ready) this.toasts.add(text, opts); }
  banner(title: string, sub?: string, opts?: { ms?: number; kind?: 'area' | 'boss' | 'kindle' | 'death' | 'victory' }): void { if (this.ready) this.bannerW.show(title, sub, opts); }
  prompt(x: number, y: number, z: number, text: string, btn: BtnName, slot: number, progress?: number): void { if (this.ready) { this.prompts.add(x, y, z, text, btn, slot, progress); if (slot === 0) this.hintsW.notePrompt(text); } }
  bossBar(info: { name: string; hp: number; maxHp: number; sub?: string } | null): void { if (this.ready) this.boss.set(info); }
  objective(text: string): void { if (this.ready) { this.top.setObjective(text); this.hintsW.noteObjective(text || ''); } }
  /** Screen zones. Touch landscape: HUD column top-left with toasts under it, dial + objective top-centre, pause and
   *  buttons on the right, hint bottom-centre; speech bubbles are kept in the middle band. Elsewhere bubbles are free. */
  private zones(showHud: boolean): void {
    const touch = showHud && this.wrap.classList.contains('gw-dev-touch') && window.innerWidth > window.innerHeight;
    let key = 'off';
    if (touch) {
      const w = window.innerWidth, h = window.innerHeight;
      const hb = Math.ceil(this.hud.topLeftBottom()), hr = Math.ceil(this.hud.topLeftRight());
      const tb = Math.ceil(this.top.root.getBoundingClientRect().bottom);
      key = hb + ':' + hr + ':' + tb + ':' + w + ':' + h;
      if (key !== this.zoneKey) {
        const rem = parseFloat(document.documentElement.style.fontSize) || 16;
        this.wrap.style.setProperty('--toast-top', (hb + rem * 0.5) + 'px');
        this.wrap.style.setProperty('--toast-w', Math.max(rem * 12, hr - rem * 1.25) + 'px');
        speechSafe.l = hr; speechSafe.r = Math.min(w * 0.36, 300); speechSafe.t = tb;
        setMaxToasts(h < 480 ? 2 : 3);
      }
    } else {
      if (this.zoneKey !== key) { speechSafe.l = 0; setMaxToasts(3); }
      // keep barks below the dial/objective and left of the toast column while it has anything in it
      speechSafe.t = showHud ? Math.ceil(this.top.root.getBoundingClientRect().bottom) : 0;
      const tl = this.toasts.layer; speechSafe.r = showHud && tl.childElementCount ? Math.max(0, window.innerWidth - tl.getBoundingClientRect().left) : 0;
    }
    this.zoneKey = key;
  }
  speech(text: string, x: number, y: number, z: number, who?: string, opts?: { life?: number; ent?: Entity | null }): void { if (this.ready) this.speechW.say(text, x, y, z, who, opts); }
  overlayState(): { hint: string; hintText: string; toasts: string[]; speech: string[] } {
    return this.ready ? { hint: this.hintsW.current, hintText: this.hintsW.text, toasts: this.toasts.texts(), speech: this.speechW.lines() } : { hint: '', hintText: '', toasts: [], speech: [] };
  }
  fade(action: () => void | Promise<void>, ms?: number): Promise<void> {
    if (!this.ready) { try { const r = action(); return r instanceof Promise ? r : Promise.resolve(); } catch (e) { return Promise.reject(e); } }
    return this.fader.run(action, ms);
  }

  // ---------- helpers for screen authors ----------
  el(tag: string, cls?: string, text?: string): HTMLElement { return el(tag, cls, text); }
  icon(frame: string, scale?: number): HTMLElement { return icon(frame, scale); }
}

export function createUI(): UIService { return new UI(); }

export * from './widgets';
export { uiGlyph, btnGlyph, keycap, pixelIcon, iconOr, hasFrame, viewport, computeScale, fmtInt, fmtPlaytime, toggleFullscreen, isFullscreen } from './dom';
export { SCREEN_TITLE, SCREEN_PAUSE, SCREEN_SETTINGS, SCREEN_HELP, SCREEN_COOP_INFO } from './screens';
