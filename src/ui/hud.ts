// Diegetic HUD: one lantern-and-belt cluster per player, anchored to the screen corners.
// Rule of the house: the DOM is only written when a displayed value actually changes.
import { G } from '../core/game';
import type { Entity, BtnName } from '../core/types';
import { el, icon, iconOr, pixelIcon, hasFrame, btnGlyph, keycap, setKey, cssHex, fmtInt } from './dom';

const BRASS = ['#3a2412', '#6b4416', '#a3711f', '#d6a738', '#f7e07a'];
const INK = '#0d0b14';
const MAX_STATUS = 6;
const ART_BTNS: BtnName[] = ['Art1', 'Art2', 'Art3'];
const LW = 18, LH = 26;   // lantern canvas, native pixels

/** [x, y, w, h, brass index] — lantern metalwork, origin at (1,1) inside the canvas. */
const LANTERN_PARTS: number[][] = [
  [6, 0, 4, 1, 2], [5, 1, 1, 2, 2], [10, 1, 1, 2, 2],          // carrying ring
  [5, 3, 6, 1, 3], [3, 4, 10, 1, 2], [4, 4, 3, 1, 4], [2, 5, 12, 1, 1],   // cap
  [3, 6, 1, 13, 3], [12, 6, 1, 13, 1],                          // posts
  [2, 19, 12, 1, 3], [3, 19, 3, 1, 4], [2, 20, 12, 1, 2], [3, 21, 10, 1, 1], [4, 22, 8, 1, 0],   // base
];
const FLICK_SWAY = [0, 1, 0, -1, 0, 1, -1, 0];
const FLICK_H = [0, 1, 0, 0, -1, 0, 1, 0];

function drawLantern(c: CanvasRenderingContext2D, hp: number, on: boolean, downed: boolean, flick: number, accent: string): void {
  c.clearRect(0, 0, LW, LH);
  // ink silhouette first (1px outline), then the metal
  c.fillStyle = INK;
  for (let i = 0; i < LANTERN_PARTS.length; i++) { const p = LANTERN_PARTS[i]; c.fillRect(p[0], p[1], p[2] + 2, p[3] + 2); }
  c.fillRect(3, 6, 12, 15);
  // glass
  c.fillStyle = downed ? '#1a1430' : hp > 0.5 ? '#3d2424' : hp > 0.25 ? '#2e1410' : '#24161a';
  c.fillRect(5, 7, 8, 13);
  for (let i = 0; i < LANTERN_PARTS.length; i++) { const p = LANTERN_PARTS[i]; c.fillStyle = BRASS[p[4]]; c.fillRect(p[0] + 1, p[1] + 1, p[2], p[3]); }
  // player ribbon on the ring
  c.fillStyle = INK; c.fillRect(11, 2, 4, 5);
  c.fillStyle = accent; c.fillRect(12, 2, 2, 4);
  // wick
  c.fillStyle = '#6b5a5c'; c.fillRect(8, 19, 2, 1);
  const f = flick & 7;
  if (downed) {
    // guttered: a violet ember that breathes
    c.fillStyle = (f & 2) ? '#7a5bb0' : '#49367d'; c.fillRect(8, 18, 2, 1);
    if (f & 4) { c.fillStyle = '#49367d'; c.fillRect(8 + (f & 1), 16 - (f >> 2), 1, 1); }
    return;
  }
  const low = hp <= 0.25, mid = hp <= 0.5;
  const outer = low ? '#a33a14' : mid ? '#de6f1c' : '#de6f1c';
  const body = low ? '#de6f1c' : mid ? '#f5a93b' : '#f5a93b';
  const core = low ? '#f5a93b' : '#ffe08a';
  // halo inside the glass
  const H = Math.max(2, Math.round(2 + hp * 9) + (low ? FLICK_H[f] : (FLICK_H[f] > 0 ? 1 : 0)));
  const W = 1.1 + 2.3 * hp;
  if (hp > 0.25) {
    c.fillStyle = hp > 0.5 ? '#5e3a2c' : '#3d2424';
    const hh = Math.min(12, H + 3);
    c.fillRect(6, 19 - hh, 6, hh);
    c.fillRect(5, 19 - hh + 2, 8, Math.max(1, hh - 3));
  }
  const sway = FLICK_SWAY[f];
  for (let j = 0; j < H; j++) {
    const t = H > 1 ? j / (H - 1) : 0;
    const hw = Math.max(0.5, W * Math.sin(Math.PI * Math.pow(t, 0.6) * 0.96 + 0.12));
    const sx = Math.round(sway * t * t);
    let x0 = Math.round(9 - hw) + sx, x1 = Math.round(9 + hw) + sx;
    if (x0 < 5) x0 = 5; if (x1 > 13) x1 = 13; if (x1 <= x0) x1 = x0 + 1;
    const y = 18 - j;
    c.fillStyle = outer; c.fillRect(x0, y, x1 - x0, 1);
    if (x1 - x0 > 2 && t < 0.8) { c.fillStyle = body; c.fillRect(x0 + 1, y, x1 - x0 - 2, 1); }
    if (x1 - x0 > 4 && t < 0.5) { c.fillStyle = core; c.fillRect(x0 + 2, y, x1 - x0 - 4, 1); }
  }
  if (H <= 3) { c.fillStyle = body; c.fillRect(8, 18, 2, 1); }
  if (!on) {
    // shuttered: brass slats across the glass
    for (let y = 8; y < 19; y += 3) { c.fillStyle = BRASS[1]; c.fillRect(5, y, 8, 2); c.fillStyle = BRASS[0]; c.fillRect(5, y + 1, 8, 1); }
  }
  // glass glint
  c.fillStyle = 'rgba(242,234,210,0.35)'; c.fillRect(5, 8, 1, 3);
}

