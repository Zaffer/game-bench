import type { Ev } from "./sim/types";
/**
 * Whoever in Hob has kept hold of an instrument. Everything here is made on the spot, because it has to land on the
 * same beat as the feet: a fiddle, something plucked, a drum with a skin on it, a whistle once people have warmed up.
 */
// Sixteen quavers to a figure: the first eight are the call, and the rest is the answer. 0 holds, -1 rests.
const TUNE: number[][] = [
  [62, 66, 69, 66, 71, 69, 66, 64, 62, 66, 69, 74, 72, 69, 67, 64], [62, 66, 69, 66, 71, 69, 66, 64, 67, 69, 71, 67, 66, 64, 62, 0],
  [74, 0, 74, 76, 78, 76, 74, 71, 72, 0, 72, 74, 76, 74, 72, 69], [74, 76, 78, 74, 76, 72, 69, 72, 71, 69, 67, 64, 62, 0, 62, -1],
];
const CH: Record<string, number[]> = { D: [50, 57, 62, 66], C: [48, 55, 60, 64], G: [43, 55, 59, 62], A: [45, 52, 57, 61] };
const BASS: string[][] = [["D", "D", "D", "C", "D", "D", "C", "C"], ["D", "D", "D", "C", "G", "G", "A", "D"], ["D", "D", "G", "G", "C", "C", "C", "A"], ["D", "D", "C", "A", "G", "A", "D", "D"]];
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export class Band {
  private noise: AudioBuffer; private live = 0;
  constructor(private c: AudioContext, private mu: AudioNode, private fx: AudioNode) { const n = c.sampleRate; this.noise = c.createBuffer(1, n, n); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  private env(out: AudioNode, t: number, a: number, v: number, len: number, rel: number) { const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, Math.max(t + a, t + len)); g.gain.exponentialRampToValueAtTime(0.0001, t + len + rel); g.connect(out); return g; }
  private osc(ty: OscillatorType, f: number, t: number, end: number, to: AudioNode, det = 0) { if (this.live > 90) return null; const o = this.c.createOscillator(); o.type = ty; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(to); o.start(t); o.stop(end); this.live++; o.onended = () => { this.live--; o.disconnect(); }; return o; }
  private hiss(t: number, dur: number, f: number, q: number, v: number, out: AudioNode, ty: BiquadFilterType = "bandpass") { const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), g = this.c.createGain(); s.buffer = this.noise; b.type = ty; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.8, dur + 0.02); s.onended = () => g.disconnect(); }
  fiddle(m: number, t: number, len: number, v: number) {
    const f = hz(m), g = this.env(this.mu, t, 0.018, v, len * 0.82, 0.07), lp = this.c.createBiquadFilter(), pk = this.c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(1500, t); lp.frequency.linearRampToValueAtTime(2700, t + 0.05); lp.Q.value = 0.8; pk.type = "peaking"; pk.frequency.value = 950; pk.gain.value = 7; pk.Q.value = 1.4; lp.connect(pk).connect(g); const e = t + len + 0.1, a = this.osc("sawtooth", f, t, e, lp, -5), b = this.osc("sawtooth", f, t, e, lp, 6);
    // A little scoop up into the note, and a shake on the long ones.
    for (const o of [a, b]) if (o) { o.frequency.setValueAtTime(f * 0.965, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.035); } if (len > 0.3) { const l = this.c.createOscillator(), d = this.c.createGain(); l.frequency.value = 6.1; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(13, t + len * 0.7); l.connect(d); for (const o of [a, b]) if (o) d.connect(o.detune); l.start(t); l.stop(e); }
  }
  pluck(m: number, t: number, v: number, len = 0.22, ty: OscillatorType = "triangle", out = this.mu) { const g = this.env(out, t, 0.004, v, 0.01, len); this.osc(ty, hz(m), t, t + len + 0.05, g); }
  private whistle(m: number, t: number, len: number, v: number) { const g = this.env(this.mu, t, 0.022, v, len * 0.8, 0.06); this.osc("sine", hz(m + 12), t, t + len + 0.1, g); this.osc("triangle", hz(m + 24), t, t + len + 0.1, this.env(this.mu, t, 0.03, v * 0.12, len * 0.6, 0.05)); this.hiss(t, 0.05, hz(m + 12), 6, v * 0.4, this.mu); }
  private drum(t: number, v: number) { const g = this.env(this.mu, t, 0.003, v, 0.02, 0.17), o = this.osc("sine", 128, t, t + 0.26, g); o?.frequency.exponentialRampToValueAtTime(52, t + 0.12); this.hiss(t, 0.03, 500, 0.8, v * 0.5, this.mu); }
  private tap(t: number, v: number) { this.hiss(t, 0.045, 1900, 1.2, v, this.mu); }
  clap(t: number, v: number, out = this.fx) { for (const o of [0, 0.011, 0.023]) this.hiss(t + o, o > 0.02 ? 0.1 : 0.02, 1350, 1.3, v, out); }
  /** One beat, asked for a moment before it is due. */
  beat(e: Ev) {
    const t = this.c.currentTime + Math.max(0.005, e.a ?? 0), b = e.y ?? 0.5, f = e.q ?? 0, k = e.p ?? 0, h = b / 2, last = e.s === "last", all = e.s === "all" || last, v2 = f >= 3, v3 = f >= 7;
    if (k < 0) { const c = CH[k % 2 ? "C" : "D"]!; this.drum(t, 0.5); this.pluck(c[0]! - 12, t, 0.34, 0.3); for (const n of c.slice(1)) this.pluck(n + 12, t + h, 0.07, 0.12, "square"); this.tap(t + h, 0.16); if (k === -1) for (const n of [57, 61, 64]) this.pluck(n + 12, t + h, 0.1, 0.2, "square"); return; }
    if (last && k > 11) return; const row = last ? (k < 8 ? 2 : 3) : f % 4, ph = last ? (k < 8 ? k : k - 4) : k, T = TUNE[row]!, c = CH[BASS[row]![ph % 8]!]!;
    for (let i = 0; i < 2; i++) { const n = T[(ph * 2 + i) % 16]!; if (n < 1) continue; let len = h; for (let j = ph * 2 + i + 1; j < 16 && T[j] === 0; j++) len += h; this.fiddle(n, t + i * h, len, all ? 0.125 : 0.15); if (all && v2) this.whistle(n, t + i * h, len, v3 ? 0.11 : 0.07); }
    this.pluck(c[0]! - 12, t, all ? 0.42 : 0.2, 0.32); this.drum(t, all ? 0.55 : 0.24); if (all) { for (const n of c.slice(1)) { this.pluck(n + 12, t + h, 0.1, 0.13, "square"); if (v3) this.pluck(n + 12, t + h * 1.5, 0.035, 0.08, "square"); } this.tap(t + h, 0.2); if (v2) this.tap(t + h * 1.5, 0.1); if (v3) this.tap(t + h * 0.5, 0.08); } else this.tap(t + h, 0.07);
    if (last && k === 11) for (const n of [62, 66, 69, 74, 78]) this.fiddle(n, t, 1.6, 0.08);
  }
  /** Your own feet, which are louder than anybody else's. */
  step(p: number, run: number, clap: boolean) { const t = this.c.currentTime + 0.002; if (p <= 1) { this.hiss(t, 0.09, 240, 1, p ? 0.55 : 0.16, this.fx); if (p) this.pluck(46, t, 0.2, 0.12, "sawtooth", this.fx); return; } if (clap) this.clap(t, 0.62); else { this.hiss(t, 0.06, 320, 0.9, 0.85, this.fx); this.hiss(t, 0.02, 1500, 1, 0.22, this.fx); } const S = [74, 76, 78, 81, 83, 86, 88, 90], n = S[Math.min(S.length - 1, Math.floor(run / 3))]!; if (p >= 3) { this.pluck(n, t, p === 4 ? 0.15 : 0.08, 0.28, "triangle", this.fx); if (p === 4) this.pluck(n + 12, t + 0.03, 0.05, 0.3, "sine", this.fx); } }
  /** A lot of people, all at once, none of them in tune. */
  cheer(n: number) { const t = this.c.currentTime, v = 0.1 + n * 0.006; for (let i = 0; i < 26; i++) this.clap(t + 0.1 + Math.random() * 3.2, (0.06 + Math.random() * 0.12) * (n / 30)); for (const [f, q] of [[620, 1.6], [1050, 2.2], [1700, 3]] as const) { const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), g = this.c.createGain(); s.buffer = this.noise; s.loop = true; b.type = "bandpass"; b.Q.value = q; b.frequency.setValueAtTime(f * 0.8, t); b.frequency.linearRampToValueAtTime(f * 1.15, t + 0.5); b.frequency.linearRampToValueAtTime(f * 0.85, t + 3.4); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.3); g.gain.setValueAtTime(v, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8); s.connect(b).connect(g).connect(this.fx); s.start(t); s.stop(t + 4); } for (let i = 0; i < 9; i++) { const a = t + 0.15 + Math.random() * 1.6, f = 260 + Math.random() * 420, g = this.env(this.fx, a, 0.05, 0.022, 0.25, 0.3), o = this.osc("sawtooth", f, a, a + 0.65, g); o?.frequency.linearRampToValueAtTime(f * (1.3 + Math.random() * 0.4), a + 0.2); o?.frequency.linearRampToValueAtTime(f * 0.9, a + 0.6); } }
}
