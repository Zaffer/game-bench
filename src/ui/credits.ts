// Scrolling credits (screen id 'credits'). Skippable with confirm / cancel / menu, a click or a tap.
// showCredits() resolves when the roll ends or is skipped; headless (no DOM / no UI) it resolves at once.
import { G } from '../core/game';
import type { UIScreen, UiAction } from '../core/types';
import { CREDITS } from '../story/endings';

export const SCREEN_CREDITS = 'credits';
interface CreditsArg { title?: string; sub?: string; lines?: string[]; done?: () => void }
let registered = false;

function creditsScreen(): UIScreen {
  let roll: HTMLElement | null = null, y = 0, end = 0, finish: (() => void) | null = null, held = 0;
  const close = () => { const f = finish; finish = null; if (f) { G.ui.closeScreen(SCREEN_CREDITS); f(); } };
  return {
    id: SCREEN_CREDITS,
    pauses: true,
    open(host: HTMLElement, arg?: unknown) {
      const a = (arg || {}) as CreditsArg;
      finish = a.done || (() => {});
      host.style.cssText = 'position:absolute;inset:0;display:block;overflow:hidden;background:#0d0b14;pointer-events:auto;cursor:pointer';
      roll = G.ui.el('div');
      roll.style.cssText = 'position:absolute;left:0;right:0;top:100%;text-align:center;will-change:transform;padding:0 1.5rem';
      const add = (text: string, css: string) => { const d = G.ui.el('div', '', text || '\u00a0'); d.style.cssText = css; roll!.appendChild(d); };
      if (a.title) add(a.title, 'font-family:var(--f-label);font-size:2.5rem;letter-spacing:.16em;text-transform:uppercase;color:var(--flame-4,#ffd98a);margin-bottom:.5rem');
      if (a.sub) add(a.sub, 'font-family:var(--f-body);font-size:1.25rem;color:var(--bone-3,#b9b3a4);margin-bottom:5rem');
      const lines = a.lines || CREDITS;
      lines.forEach((t, i) => {
        const head = i === 0 || (i > 0 && lines[i - 1] === '' && lines[i + 1] !== undefined && lines[i + 1] !== '' && i + 1 < lines.length && t !== '' && i < lines.length - 1);
        add(t, i === 0
          ? 'font-family:var(--f-label);font-size:3rem;letter-spacing:.2em;color:var(--bone,#efe6d2);margin-bottom:.5rem'
          : head ? 'font-family:var(--f-label);font-size:1rem;letter-spacing:.14em;text-transform:uppercase;color:var(--brass-3,#c9a55a);margin-top:1.25rem'
            : 'font-family:var(--f-body);font-size:1.375rem;line-height:1.7;color:var(--bone-2,#d8cfba)');
      });
      host.appendChild(roll);
      const hint = G.ui.el('div', '', 'Press any button to skip');
      hint.style.cssText = 'position:absolute;right:1.25rem;bottom:1rem;font-family:var(--f-label);font-size:.75rem;letter-spacing:.1em;color:var(--slate-4,#6f6a80)';
      host.appendChild(hint);
      y = 0; held = 0; end = 0;
      const skip = () => { if (held > 0.6) close(); };
      host.addEventListener('pointerdown', skip);
      return () => { host.removeEventListener('pointerdown', skip); roll = null; };
    },
    onAction(a: UiAction): boolean {
      if (held > 0.6 && (a === 'confirm' || a === 'cancel' || a === 'menu')) close();
      return true;
    },
    update(dt: number) {
      if (!roll) return;
      held += dt;
      const host = roll.parentElement;
      if (!end && host) end = host.clientHeight + roll.scrollHeight + 40;
      y += dt * Math.max(42, (host?.clientHeight || 720) * 0.07);
      roll.style.transform = `translateY(${-Math.round(y)}px)`;
      if (end && y >= end) close();
    },
  };
}

/** Roll the credits under an ending title. Resolves when they finish or are skipped. */
export function showCredits(title?: string, sub?: string): Promise<void> {
  const ui = G.ui as unknown as { registerScreen?: (s: UIScreen) => void; openScreen?: (id: string, arg?: unknown) => void; currentScreen?: () => string | null } | undefined;
  if (typeof document === 'undefined' || !ui?.registerScreen || !ui.openScreen) return Promise.resolve();
  if (!registered) { ui.registerScreen(creditsScreen()); registered = true; }
  return new Promise<void>(resolve => {
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(); } };
    try { ui.openScreen!(SCREEN_CREDITS, { title, sub, done: fin }); } catch { fin(); return; }
    if (ui.currentScreen?.() !== SCREEN_CREDITS) fin();   // UI not ready: never strand the ending
    // hard stop: the story must complete even if the screen is torn down from outside
    const iv = setInterval(() => { if (done) clearInterval(iv); else if (ui.currentScreen?.() !== SCREEN_CREDITS) { clearInterval(iv); fin(); } }, 500);
  });
}