interface ArtView { root: HTMLElement; iconHost: HTMLElement; wipe: HTMLElement; pips: HTMLElement; key: HTMLElement; id: string; iconFrame: string; cdStep: number; cost: number; afford: number; ready: boolean }
interface StatusView { root: HTMLElement; iconHost: HTMLElement; time: HTMLElement; id: string; secs: number; good: number; shown: boolean }

class Cluster {
  readonly root: HTMLElement;
  shown = false;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly glow: HTMLElement;
  private readonly nameEl: HTMLElement; private readonly waxNum: HTMLElement; private readonly waxBox: HTMLElement;
  private readonly streakEl: HTMLElement;
  private readonly hpFill: HTMLElement; private readonly hpChip: HTMLElement; private readonly hpTrack: HTMLElement;
  private readonly stFill: HTMLElement; private readonly stTrack: HTMLElement;
  private readonly pipBox: HTMLElement; private pips: HTMLElement[] = [];
  private readonly flaskSlot: HTMLElement; private readonly flaskCount: HTMLElement; private readonly flaskKey: HTMLElement;
  private readonly arts: ArtView[] = [];
  private readonly quickSlot: HTMLElement; private readonly quickIcon: HTMLElement; private readonly quickCount: HTMLElement; private readonly quickKey: HTMLElement;
  private readonly statusBox: HTMLElement; private readonly statuses: StatusView[] = [];
  private readonly downKey: HTMLElement; private readonly downFill: HTMLElement; private readonly downText: HTMLElement;
  // cached display state
  private name = ''; private color = -1; private accent = '#bbbbbb';
  private hpQ = -1; private hpSegs = -1; private lastHp = -1; private lowHp = false;
  private stQ = -1; private winded = false; private windLatch = false;
  private flame = -1; private maxFlame = -1;
  private flask = -1; private flaskEmpty = false;
  private quickId = '\u0000'; private quickN = -1;
  private waxShown = -1; private waxTarget = -1; private waxAnim = 0;
  private streak = -1;
  private downed = false; private reviveQ = -1; private downKeyGlyph = '\u0000';
  private lanternKey = -1;
  private bumpFlip = false; private hitFlip = false;
  private glyphTick = 0; private local = true;
  private statusCount = 0;

