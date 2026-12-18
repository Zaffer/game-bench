// WRECKLIGHT ambience: looping surf / wind / night chirr / rain beds built from a handful of
// persistent nodes whose params are automated (no node churn), plus rare one-shots (distant
// gulls by day, creaks and drips at night or indoors) made from ordinary Voices.

import { Core, Voice, clamp, rnd } from './core.ts';
import { gullCry, creak, drip } from './sfx.ts';

export interface Ambience { sea: number; wind: number; night: number; indoor: boolean; rain?: number }

// bed levels (linear, at parameter = 1); tuned with tools/test/audio_check.ts
const SURF = 0.046, WIND = 0.11, WHISTLE = 0.1, CHIRR = 0.0033, RAIN = 0.025;

export class Amb {
  on = false;
  /** live one-shot voices */
  readonly voices = new Set<Voice>();
  private sea = 0; private wind = 0; private night = 0; private rain = 0; private indoor = false;
  private dirty = false;
  private nodes: AudioNode[] = [];
  private srcs: AudioScheduledSourceNode[] = [];
  private outdoor!: GainNode; private muffle!: BiquadFilterNode; private local!: GainNode; private far!: BiquadFilterNode;
  private surfLP!: BiquadFilterNode; private waveG!: GainNode; private hissG!: GainNode; private surfLvl!: GainNode;
  private windBP!: BiquadFilterNode; private gustG!: GainNode; private windLvl!: GainNode; private whLvl!: GainNode;
  private chirrLvl!: GainNode; private rainLvl!: GainNode;
  private nextWave = 0; private nextGust = 0; private nextGull = 0; private nextCreak = 0;
  private rm = (v: Voice): void => { this.voices.delete(v); };

  constructor(private core: Core) {}

  set(a: Ambience): void {
    const sea = clamp(+a.sea || 0, 0, 1), wind = clamp(+a.wind || 0, 0, 1), night = clamp(+a.night || 0, 0, 1);
    const rain = clamp(+(a.rain ?? 0) || 0, 0, 1), indoor = !!a.indoor;
    if (Math.abs(sea - this.sea) > 0.004 || Math.abs(wind - this.wind) > 0.004 || Math.abs(night - this.night) > 0.004 ||
        Math.abs(rain - this.rain) > 0.004 || indoor !== this.indoor || !this.on) this.dirty = true;
    this.sea = sea; this.wind = wind; this.night = night; this.rain = rain; this.indoor = indoor;
  }

