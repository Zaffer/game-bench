// Platform glue: service worker, fullscreen, wake lock, auto-pause + save on hide, install prompt, exit, agent API.
import { G } from '../core/game';
import { NS } from '../core/types';
import { installAgentApi } from './agent';

export { installAgentApi } from './agent';
export { story } from './story';

// ---------- install prompt ----------
interface InstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let deferredInstall: InstallPromptEvent | null = null;
const INSTALL_EVENT = NS + 'installable';       // window CustomEvent fired when canInstall() changes

/** True when the browser has offered an install prompt we can show from a button. */
export function canInstall(): boolean { return deferredInstall !== null; }
/** Show the browser's install dialog (must be called from a user gesture). Resolves true if the player accepted. */
export async function promptInstall(): Promise<boolean> {
  const ev = deferredInstall;
  if (!ev) return false;
  deferredInstall = null;
  try {
    await ev.prompt();
    const choice = await ev.userChoice;
    announceInstallable();
    return choice.outcome === 'accepted';
  } catch { announceInstallable(); return false; }
}
/** True when running as an installed app (standalone / fullscreen display mode). */
export function isInstalled(): boolean {
  try { return matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as any).standalone === true; } catch { return false; }
}
function announceInstallable(): void {
  try { window.dispatchEvent(new CustomEvent(INSTALL_EVENT, { detail: { canInstall: canInstall() } })); } catch { /* ignore */ }
}

// ---------- fullscreen ----------
export function isFullscreen(): boolean { return typeof document !== 'undefined' && !!document.fullscreenElement; }
export function canFullscreen(): boolean { return typeof document !== 'undefined' && !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false; }
/** Enter or leave fullscreen (call from a user gesture). Locks landscape and captures Esc for the pause menu where supported. */
export async function toggleFullscreen(): Promise<boolean> {
  try {
    if (document.fullscreenElement) { await document.exitFullscreen(); return false; }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    try { await (screen.orientation as any)?.lock?.('landscape'); } catch { /* desktop / not allowed: fine */ }
    try { await (navigator as any).keyboard?.lock?.(['Escape']); } catch { /* not supported: Esc simply leaves fullscreen */ }
    return true;
  } catch (e) {
    console.warn('[gloamwick] fullscreen unavailable', e);
    return isFullscreen();
  }
}

// ---------- exit ----------
/** Save and leave for the site root. */
export function exitToSite(): void {
  try { G.save.save(true); } catch { /* ignore */ }
  location.href = '/';
}

// ---------- wake lock (pad-only play does not count as activity, so the screen would dim) ----------
let wakeLock: { release(): Promise<void>; released: boolean; addEventListener(t: string, fn: () => void): void } | null = null;
let wakePending = false;
function playing(): boolean { return !!(G.sim && G.sim.started); }
function syncWakeLock(): void {
  const want = playing() && document.visibilityState === 'visible';
  if (want && !wakeLock && !wakePending) {
    const wl = (navigator as any).wakeLock;
    if (!wl || !wl.request) return;
    wakePending = true;
    wl.request('screen').then((sentinel: NonNullable<typeof wakeLock>) => {
      wakePending = false; wakeLock = sentinel;
      sentinel.addEventListener('release', () => { if (wakeLock === sentinel) wakeLock = null; });
      if (!playing()) syncWakeLock();
    }, () => { wakePending = false; });
  } else if (!want && wakeLock) {
    const w = wakeLock; wakeLock = null;
    w.release().catch(() => undefined);
  }
}

// ---------- visibility: pause + save when hidden ----------
let autoPaused = false;
function onHidden(): void {
  if (!playing()) return;
  if (!G.time.paused) { G.time.paused = true; autoPaused = true; }
  try { G.save.save(true); } catch (e) { console.warn('[gloamwick] save on hide failed', e); }
}
function onVisible(): void {
  if (autoPaused) { autoPaused = false; G.time.paused = false; }
  syncWakeLock();
}

// ---------- service worker ----------
function isLocalhost(): boolean {
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '' || h.endsWith('.localhost');
}
function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const scopeUrl = new URL('./', location.href).href;
  if (G.dev && isLocalhost()) {
    // Dev builds must never be served stale: drop OUR worker for THIS scope and OUR caches, nothing else.
    navigator.serviceWorker.getRegistrations().then(rs => { for (const r of rs) if (r.scope === scopeUrl) r.unregister(); }).catch(() => undefined);
    if ('caches' in window) caches.keys().then(ks => { for (const k of ks) if (k.startsWith(NS)) caches.delete(k); }).catch(() => undefined);
    return;
  }
  const hadController = !!navigator.serviceWorker.controller;
  const go = () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(e => console.warn('[gloamwick] service worker not registered', e));
  };
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
  // A new build took over while we are still on the title screen: reload once so code and assets match.
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded || playing()) return;
    reloaded = true;
    location.reload();
  });
}

let done = false;
export function initMeta(): void {
  if (done) return;
  done = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e as InstallPromptEvent;
    announceInstallable();
  });
  window.addEventListener('appinstalled', () => { deferredInstall = null; announceInstallable(); });

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') onHidden(); else onVisible(); });
  window.addEventListener('pagehide', onHidden);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) { try { (navigator as any).keyboard?.unlock?.(); (screen.orientation as any)?.unlock?.(); } catch { /* ignore */ } }
  });
  // cheap poll: the wake lock follows "a game is running" without the sim having to tell us
  setInterval(syncWakeLock, 2000);

  // A fresh game starts from every section's reset() state.
  try {
    const sim = G.sim as any;
    if (sim && typeof sim.newGame === 'function' && !sim.__metaWrapped) {
      const orig = sim.newGame.bind(sim);
      sim.newGame = () => { try { G.save.resetAll(); } catch (e) { console.error('[gloamwick] reset before new game failed', e); } return orig(); };
      sim.__metaWrapped = true;
    }
  } catch { /* sim not ready: sections simply keep their own defaults */ }

  registerServiceWorker();
  installAgentApi();
}