  constructor(readonly idx: number) {
    const r = this.root = el('div', 'gw-hc gw-hc-' + idx + (idx & 1 ? ' gw-hc-mirror' : ''));
    r.style.display = 'none';
    // lantern
    const lan = el('div', 'gw-hc-lantern');
    this.glow = el('div', 'gw-hc-glow');
    const cv = document.createElement('canvas'); cv.width = LW; cv.height = LH; cv.className = 'gw-hc-lcanvas';
    this.ctx = cv.getContext('2d');
    lan.appendChild(this.glow); lan.appendChild(cv);
    r.appendChild(lan);
    const main = el('div', 'gw-hc-main');
    r.appendChild(main);
    // statuses
    this.statusBox = el('div', 'gw-hc-statuses');
    main.appendChild(this.statusBox);
    // top line
    const top = el('div', 'gw-hc-top');
    this.nameEl = el('span', 'gw-hc-name');
    this.streakEl = el('span', 'gw-hc-streak'); this.streakEl.style.display = 'none';
    this.waxBox = el('span', 'gw-hc-wax');
    this.waxBox.appendChild(iconOr(['icon/wax', 'icon/gloamwax'], 'wax', 1.5));
    this.waxNum = el('span', 'gw-hc-waxnum', '0');
    this.waxBox.appendChild(this.waxNum);
    top.appendChild(this.nameEl); top.appendChild(this.streakEl); top.appendChild(this.waxBox);
    main.appendChild(top);
    // health
    this.hpTrack = el('div', 'gw-hc-hp');
    this.hpChip = el('div', 'gw-hc-hpchip'); this.hpFill = el('div', 'gw-hc-hpfill');
    this.hpTrack.appendChild(this.hpChip); this.hpTrack.appendChild(this.hpFill); this.hpTrack.appendChild(el('div', 'gw-hc-hpsegs'));
    main.appendChild(this.hpTrack);
    // stamina + flame pips
    const row2 = el('div', 'gw-hc-row2');
    this.stTrack = el('div', 'gw-hc-st'); this.stFill = el('div', 'gw-hc-stfill'); this.stTrack.appendChild(this.stFill);
    this.pipBox = el('div', 'gw-hc-pips');
    row2.appendChild(this.stTrack); row2.appendChild(this.pipBox);
    main.appendChild(row2);
    // belt
    const belt = el('div', 'gw-hc-belt');
    this.flaskSlot = el('div', 'gw-slot gw-slot-flask');
    this.flaskSlot.appendChild(iconOr(['icon/flask'], 'flask', 2));
    this.flaskCount = el('span', 'gw-slot-count', '0'); this.flaskKey = keycap('');
    this.flaskSlot.appendChild(this.flaskCount); this.flaskSlot.appendChild(this.flaskKey);
    belt.appendChild(this.flaskSlot);
    belt.appendChild(el('i', 'gw-belt-gap'));
    for (let i = 0; i < 3; i++) {
      const s = el('div', 'gw-slot gw-slot-art gw-slot-empty');
      const iconHost = el('span', 'gw-slot-icon'); const wipe = el('span', 'gw-slot-wipe'); const pips = el('span', 'gw-slot-cost'); const key = keycap('');
      s.appendChild(iconHost); s.appendChild(wipe); s.appendChild(pips); s.appendChild(key);
      belt.appendChild(s);
      this.arts.push({ root: s, iconHost, wipe, pips, key, id: '\u0000', iconFrame: '', cdStep: -1, cost: -1, afford: -1, ready: true });
    }
    belt.appendChild(el('i', 'gw-belt-gap'));
    this.quickSlot = el('div', 'gw-slot gw-slot-quick gw-slot-empty');
    this.quickIcon = el('span', 'gw-slot-icon'); this.quickCount = el('span', 'gw-slot-count'); this.quickKey = keycap('');
    this.quickSlot.appendChild(this.quickIcon); this.quickSlot.appendChild(this.quickCount); this.quickSlot.appendChild(this.quickKey);
    belt.appendChild(this.quickSlot);
    main.appendChild(belt);
    // downed line
    const down = el('div', 'gw-hc-down');
    this.downText = el('span', 'gw-hc-downtext', 'DOWN');
    this.downKey = keycap('');
    const hold = el('span', 'gw-hc-downhold', 'hold');
    const bar = el('span', 'gw-hc-downbar'); this.downFill = el('span', 'gw-hc-downfill'); bar.appendChild(this.downFill);
    down.appendChild(pixelIcon('down', 2)); down.appendChild(this.downText); down.appendChild(el('span', 'gw-hc-downdash', '\u2014')); down.appendChild(hold); down.appendChild(this.downKey); down.appendChild(bar);
    main.appendChild(down);
    for (let i = 0; i < MAX_STATUS; i++) {
      const s = el('div', 'gw-status'); s.style.display = 'none';
      const iconHost = el('span', 'gw-status-icon'); const time = el('span', 'gw-status-time');
      s.appendChild(iconHost); s.appendChild(time);
      this.statusBox.appendChild(s);
      this.statuses.push({ root: s, iconHost, time, id: '', secs: -1, good: -1, shown: false });
    }
  }

