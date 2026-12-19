// The game's audio engine on its own, for rendering the trailer's soundtrack through an OfflineAudioContext.
import { AudioSys } from '../../src/audio/audio';
(window as any).AudioSys = AudioSys;
/** events: [seconds, method, args][] sorted by time. Returns a 16-bit stereo WAV as base64. */
(window as any).renderTrack = async (total: number, events: [number, string, any[]][], vols: [number, number, number]) => {
  const SR = 48000; const ctx = new OfflineAudioContext(2, Math.ceil(SR * total), SR);
  const a: any = new AudioSys(); a._useContext(ctx); a.setVolumes(vols[0], vols[1], vols[2]);
  let i = 0; const apply = (now: number) => { while (i < events.length && events[i][0] <= now + 1e-4) { const e = events[i++]; try { a[e[1]](...e[2]); } catch { /* skip */ } } };
  apply(0); a._pump(0.15);
  for (let t = 1 / 60; t < total - 0.02; t += 1 / 60) ctx.suspend(t).then(() => { apply(ctx.currentTime); a._pump(ctx.currentTime + 0.15); ctx.resume(); });
  const buf = await ctx.startRendering(); const L = buf.getChannelData(0), R = buf.getChannelData(1), n = buf.length;
  let peak = 0; for (let k = 0; k < n; k++) peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k]));
  const out = new DataView(new ArrayBuffer(44 + n * 4)); const W = (o: number, s: string) => { for (let k = 0; k < s.length; k++) out.setUint8(o + k, s.charCodeAt(k)); };
  W(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); W(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, SR, true); out.setUint32(28, SR * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); W(36, 'data'); out.setUint32(40, n * 4, true);
  const g = peak > 0.98 ? 0.98 / peak : 1;
  for (let k = 0; k < n; k++) { out.setInt16(44 + k * 4, Math.max(-1, Math.min(1, L[k] * g)) * 32767, true); out.setInt16(46 + k * 4, Math.max(-1, Math.min(1, R[k] * g)) * 32767, true); }
  const u8 = new Uint8Array(out.buffer); let s = ''; for (let k = 0; k < u8.length; k += 0x8000) s += String.fromCharCode(...u8.subarray(k, k + 0x8000));
  return { wav: btoa(s), peak, applied: i, stats: a.debugStats?.() };
};
(window as any).READY = true;
