import { Scene, render } from './sdf';
import type { ModelDef } from './registry';
declare const self: Worker;
let modelsP: Promise<ModelDef[]> | null = null;
self.onmessage = async (ev: MessageEvent) => {
  const { id, model, anim } = ev.data as { id: number; model: string; anim: string };
  try {
    modelsP ??= import('./models').then((m) => m.MODELS);
    const MODELS = await modelsP;
    const m = MODELS.find((x) => x.name === model)!;
    const a = m.anims[anim];
    const frames = [];
    for (let d = 0; d < m.dirs; d++) {
      for (let f = 0; f < a.n; f++) {
        const s = new Scene();
        m.build(s, anim, f, a.n, (d * Math.PI * 2) / m.dirs);
        frames.push(render(s, m.opts));
      }
    }
    self.postMessage({ id, frames });
  } catch (e) {
    self.postMessage({ id, error: String((e as Error)?.stack ?? e) });
  }
};