  private start(now: number): void {
    const core = this.core, ctx = core.ctx;
    const G = (v: number, dest: AudioNode | AudioParam): GainNode => {
      const g = ctx.createGain(); g.gain.value = v; g.connect(dest as AudioNode); this.nodes.push(g); return g;
    };
    const F = (type: BiquadFilterType, f: number, q: number, dest: AudioNode): BiquadFilterNode => {
      const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dest); this.nodes.push(b); return b;
    };
    const N = (kind: 'white' | 'pink' | 'brown', dest: AudioNode, rate = 1): AudioBufferSourceNode => {
      const s = ctx.createBufferSource(); const b = core.noiseBuf(kind);
      s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.connect(dest);
      s.start(now, Math.random() * (b.duration - 0.2));
      this.nodes.push(s); this.srcs.push(s); return s;
    };
    const O = (type: OscillatorType, f: number, dest: AudioNode | AudioParam): OscillatorNode => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest as AudioNode); o.start(now);
      this.nodes.push(o); this.srcs.push(o); return o;
    };

    // everything "outside" goes through the muffle filter; indoor-local sounds bypass it
    this.muffle = F('lowpass', 18000, 0.5, core.ambBus);
    this.outdoor = G(1, this.muffle);
    this.local = G(1, core.ambBus);
    this.far = F('lowpass', 3400, 0.5, this.outdoor);              // distance filter for gulls

    // surf: pink noise body whose level/brightness is swept by each scheduled wave + foam hiss
    this.surfLvl = G(0, this.outdoor);
    this.waveG = G(0.25, this.surfLvl);
    this.surfLP = F('lowpass', 500, 0.6, this.waveG);
    N('pink', this.surfLP);
    N('brown', this.surfLP, 0.9);
    this.hissG = G(0.02, this.surfLvl);
    N('white', F('highpass', 2800, 0.6, this.hissG), 1.1);

    // wind: bandpassed noise with a wandering centre, gusts, and a thin whistle when it blows hard
    this.windLvl = G(0, this.outdoor);
    this.gustG = G(0.6, this.windLvl);
    this.windBP = F('bandpass', 480, 0.7, this.gustG);
    const wsrc = N('pink', this.windBP, 0.8);
    O('sine', 0.11, G(160, this.windBP.frequency));
    this.whLvl = G(0, this.gustG);
    const whBP = F('bandpass', 1150, 14, this.whLvl);
    wsrc.connect(whBP);
    O('sine', 0.07, G(260, whBP.frequency));

    // night chirr: two high sines chopped at ~31 Hz, breathing slowly
    this.chirrLvl = G(0, this.outdoor);
    const breathe = G(0.5, this.chirrLvl);
    O('sine', 0.85, G(0.5, breathe.gain));
    const chop = G(0.5, breathe);
    O('square', 31, G(0.5, chop.gain));
    O('sine', 4350, chop); O('sine', 4720, chop);

    // rain
    this.rainLvl = G(0, this.outdoor);
    N('white', F('highpass', 1500, 0.5, F('lowpass', 8500, 0.5, this.rainLvl)), 0.93);

    this.nextWave = now + 0.2; this.nextGust = now + rnd(2, 5);
    this.nextGull = now + rnd(3, 9); this.nextCreak = now + rnd(3, 8);
    this.on = true;
  }

  pump(now: number, horizon: number): void {
    if (!this.on) {
      if (!this.dirty) return;
      this.start(now);
    }
    if (this.dirty) {
      this.dirty = false;
      const tc = 0.45, sea = this.sea, wind = this.wind;
      this.surfLvl.gain.setTargetAtTime(SURF * (0.25 + 0.75 * sea), now, tc);
      this.windLvl.gain.setTargetAtTime(WIND * Math.pow(wind, 1.3), now, tc);
      this.windBP.frequency.setTargetAtTime(360 + wind * 520, now, tc);
      this.whLvl.gain.setTargetAtTime(WHISTLE * Math.max(0, wind - 0.45) * 1.8, now, tc);
      const nt = clamp((this.night - 0.5) / 0.4, 0, 1);
      this.chirrLvl.gain.setTargetAtTime(CHIRR * nt * (1 - this.rain) * (1 - 0.6 * wind), now, tc);
      this.rainLvl.gain.setTargetAtTime(RAIN * this.rain, now, tc);
      this.muffle.frequency.setTargetAtTime(this.indoor ? 520 : 18000, now, this.indoor ? 0.12 : 0.3);
      this.outdoor.gain.setTargetAtTime(this.indoor ? 0.6 : 1, now, 0.25);
    }
    // waves: each one swells, breaks (foam hiss) and drains; rate and size follow `sea`
    while (this.nextWave < horizon + 0.3) {
      const tw = Math.max(this.nextWave, now), sea = this.sea;
      const period = (10 - 4.5 * sea) * rnd(0.8, 1.2), rise = period * 0.36, fall = period * 0.55;
      const pk = rnd(0.7, 1);
      this.waveG.gain.setTargetAtTime(pk, tw, rise / 3);
      this.waveG.gain.setTargetAtTime(0.22, tw + rise, fall / 3);
      this.surfLP.frequency.setTargetAtTime(900 + 1900 * sea + 500 * pk, tw, rise / 3);
      this.surfLP.frequency.setTargetAtTime(380 + 300 * sea, tw + rise, fall / 4);
      this.hissG.gain.setTargetAtTime(0.5 * pk * (0.3 + 0.7 * sea), tw + rise * 0.85, 0.25);
      this.hissG.gain.setTargetAtTime(0.02, tw + rise + 0.5, fall / 3);
      this.nextWave = tw + period;
    }
    while (this.nextGust < horizon + 0.3) {
      const tg = Math.max(this.nextGust, now), len = rnd(1.2, 2.6);
      this.gustG.gain.setTargetAtTime(rnd(0.75, 1.25), tg, 0.7);
      this.gustG.gain.setTargetAtTime(0.55, tg + len, 1.1);
      this.nextGust = tg + len + rnd(2.5, 7);
    }
    if (now >= this.nextGull) {
      this.nextGull = now + rnd(7, 20);
      if (this.night < 0.4 && !this.indoor && this.rain < 0.6) {
        const v = this.core.voice(this.far, now + 0.05, rnd(0.05, 0.13), rnd(-0.8, 0.8));
        gullCry(v, now + 0.05, rnd(0.85, 1.12));
        v.send(this.core.revAmb, 0.6);
        this.track(v);
      }
    }
    if (now >= this.nextCreak) {
      this.nextCreak = now + rnd(5, 15);
      if (this.night >= 0.5 || this.indoor) {
        const v = this.core.voice(this.local, now + 0.05, 1, rnd(-0.7, 0.7));
        if (Math.random() < 0.6) { v.out.gain.value = rnd(0.04, 0.08); creak(v, now + 0.05, rnd(0.8, 1.3), rnd(0.5, 1.0)); }
        else {
          v.out.gain.value = rnd(0.04, 0.08);
          const p = rnd(0.8, 1.3);
          drip(v, now + 0.05, p);
          if (Math.random() < 0.5) drip(v, now + 0.05 + rnd(0.18, 0.4), p * rnd(0.9, 1.15));
        }
        v.send(this.core.revAmb, 0.5);
        this.track(v);
      }
    }
  }

  private track(v: Voice): void {
    v.onEnd = this.rm;
    this.voices.add(v);
    v.done();
  }

  dispose(): void {
    for (const v of Array.from(this.voices)) v.cleanup();
    for (const s of this.srcs) { try { s.stop(); } catch { /* ignore */ } }
    for (const n of this.nodes) { try { n.disconnect(); } catch { /* ignore */ } }
    this.nodes.length = 0; this.srcs.length = 0; this.on = false;
  }
}
