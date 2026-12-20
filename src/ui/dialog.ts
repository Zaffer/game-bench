// Dialogue box: name plate, optional portrait, typewriter with blips, navigable choices.
// Markup inside line text: *word* = emphasised (amber); a newline forces a break.
import type { DialogLine, UiAction } from '../core/types';
import { el, icon, hasFrame, sfx } from './dom';
import { Nav, nav, notePointerPick } from './nav';
import { keyFor } from './widgets';

const CPS = 45;
const BLIP_EVERY = 3;

interface Seg { shown: Text; hidden: Text; text: string }

export class DialogBox {
  readonly layer: HTMLElement;
  /** true from the first line until the box has closed (stays true between consecutive lines) */
  active = false;
  private readonly box: HTMLElement; private readonly plate: HTMLElement; private readonly portrait: HTMLElement;
  private readonly moreLabel: HTMLElement; private readonly seen: Record<string, 1> = {};
  private readonly textEl: HTMLElement; private readonly choicesEl: HTMLElement; private readonly more: HTMLElement;
  private segs: Seg[] = [];
  private total = 0; private count = 0; private clock = 0; private pause = 0; private sinceBlip = 0;
  private typing = false;
  private line: DialogLine | null = null;
  private resolve: ((n: number) => void) | null = null;
  private nav: Nav | null = null;
  private closeT = 0;
  private speaker = '\u0000'; private portraitFrame = '\u0000';
  private readonly waiting: { line: DialogLine; resolve: (n: number) => void }[] = [];

  constructor() {
    this.layer = el('div', 'gw-layer gw-l-dialog');
    this.box = el('div', 'gw-dialog');
    this.plate = el('div', 'gw-dialog-name');
    this.portrait = el('div', 'gw-dialog-portrait');
    const main = el('div', 'gw-dialog-main');
    this.textEl = el('div', 'gw-dialog-text');
    this.choicesEl = el('div', 'gw-dialog-choices');
    this.more = el('div', 'gw-dialog-more');
    this.more.appendChild(keyFor('confirm'));
    this.moreLabel = el('span', 'gw-dialog-morelabel', 'Skip');
    this.more.appendChild(this.moreLabel);
    this.more.appendChild(el('i', 'gw-dialog-arrow'));
    main.appendChild(this.textEl); main.appendChild(this.choicesEl);
    this.box.appendChild(this.plate); this.box.appendChild(this.portrait); this.box.appendChild(main); this.box.appendChild(this.more);
    this.layer.appendChild(this.box);
    // tap / click anywhere advances (choices handle their own clicks and stop propagation)
    this.layer.addEventListener('click', () => { if (!this.active || !this.line) return; notePointerPick(); this.advance(); });
  }

  show(line: DialogLine): Promise<number> {
    return new Promise<number>((resolve) => {
      if (this.line) { this.waiting.push({ line, resolve }); return; }
      this.begin(line, resolve);
    });
  }

  private begin(line: DialogLine, resolve: (n: number) => void): void {
    const fresh = !this.active;
    this.line = line; this.resolve = resolve;
    this.active = true; this.closeT = 0;
    // speaker
    const sp = line.speaker || '';
    if (sp !== this.speaker) {
      this.speaker = sp; this.plate.textContent = sp; this.plate.style.display = sp ? '' : 'none';
      // accent colour by speaker: a stable hue from the name (the hero keeps the house amber)
      let h = 0; for (let i = 0; i < sp.length; i++) h = (h * 31 + sp.charCodeAt(i)) >>> 0;
      const hue = !sp || /^(wick|you)$/i.test(sp) ? 36 : [36, 268, 12, 96, 188, 320, 210, 52][h % 8];
      this.box.style.setProperty('--sp', 'hsl(' + hue + ' 62% 62%)'); this.box.style.setProperty('--sp-d', 'hsl(' + hue + ' 45% 22%)');
    }
    const pf = line.portrait && hasFrame(line.portrait) ? line.portrait : '';
    if (pf !== this.portraitFrame) {
      this.portraitFrame = pf; this.portrait.textContent = '';
      if (pf) { const im = icon(pf, document.querySelector('.gw-compact') ? 2 : 3);   /* 48 px busts: 144 px desktop, 96 px phone */ im.classList.add('gw-dialog-face'); this.portrait.appendChild(im); }
      this.box.classList.toggle('gw-dialog-hasportrait', !!pf);
    }
    // text -> segments (stable wrapping: unrevealed text is laid out but invisible)
    this.textEl.textContent = ''; this.segs.length = 0; this.total = 0;
    const parts = (line.text || '').split('*');
    for (let i = 0; i < parts.length; i++) {
      const t = parts[i]; if (!t) continue;
      const host = i % 2 === 1 && parts.length > 2 ? el('em', 'gw-hl') : el('span');
      const shown = document.createTextNode('');
      const ghost = el('span', 'gw-ghost'); const hidden = document.createTextNode(t);
      ghost.appendChild(hidden);
      host.appendChild(shown); host.appendChild(ghost);
      this.textEl.appendChild(host);
      this.segs.push({ shown, hidden, text: t });
      this.total += t.length;
    }
    this.count = 0; this.clock = 0; this.pause = 0; this.sinceBlip = BLIP_EVERY; this.typing = this.total > 0;
    this.choicesEl.textContent = ''; this.choicesEl.style.display = 'none'; this.nav = null;
    this.box.classList.remove('gw-dialog-done', 'gw-dialog-choosing');
    this.box.classList.add('gw-dialog-typing'); this.moreLabel.textContent = 'Skip';
    this.layer.classList.add('gw-on');
    if (fresh) { this.box.classList.remove('gw-dialog-in'); void this.box.offsetWidth; this.box.classList.add('gw-dialog-in'); sfx('ui_open'); }
    if (!this.typing) this.finishTyping();
  }