  hide(): void { if (this.shown) { this.shown = false; this.root.style.display = 'none'; } }

  update(e: Entity, dt: number, flick: number, rescuerSlot: number): void {
    const p = e.player; if (!p) { this.hide(); return; }
    if (!this.shown) { this.shown = true; this.root.style.display = ''; }

    // --- identity ---
    if (p.name !== this.name) { this.name = p.name; this.nameEl.textContent = p.name; }
    if (p.color !== this.color) {
      this.color = p.color; this.accent = cssHex(p.color || 0xcfc0a8);
      this.root.style.setProperty('--pc', this.accent); this.lanternKey = -1;
    }
    if (p.local !== this.local) { this.local = p.local; this.root.classList.toggle('gw-hc-remote', !p.local); this.glyphTick = 0; }

    // --- health ---
    const maxHp = e.maxHp > 0 ? e.maxHp : 1;
    const hpF = e.hp <= 0 ? 0 : e.hp >= maxHp ? 1 : e.hp / maxHp;
    const hpQ = Math.ceil(hpF * 200);
    if (hpQ !== this.hpQ) {
      const s = 'scaleX(' + hpQ / 200 + ')';
      this.hpFill.style.transform = s;
      this.hpChip.style.transform = s;   // CSS delays + eases the chip so lost health lingers
      if (this.hpQ >= 0 && hpQ < this.hpQ) { this.hitFlip = !this.hitFlip; this.hpTrack.classList.toggle('gw-hitA', this.hitFlip); this.hpTrack.classList.toggle('gw-hitB', !this.hitFlip); }
      this.hpQ = hpQ;
    }
    const segs = Math.max(2, Math.min(24, Math.round(maxHp / 20)));
    if (segs !== this.hpSegs) { this.hpSegs = segs; this.hpTrack.style.setProperty('--segs', String(segs)); }
    const low = hpF > 0 && hpF <= 0.25 && !p.downed;
    if (low !== this.lowHp) { this.lowHp = low; this.root.classList.toggle('gw-hc-low', low); }

    // --- lantern (redrawn on flicker tick or state change only) ---
    const hpStep = Math.ceil(hpF * 12);
    const lk = hpStep | ((flick & 7) << 5) | (p.lanternOn ? 256 : 0) | (p.downed ? 512 : 0);
    if (lk !== this.lanternKey) {
      const stateChanged = (lk & ~0xe0) !== (this.lanternKey & ~0xe0) || this.lanternKey < 0;
      this.lanternKey = lk;
      if (this.ctx) drawLantern(this.ctx, hpStep / 12, p.lanternOn, p.downed, flick, this.accent);
      if (stateChanged) this.glow.style.opacity = p.downed ? '0' : String(Math.round((0.15 + 0.75 * hpF) * (p.lanternOn ? 1 : 0.4) * 20) / 20);
    }

    // --- stamina ---
    const maxSt = p.maxStamina > 0 ? p.maxStamina : 1;
    const stF = p.stamina <= 0 ? 0 : p.stamina >= maxSt ? 1 : p.stamina / maxSt;
    const stQ = Math.round(stF * 60);
    if (stQ !== this.stQ) { this.stQ = stQ; this.stFill.style.transform = 'scaleX(' + stQ / 60 + ')'; }
    const flagged = (p as unknown as { winded?: boolean }).winded;
    if (flagged === true || stF <= 0.004) this.windLatch = true;
    else if (flagged === false || stF >= 0.22) this.windLatch = false;
    if (this.windLatch !== this.winded) { this.winded = this.windLatch; this.stTrack.classList.toggle('gw-winded', this.winded); }

    // --- flame pips ---
    const maxFlame = Math.max(0, Math.min(10, p.maxFlame | 0));
    if (maxFlame !== this.maxFlame) {
      this.maxFlame = maxFlame; this.flame = -1;
      this.pipBox.textContent = ''; this.pips.length = 0;
      for (let i = 0; i < maxFlame; i++) { const pip = el('i', 'gw-pip'); this.pipBox.appendChild(pip); this.pips.push(pip); }
    }
    const flame = Math.max(0, Math.min(maxFlame, Math.floor(p.flame + 1e-6)));
    if (flame !== this.flame) {
      for (let i = 0; i < this.pips.length; i++) {
        const on = i < flame;
        this.pips[i].classList.toggle('on', on);
        this.pips[i].classList.toggle('pop', on && this.flame >= 0 && i >= this.flame);
      }
      this.flame = flame;
      for (let i = 0; i < 3; i++) this.arts[i].afford = -1;
    }

    // --- flask ---
    if (p.flask !== this.flask) {
      this.flask = p.flask; this.flaskCount.textContent = String(p.flask);
      const empty = p.flask <= 0;
      if (empty !== this.flaskEmpty) { this.flaskEmpty = empty; this.flaskSlot.classList.toggle('gw-slot-spent', empty); }
    }

    // --- arts ---
    for (let i = 0; i < 3; i++) {
      const a = p.arts ? p.arts[i] : null, v = this.arts[i];
      const id = a ? a.id : '';
      if (id !== v.id || (a ? a.icon : '') !== v.iconFrame) {
        v.id = id; v.iconFrame = a ? a.icon : '';
        v.iconHost.textContent = '';
        if (a) v.iconHost.appendChild(hasFrame(a.icon) ? icon(a.icon, 2) : el('span', 'gw-slot-letter', (a.name || '?').charAt(0).toUpperCase()));
        v.root.classList.toggle('gw-slot-empty', !a);
        v.root.title = a ? a.name : '';
        v.cost = -1; v.afford = -1; v.cdStep = -1;
      }
      if (!a) continue;
      if (a.cost !== v.cost) {
        v.cost = a.cost; v.pips.textContent = '';
        for (let k = 0; k < Math.min(5, a.cost | 0); k++) v.pips.appendChild(el('i'));
      }
      const afford = flame >= a.cost ? 1 : 0;
      if (afford !== v.afford) { v.afford = afford; v.root.classList.toggle('gw-slot-poor', !afford); }
      const cdStep = a.cd > 0 && a.cdMax > 0 ? Math.max(1, Math.min(24, Math.ceil((a.cd / a.cdMax) * 24))) : 0;
      if (cdStep !== v.cdStep) {
        v.wipe.style.transform = 'scaleY(' + cdStep / 24 + ')';
        const ready = cdStep === 0;
        if (ready !== v.ready) { v.ready = ready; v.root.classList.toggle('gw-slot-cooling', !ready); v.root.classList.toggle('gw-slot-ready', ready && v.cdStep > 0); }
        v.cdStep = cdStep;
      }
    }

    // --- quick item ---
    const q = p.quick;
    const qid = q ? q.id + '|' + q.icon : '';
    if (qid !== this.quickId) {
      this.quickId = qid; this.quickIcon.textContent = '';
      if (q) this.quickIcon.appendChild(hasFrame(q.icon) ? icon(q.icon, 2) : el('span', 'gw-slot-letter', (q.name || '?').charAt(0).toUpperCase()));
      this.quickSlot.classList.toggle('gw-slot-empty', !q);
      this.quickSlot.title = q ? q.name : '';
      this.quickN = -1;
    }
    const qn = q ? q.count : 0;
    if (qn !== this.quickN) { this.quickN = qn; this.quickCount.textContent = q ? String(qn) : ''; }

    // --- glyphs (cheap, but no need to ask every frame) ---
    if (--this.glyphTick <= 0) {
      this.glyphTick = 24;
      const s = p.local && p.inputSlot >= 0 ? p.inputSlot : -1;
      setKey(this.flaskKey, s >= 0 ? btnGlyph('Flask', s) : '');
      setKey(this.quickKey, s >= 0 ? btnGlyph('Item', s) : '');
      for (let i = 0; i < 3; i++) setKey(this.arts[i].key, s >= 0 ? btnGlyph(ART_BTNS[i], s) : '');
      const g = rescuerSlot >= 0 ? btnGlyph('Interact', rescuerSlot) : '';
      if (g !== this.downKeyGlyph) { this.downKeyGlyph = g; setKey(this.downKey, g); }
    }

    // --- statuses ---
    const st = p.statuses;
    const n = st ? Math.min(MAX_STATUS, st.length) : 0;
    for (let i = 0; i < n; i++) {
      const s = st[i], v = this.statuses[i];
      if (!v.shown) { v.shown = true; v.root.style.display = ''; }
      if (s.id !== v.id) {
        v.id = s.id; v.iconHost.textContent = '';
        const sf = hasFrame(s.icon) ? s.icon : hasFrame(s.icon.replace('st_', '')) ? s.icon.replace('st_', '') : hasFrame('icon/' + s.id) ? 'icon/' + s.id : '';
        v.iconHost.appendChild(sf ? icon(sf, 1.5) : el('span', 'gw-status-letter', s.id.charAt(0).toUpperCase()));
        v.root.title = s.id;
      }
      const good = s.good ? 1 : 0;
      if (good !== v.good) { v.good = good; v.root.classList.toggle('gw-status-good', !!good); v.root.classList.toggle('gw-status-bad', !good); }
      const secs = s.t > 0 && s.t < 600 ? Math.ceil(s.t) : 0;
      if (secs !== v.secs) { v.secs = secs; v.time.textContent = secs > 0 ? String(secs) : ''; v.root.classList.toggle('gw-status-ending', secs > 0 && secs <= 3); }
    }
    if (n !== this.statusCount) {
      for (let i = n; i < this.statusCount; i++) { const v = this.statuses[i]; v.shown = false; v.root.style.display = 'none'; v.id = ''; }
      this.statusCount = n;
    }

    // --- wax (count-up, bump on gain) ---
    const wax = Math.round(p.wax);
    if (wax !== this.waxTarget) {
      if (this.waxTarget >= 0 && wax > this.waxTarget) {
        this.bumpFlip = !this.bumpFlip;
        this.waxBox.classList.toggle('gw-bumpA', this.bumpFlip); this.waxBox.classList.toggle('gw-bumpB', !this.bumpFlip);
      }
      if (this.waxTarget < 0) { this.waxShown = wax; this.waxNum.textContent = fmtInt(wax); }
      this.waxTarget = wax; this.waxAnim = this.waxShown;
    }
    if (this.waxShown !== this.waxTarget) {
      const diff = this.waxTarget - this.waxAnim;
      const stepAmt = Math.max(Math.abs(diff) * 6, 30) * dt;
      this.waxAnim = Math.abs(diff) <= stepAmt ? this.waxTarget : this.waxAnim + Math.sign(diff) * stepAmt;
      const shown = Math.round(this.waxAnim);
      if (shown !== this.waxShown) { this.waxShown = shown; this.waxNum.textContent = fmtInt(shown); }
    }

    // --- streak ---
    const streak = p.streak > 0 ? Math.round(p.streak * 10) / 10 : 0;
    if (streak !== this.streak) {
      const was = this.streak;
      this.streak = streak;
      if (streak > 0) {
        this.streakEl.textContent = '\u00d7' + (streak % 1 === 0 ? String(streak) : streak.toFixed(1));
        if (!(was > 0)) this.streakEl.style.display = '';
        this.streakEl.classList.toggle('gw-streak-hot', streak >= 3);
      } else this.streakEl.style.display = 'none';
    }

    // --- downed ---
    if (p.downed !== this.downed) { this.downed = p.downed; this.root.classList.toggle('gw-hc-downed', p.downed); this.reviveQ = -1; }
    if (p.downed) {
      const rq = Math.round(Math.max(0, Math.min(1, p.reviveT)) * 40);
      if (rq !== this.reviveQ) { this.reviveQ = rq; this.downFill.style.transform = 'scaleX(' + rq / 40 + ')'; }
    }
    this.lastHp = e.hp;
  }
}

