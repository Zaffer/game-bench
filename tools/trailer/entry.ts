// Capture build of the game for the trailer: the shipped game, plus a log of every call into the audio engine
// (stamped with the video clock) so the soundtrack can be rendered offline, in step with the captured frames.
import { audio } from '../../src/audio/audio';
const W = window as any; W.__vt = -1; W.__alog = [];
for (const m of ['play', 'setMood', 'setIntensity', 'setAmbience'] as const) {
  const orig = (audio as any)[m].bind(audio);
  (audio as any)[m] = (...a: any[]) => { W.__alog.push([W.__vt, m, JSON.parse(JSON.stringify(a))]); return orig(...a); };
}
(audio as any).unlock = () => {};   // no live sound while capturing
import('../../src/main');
