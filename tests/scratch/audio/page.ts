import { Engine, type V } from '../../../src/audio/engine';
import { RECIPES } from '../../../src/audio/sfx';
import { createAudio } from '../../../src/audio/index';
import { SFX } from '../../../src/core/types';
const SR = 44100;
function stats(b: AudioBuffer) {
  let peak = 0, nan = 0, best = 0; const w = Math.floor(SR * 0.05);
  for (let ch = 0; ch < b.numberOfChannels; ch++) {
    const d = b.getChannelData(ch); let acc = 0;
    for (let i = 0; i < d.length; i++) {
      const x = d[i]; if (x !== x) { nan++; continue; }
      const a = Math.abs(x); if (a > peak) peak = a;
      acc += x * x; if (i >= w) acc -= d[i - w] * d[i - w];
      if (acc > best) best = acc;
    }
  }
  return { peak, nan, rms: Math.sqrt(Math.max(0, best) / w) };
}
(window as any).calib = async () => {
  const out: Record<string, any> = {};
  for (const id of Object.keys(RECIPES)) {
    const c = new OfflineAudioContext(1, SR * 4, SR), e = new Engine(c, false);
    const g = c.createGain(); g.connect(c.destination);
    const v: V = { e, t: 0.01, out: g, p: 1, end: 0, srcs: [] };
    RECIPES[id].f(v);
    out[id] = { ...stats(await c.startRendering()), lvl: RECIPES[id].lvl, end: v.end };
  }
  return out;
};
(window as any).check = async () => {
  const res: any = { missing: SFX.filter(id => !RECIPES[id]), music: {}, sfx: [] };
  for (const st of ['title', 'village', 'explore', 'night', 'dungeon', 'combat', 'boss', 'calm', 'cards', 'finale', 'victory']) {
    const c = new OfflineAudioContext(2, SR * 10, SR), a = createAudio(c);
    a.music(st as any); a.intensity(0.9); a.ambience(st === 'night' ? 'night' : st === 'dungeon' ? 'cave' : 'forest'); a._tick(10);
    res.music[st] = stats(await c.startRendering());
  }
  const ids = [...SFX];
  for (let i = 0; i < ids.length; i += 20) {
    const c = new OfflineAudioContext(2, SR * 12, SR), a = createAudio(c);
    ids.slice(i, i + 20).forEach((id, k) => a.play(id, { delay: k * 0.45 }));
    res.sfx.push(stats(await c.startRendering()));
  }
  const c = new OfflineAudioContext(2, SR * 2, SR), a = createAudio(c);
  for (let i = 0; i < 200; i++) a.play(ids[i % ids.length], { x: i % 5, y: 0 });
  a.play('nope'); res.voices = a._voices(); res.burst = stats(await c.startRendering());
  return res;
};