import { objectiveMarker, paces } from './journal/nav';
export class Hud {
  readonly layer: HTMLElement;
  private readonly corners: HTMLElement[] = [];
  private readonly clusters: Cluster[] = [];
  private readonly home: number[] = [-1, -1, -1, -1];
  private readonly seen: boolean[] = [false, false, false, false];
  private flickT = 0; private flick = 0;
  private visible = true;
  private touch = false; private layoutDirty = true;
  /** set by the UI each frame: true when a top-right cluster is on screen (toasts shift below it) */
  topRightBusy = false;
  /** bottom edge (client px) of the top-left HUD column; 0 when empty */
  topLeftBottom(): number { const c = this.corners[2]; return c.childElementCount ? c.getBoundingClientRect().bottom : 0; }
  topLeftRight(): number { const c = this.corners[2]; return c.childElementCount ? c.getBoundingClientRect().right : 0; }

  constructor() {
    this.layer = el('div', 'gw-layer gw-l-hud');
    const names = ['bl', 'br', 'tl', 'tr'];
    for (let i = 0; i < 4; i++) { const c = el('div', 'gw-hud-corner gw-hud-' + names[i]); this.corners.push(c); this.layer.appendChild(c); }
    for (let i = 0; i < 4; i++) this.clusters.push(new Cluster(i));
  }