  private reveal(n: number): void {
    if (n > this.total) n = this.total;
    if (n === this.count) return;
    let left = n;
    for (let i = 0; i < this.segs.length; i++) {
      const s = this.segs[i];
      const k = left >= s.text.length ? s.text.length : left < 0 ? 0 : left;
      if (s.shown.data.length !== k) { s.shown.data = s.text.slice(0, k); s.hidden.data = s.text.slice(k); }
      left -= s.text.length;
    }
    this.count = n;
  }

  private charAt(i: number): string {
    for (let k = 0; k < this.segs.length; k++) { const t = this.segs[k].text; if (i < t.length) return t.charAt(i); i -= t.length; }
    return '';
  }

  private finishTyping(): void {
    this.reveal(this.total);
    this.typing = false;
    const line = this.line; if (!line) return;
    this.box.classList.add('gw-dialog-done'); this.box.classList.remove('gw-dialog-typing'); this.moreLabel.textContent = 'Continue';
    const ch = line.choices;
    if (ch && ch.length) {
      this.box.classList.add('gw-dialog-choosing');
      const n = this.nav = nav();
      this.choicesEl.style.display = '';
      let first = -1;
      ch.forEach((c, i) => {
        const key = (line.speaker || '') + '|' + c.text;
        const was = !!this.seen[key] || !!(c as { seen?: boolean }).seen;
        const row = el('div', 'gw-choice' + (was ? ' gw-choice-seen' : ''));
        row.appendChild(el('i', 'gw-choice-mark'));
        row.appendChild(el('span', 'gw-choice-num', String(i + 1)));
        row.appendChild(el('span', 'gw-choice-text', c.text));
        if (c.disabled && c.hint) row.appendChild(el('span', 'gw-choice-hint', c.hint));
        this.choicesEl.appendChild(row);
        n.add(row, { disabled: !!c.disabled, onPick: () => { this.seen[key] = 1; this.finish(i); } });
        if (first < 0 && !c.disabled) first = i;
      });
      n.ready(first < 0 ? 0 : first);
    }
  }

  private finish(result: number): void {
    const r = this.resolve;
    this.resolve = null; this.line = null; this.nav = null;
    this.box.classList.remove('gw-dialog-done');
    const next = this.waiting.shift();
    if (next) this.begin(next.line, next.resolve);
    else this.closeT = 0.14;   // linger a beat: say() usually feeds the next line on the very next tick
    if (r) r(result);
  }

  /** confirm / click */
  private advance(): void {
    if (!this.line) return;
    if (this.typing) { this.finishTyping(); return; }
    if (this.line.choices && this.line.choices.length) return;   // must choose
    sfx('ui_ok');
    this.finish(0);
  }

  handle(a: UiAction): boolean {
    if (!this.active) return false;
    if (!this.line) return true;
    if (this.typing) { if (a === 'confirm' || a === 'cancel') this.finishTyping(); return true; }
    if (this.nav) { this.nav.handle(a); return true; }
    if (a === 'confirm' || a === 'cancel') this.advance();
    return true;
  }

  update(dt: number): void {
    if (!this.active) return;
    if (!this.line) {
      this.closeT -= dt;
      if (this.closeT <= 0) {
        this.active = false;
        this.layer.classList.remove('gw-on');
        this.speaker = '\u0000';
      }
      return;
    }
    if (!this.typing) return;
    if (this.pause > 0) { this.pause -= dt; return; }
    this.clock += dt * CPS;
    let n = this.count;
    while (this.clock >= 1 && n < this.total) {
      this.clock -= 1;
      const c = this.charAt(n);
      n++;
      if (c !== ' ' && c !== '\n') {
        if (++this.sinceBlip >= BLIP_EVERY) { this.sinceBlip = 0; sfx('talk_mid', 0.94 + Math.random() * 0.12); }
      }
      // breathe at punctuation (not on the final character)
      if (n < this.total) {
        if (c === '.' || c === '!' || c === '?' || c === '\u2026') { this.pause = 0.2; this.clock = 0; break; }
        if (c === ',' || c === ';' || c === ':' || c === '\u2014') { this.pause = 0.09; this.clock = 0; break; }
      }
    }
    this.reveal(n);
    if (n >= this.total) this.finishTyping();
  }
}
