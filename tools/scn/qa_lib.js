// Shared helpers for QA scenarios.
export const mk = (page, sleep) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  const ui = async () => (await bp('ui')).map((u) => (u.focused ? '>' : '') + (u.disabled ? '(' + u.text + ')' : u.text).replace(/\s+/g, ' '));
  const foc = () => page.evaluate(() => { const a = document.activeElement; return a ? (a.innerText || a.getAttribute('aria-label') || a.tagName).replace(/\s+/g, ' ').slice(0, 50) : null; });
  // buttons / text blocks that stick out of the viewport or are clipped without a scroll container
  const off = (label) => page.evaluate((label) => {
    const out = []; const W = innerWidth, H = innerHeight;
    const roots = [document.getElementById('ui'), document.getElementById('hud'), document.getElementById('touch'), document.getElementById('toasts')];
    for (const root of roots) for (const e of root.querySelectorAll('button, input, h1, h2, .hud-obj, .hud-comms, .hud-hint, .hud-boss, .hud-scrap, .toast, .panel')) {
      const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
      const sc = e.closest('.scroll'); if (sc && sc !== e) continue;
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push(`${e.tagName}.${e.className}"${(e.innerText || '').slice(0, 24).replace(/\s+/g, ' ')}"[${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}]`);
    }
    return out.length ? label + ' OFFSCREEN: ' + out.slice(0, 8).join(' | ') : '';
  }, label);
  const small = (label, min = 38) => page.evaluate(([label, min]) => {
    const out = []; for (const e of document.querySelectorAll('#ui button, #touch button')) { const r = e.getBoundingClientRect(); if (r.width < 1 || e.classList.contains('dlg-catch')) continue; if (r.height < min || r.width < min) out.push(`"${(e.innerText || '').slice(0, 16).replace(/\s+/g, ' ')}" ${Math.round(r.width)}x${Math.round(r.height)}`); }
    return out.length ? label + ' SMALL: ' + out.slice(0, 12).join(' | ') : '';
  }, [label, min]);
  const loadSave = async (s) => { await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), s); await page.reload(); await sleep(2500); };
  return { bp, ui, foc, off, small, loadSave };
};