  setTouch(touch: boolean): void { if (touch !== this.touch) { this.touch = touch; this.layoutDirty = true; } }

  private layout(): void {
    this.layoutDirty = false;
    // default: P1 bottom-left, P2 bottom-right, P3 top-left, P4 top-right.
    // touch: thumbs own the bottom corners, so everyone moves to the top (P1/P3 left, P2/P4 right).
    for (let i = 0; i < 4; i++) {
      const corner = this.touch ? 2 : i;   // touch: one column top-left (the right is pause + buttons), P2-4 as mini panels
      if (this.home[i] !== corner) { this.home[i] = corner; this.corners[corner].appendChild(this.clusters[i].root); }
      this.clusters[i].root.classList.toggle('gw-hc-top', corner >= 2);
      this.clusters[i].root.classList.toggle('gw-hc-mini', this.touch && i > 0);
      this.clusters[i].root.classList.toggle('gw-hc-mirror', !this.touch && (i & 1) === 1);
    }
    this.layer.classList.toggle('gw-hud-touch', this.touch);
  }

  // objective arrow: lives on the objective plate (top-centre), points at the objective's place in screen space
  private navT = 0; private navEl: HTMLElement | null = null; private navArrow: HTMLElement | null = null; private navDist: HTMLElement | null = null;
  private navKey = '';
  private updateNav(dt: number): void {
    this.navT -= dt; if (this.navT > 0) return; this.navT = 0.15;
    const plate = document.querySelector('.gw-objective') as HTMLElement | null;
    if (!plate) return;
    if (!this.navEl || this.navEl.parentElement !== plate) {
      this.navEl = el('span', 'gw-nav'); this.navArrow = el('i', 'gw-nav-arrow'); this.navDist = el('span', 'gw-nav-dist');
      this.navEl.appendChild(this.navArrow); this.navEl.appendChild(this.navDist); plate.appendChild(this.navEl);
      this.navKey = '';
    }
    const txt = plate.querySelector('.gw-objective-text');
    const m = objectiveMarker((txt && txt.textContent) || '');
    let key = '';
    if (m && m.dist >= 6) { const deg = Math.round(m.angle * 180 / Math.PI / 5) * 5; key = deg + '|' + paces(m.dist); }
    if (key === this.navKey) return;
    this.navKey = key;
    this.navEl.style.display = key ? '' : 'none';
    if (key && m) {
      this.navArrow!.style.transform = 'rotate(' + key.split('|')[0] + 'deg)';
      this.navDist!.textContent = paces(m.dist);
      this.navEl.title = m.name;
    }
  }

