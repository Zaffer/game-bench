// Boot + main loop. Integrator-owned.
import { G } from './core/game';
import { SIM_DT, type AtlasData } from './core/types';
import { createRenderer, createFx, createView } from './render/index';
import { createInput } from './input/index';
import { createAudio } from './audio/index';
import { createSim } from './sim/index';
import { createUI } from './ui/index';
import { createSave } from './meta/save';
import { initMeta } from './meta/index';
import { initGameSystems } from './game/boot';

async function loadImage(url: string): Promise<HTMLImageElement> {
  const img = new Image(); img.src = url; await img.decode(); return img;
}

async function boot() {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui') as HTMLElement;
  const [atlas, atlasImg] = await Promise.all([
    fetch('./assets/atlas.json').then(r => r.json() as Promise<AtlasData>),
    loadImage('./assets/atlas.png'),
  ]);
  G.atlas = atlas;
  G.save = createSave(); G.settings = G.save.settings;
  G.audio = createAudio(); G.audio.init();
  G.input = createInput(); G.input.init(uiRoot, canvas);
  G.renderer = createRenderer(); G.renderer.init(canvas, atlas, atlasImg);
  G.fx = createFx();
  G.sim = createSim(); G.sim.init();
  G.view = createView(); G.view.init();
  G.ui = createUI(); G.ui.init(uiRoot);
  initGameSystems();   // AI, world, story, items, journal, homestead… (src/game/boot.ts)
  initMeta();   // PWA registration, fullscreen, agent API, visibility handling, extra systems
  G.ui.showTitle();

  let last = performance.now(), acc = 0;
  function frame(now: number) {
    requestAnimationFrame(frame);
    let dtReal = (now - last) / 1000; last = now;
    if (dtReal > 0.1) dtReal = 0.1;
    G.time.realNow = now / 1000;
    G.input.poll();
    G.ui.update(dtReal);
    const stepping = !(G.time.paused || G.ui.blocking) && !agentStepLocked();
    if (stepping) {
      acc += dtReal;
      let n = 0;
      while (acc >= SIM_DT && n < 12) { G.sim.step(); acc -= SIM_DT; n++; }
      if (n === 12) acc = 0;
    } else acc = 0;
    G.fx.update(stepping ? dtReal : 0);
    G.view.render();
    G.audio.update(dtReal);
    G.time.frame++;
  }
  requestAnimationFrame(frame);
}
/** Agent step-lock: when enabled (see meta/agent.ts) the sim advances only through agent.advance(). */
function agentStepLocked(): boolean { return !!(G as any).agentLock; }

boot().catch(e => {
  console.error('[gloamwick] boot failed', e);
  const d = document.createElement('pre'); d.style.cssText = 'color:#f88;padding:2em;white-space:pre-wrap;position:fixed;inset:0;z-index:99;background:#0d0b14';
  d.textContent = 'Gloamwick failed to start:\n' + (e && e.stack || e); document.body.appendChild(d);
});