  update(dt: number, show: boolean): void {
    try { this.updateNav(dt); } catch { /* world not ready */ }
    if (show !== this.visible) { this.visible = show; this.layer.style.display = show ? '' : 'none'; }
    if (!show) return;
    if (this.layoutDirty) this.layout();
    this.flickT += dt;
    if (this.flickT >= 0.11) { this.flickT = 0; this.flick = (this.flick + 1 + ((Math.random() * 3) | 0)) & 7; }
    const ps = G.players;
    for (let i = 0; i < 4; i++) this.seen[i] = false;
    // who could rescue a downed friend (first standing local player)
    let helper = -1;
    for (let i = 0; i < ps.length; i++) { const p = ps[i].player; if (p && p.local && !p.downed && p.inputSlot >= 0) { helper = p.inputSlot; break; } }
    let tr = false;
    for (let i = 0; i < ps.length; i++) {
      const e = ps[i], p = e.player;
      if (!p || p.slot < 0 || p.slot > 3 || e.remove) continue;
      this.seen[p.slot] = true;
      this.clusters[p.slot].update(e, dt, this.flick + p.slot * 3, helper >= 0 ? helper : (p.inputSlot >= 0 ? p.inputSlot : 0));
      if (this.home[p.slot] === 3) tr = true;
    }
    for (let i = 0; i < 4; i++) if (!this.seen[i]) this.clusters[i].hide();
    this.topRightBusy = tr;
  }
}
