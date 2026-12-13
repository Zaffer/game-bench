// WebAudio synthesized SFX and a small generative music sequencer.
import { rng } from './util.js';

let ac = null, master = null, sfxBus = null, musBus = null, noiseBuf = null, comp = null;
const vol = { master: 0.8, sfx: 0.8, music: 0.5 };
let camPos = null; // fn -> [x,y]

export function initAudio(getCam) {
  camPos = getCam;
  if (ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) { return; }
  comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master = ac.createGain(); master.gain.value = vol.master;
  sfxBus = ac.createGain(); sfxBus.gain.value = vol.sfx;
  musBus = ac.createGain(); musBus.gain.value = vol.music * 0.5;
  sfxBus.connect(comp); musBus.connect(comp); comp.connect(master); master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function resumeAudio() { if (ac && ac.state === 'suspended') ac.resume(); }
export function setVolumes(m, s, mu) {
  vol.master = m; vol.sfx = s; vol.music = mu;
  if (!ac) return;
  master.gain.value = m; sfxBus.gain.value = s; musBus.gain.value = mu * 0.5;
}

function env(g, t, a, d, peak) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone(type, f0, f1, dur, peak, bus, t = ac.currentTime, a = 0.005, detune = 0) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  if (detune) o.detune.value = detune;
  env(g, t, a, dur, peak);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + a + dur + 0.05);
  return o;
}
function noise(dur, peak, bus, t = ac.currentTime, filt = 'lowpass', f0 = 2000, f1 = 400, q = 1, a = 0.003) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = filt; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = ac.createGain(); env(g, t, a, dur, peak);
  s.connect(f); f.connect(g); g.connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

const last = {};
export function sfx(name, at) {
  if (!ac || ac.state !== 'running') return;
  const now = ac.currentTime;
  if (last[name] && now - last[name] < 0.035) return; // de-dupe
  last[name] = now;
  let v = 1;
  if (at && camPos) { const [cx, cy] = camPos(); const d = Math.hypot(at.x - cx, at.y - cy); v = Math.max(0, 1 - d / 22); if (v <= 0) return; }
  const b = sfxBus, t = now;
  const r = 0.9 + Math.random() * 0.2;
  switch (name) {
    case 'swing': noise(0.09, 0.25 * v, b, t, 'bandpass', 3000 * r, 900, 1.5); break;
    case 'swingHeavy': noise(0.16, 0.35 * v, b, t, 'bandpass', 1800 * r, 400, 1.2); tone('sine', 140, 60, 0.12, 0.2 * v, b, t); break;
    case 'hit': noise(0.07, 0.4 * v, b, t, 'lowpass', 3000, 300); tone('square', 180 * r, 70, 0.06, 0.12 * v, b, t); break;
    case 'hitHeavy': noise(0.14, 0.5 * v, b, t, 'lowpass', 2400, 120); tone('sine', 110 * r, 40, 0.16, 0.4 * v, b, t); break;
    case 'hurt': tone('sawtooth', 300, 90, 0.18, 0.22, b, t); noise(0.12, 0.3, b, t, 'lowpass', 1500, 200); break;
    case 'bow': tone('triangle', 900 * r, 300, 0.08, 0.15 * v, b, t); noise(0.05, 0.15 * v, b, t, 'highpass', 4000, 2000); break;
    case 'cast': tone('sine', 400 * r, 900, 0.15, 0.15 * v, b, t); tone('triangle', 600 * r, 1400, 0.12, 0.08 * v, b, t + 0.03); break;
    case 'fire': noise(0.35, 0.35 * v, b, t, 'lowpass', 1200, 200, 0.7, 0.02); tone('sawtooth', 120, 60, 0.3, 0.08 * v, b, t); break;
    case 'frost': tone('sine', 1800 * r, 2600, 0.2, 0.08 * v, b, t); noise(0.25, 0.2 * v, b, t, 'highpass', 6000, 3000); break;
    case 'freeze': tone('triangle', 2400, 1200, 0.25, 0.12 * v, b, t); tone('sine', 3200, 1800, 0.2, 0.06 * v, b, t + 0.04); break;
    case 'zap': for (let i = 0; i < 3; i++) tone('square', 1200 + Math.random() * 1600, 200, 0.05, 0.08 * v, b, t + i * 0.03); break;
    case 'boom': noise(0.5, 0.6 * v, b, t, 'lowpass', 900, 60, 0.8); tone('sine', 90, 30, 0.45, 0.5 * v, b, t); break;
    case 'shatter': for (let i = 0; i < 5; i++) tone('triangle', 2000 + Math.random() * 3000, 800, 0.08, 0.06 * v, b, t + i * 0.02); noise(0.2, 0.3 * v, b, t, 'highpass', 5000, 2000); break;
    case 'reaction': tone('square', 520, 1040, 0.08, 0.1, b, t); tone('square', 780, 1560, 0.1, 0.08, b, t + 0.05); break;
    case 'stagger': tone('sawtooth', 220, 110, 0.25, 0.2, b, t); tone('square', 440, 220, 0.2, 0.1, b, t + 0.04); break;
    case 'dodge': noise(0.14, 0.22, b, t, 'bandpass', 1200, 3000, 2); break;
    case 'perfect': tone('sine', 880, 1760, 0.3, 0.2, b, t); tone('sine', 1320, 2640, 0.35, 0.12, b, t + 0.05); break;
    case 'step': noise(0.03, 0.05 * v, b, t, 'lowpass', 600, 200); break;
    case 'pickup': tone('square', 880, 880, 0.05, 0.08, b, t); tone('square', 1320, 1320, 0.07, 0.08, b, t + 0.05); break;
    case 'gold': tone('square', 1568, 1568, 0.04, 0.06, b, t); tone('square', 2093, 2093, 0.08, 0.06, b, t + 0.04); break;
    case 'legendary': [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.3, 0.14, b, t + i * 0.07)); break;
    case 'levelup': [392, 523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.18, 0.1, b, t + i * 0.08)); tone('sine', 1047, 1047, 0.8, 0.12, b, t + 0.4); break;
    case 'quest': [523, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.4, 0.15, b, t + i * 0.12)); break;
    case 'ui': tone('square', 660, 660, 0.03, 0.05, b, t); break;
    case 'uiOk': tone('square', 880, 1100, 0.05, 0.06, b, t); break;
    case 'uiBack': tone('square', 500, 380, 0.05, 0.05, b, t); break;
    case 'deny': tone('square', 200, 150, 0.12, 0.1, b, t); break;
    case 'flask': for (let i = 0; i < 4; i++) tone('sine', 500 + i * 120, 600 + i * 150, 0.08, 0.1, b, t + i * 0.05); break;
    case 'flare': tone('sine', 300, 1200, 0.4, 0.25, b, t); noise(0.5, 0.3, b, t, 'bandpass', 800, 4000, 1, 0.05); break;
    case 'die': tone('sawtooth', 300, 40, 1.2, 0.25, b, t); noise(1, 0.3, b, t, 'lowpass', 800, 60); break;
    case 'mobdie': noise(0.2, 0.25 * v, b, t, 'lowpass', 1400, 100); tone('square', 300 * r, 80, 0.15, 0.06 * v, b, t); break;
    case 'roar': tone('sawtooth', 120, 60, 0.9, 0.35, b, t, 0.1); noise(0.9, 0.4, b, t, 'lowpass', 900, 100, 1, 0.1); tone('square', 90, 45, 0.9, 0.15, b, t); break;
    case 'portal': tone('sine', 200, 800, 0.6, 0.15, b, t, 0.1); tone('sine', 300, 1200, 0.6, 0.1, b, t + 0.1, 0.1); break;
    case 'chest': tone('square', 330, 330, 0.06, 0.08, b, t); [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.2, 0.1, b, t + 0.1 + i * 0.06)); break;
    case 'tame': [659, 784, 988, 1319].forEach((f, i) => tone('sine', f, f, 0.25, 0.12, b, t + i * 0.09)); break;
    case 'card': noise(0.06, 0.2, b, t, 'highpass', 3000, 6000); break;
    case 'plant': noise(0.1, 0.15, b, t, 'lowpass', 800, 200); tone('sine', 300, 500, 0.1, 0.06, b, t + 0.05); break;
    case 'build': tone('square', 160, 120, 0.08, 0.12, b, t); noise(0.08, 0.2, b, t, 'lowpass', 1200, 300); break;
    case 'chop': noise(0.06, 0.3 * v, b, t, 'bandpass', 900, 600, 3); tone('triangle', 260, 180, 0.06, 0.1 * v, b, t); break;
    case 'mine': tone('square', 1200 * r, 900, 0.04, 0.08 * v, b, t); noise(0.05, 0.2 * v, b, t, 'highpass', 3000, 2000); break;
    case 'bell': [262, 330, 392].forEach((f) => tone('sine', f, f, 2.2, 0.12, b, t, 0.005)); tone('sine', 523, 523, 1.6, 0.06, b, t); break;
    case 'heart': [392, 494, 587, 784, 988].forEach((f, i) => tone('sine', f, f, 0.9, 0.12, b, t + i * 0.12, 0.02)); break;
  }
}

// ---------------- Music ----------------
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], penta: [0, 2, 4, 7, 9, 12, 14] };
const THEMES = {
  title: { root: 50, scale: 'dorian', bpm: 72, prog: [0, 5, 3, 4], lead: 'triangle', pad: 1, arp: 'sine', drums: 0, seed: 3, density: 0.4 },
  village: { root: 55, scale: 'major', bpm: 86, prog: [0, 3, 4, 0, 5, 3, 1, 4], lead: 'triangle', pad: 1, arp: 'square', drums: 1, seed: 7, density: 0.55 },
  meadow: { root: 57, scale: 'major', bpm: 100, prog: [0, 4, 5, 3], lead: 'square', pad: 1, arp: 'triangle', drums: 1, seed: 11, density: 0.6 },
  forest: { root: 52, scale: 'dorian', bpm: 92, prog: [0, 6, 3, 4], lead: 'triangle', pad: 1, arp: 'square', drums: 1, seed: 13, density: 0.5 },
  fen: { root: 48, scale: 'phryg', bpm: 70, prog: [0, 1, 0, 6], lead: 'sine', pad: 1, arp: 'triangle', drums: 0, seed: 17, density: 0.35 },
  peaks: { root: 50, scale: 'harm', bpm: 122, prog: [0, 5, 4, 4], lead: 'sawtooth', pad: 0, arp: 'square', drums: 2, seed: 19, density: 0.6 },
  gloam: { root: 47, scale: 'phryg', bpm: 66, prog: [0, 1, 5, 4], lead: 'sine', pad: 1, arp: 'triangle', drums: 0, seed: 23, density: 0.3 },
  frost: { root: 59, scale: 'penta', bpm: 80, prog: [0, 3, 4, 2], lead: 'sine', pad: 1, arp: 'triangle', drums: 0, seed: 29, density: 0.45 },
  rift: { root: 45, scale: 'minor', bpm: 112, prog: [0, 5, 6, 4], lead: 'square', pad: 1, arp: 'sawtooth', drums: 2, seed: 31, density: 0.55 },
  boss: { root: 45, scale: 'harm', bpm: 144, prog: [0, 0, 5, 4], lead: 'sawtooth', pad: 0, arp: 'square', drums: 3, seed: 37, density: 0.7 },
  siege: { root: 50, scale: 'minor', bpm: 128, prog: [0, 6, 5, 4], lead: 'square', pad: 1, arp: 'square', drums: 3, seed: 41, density: 0.6 },
  cards: { root: 53, scale: 'dorian', bpm: 84, prog: [1, 4, 0, 5], lead: 'triangle', pad: 1, arp: 'sine', drums: 1, seed: 43, density: 0.4 },
  victory: { root: 55, scale: 'major', bpm: 76, prog: [0, 3, 4, 0, 5, 3, 4, 0], lead: 'triangle', pad: 1, arp: 'triangle', drums: 0, seed: 47, density: 0.5 },
};
let cur = null, nextTheme = null, timer = null, step = 0, nextT = 0, fadeG = null;
export function playMusic(name) {
  if (!ac) return;
  if (cur && cur.name === name) return;
  const th = THEMES[name];
  if (!th) return;
  const old = fadeG;
  if (old) { old.gain.setTargetAtTime(0.0001, ac.currentTime, 0.4); setTimeout(() => old.disconnect(), 2500); }
  fadeG = ac.createGain(); fadeG.gain.value = 0.0001; fadeG.gain.setTargetAtTime(1, ac.currentTime + 0.2, 0.6);
  fadeG.connect(musBus);
  cur = Object.assign({ name }, th, { bus: fadeG, motif: makeMotif(th) });
  step = 0; nextT = ac.currentTime + 0.1;
  if (!timer) timer = setInterval(schedule, 60);
}
export function stopMusic() { if (fadeG) fadeG.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3); cur = null; }
function makeMotif(th) {
  const r = rng(th.seed * 1000 + 1);
  // 2 bars of 8th notes: scale degrees or rest (-99)
  const m = [];
  for (let i = 0; i < 16; i++) m.push(r() < th.density ? Math.floor(r() * 7) - (r() < 0.3 ? 2 : 0) : -99);
  const v = m.map((d) => (d === -99 ? -99 : d + (r() < 0.25 ? 2 : 0)));
  return [m, v];
}
function deg(th, d, oct = 0) {
  const sc = SCALES[th.scale];
  const o = Math.floor(d / sc.length), i = ((d % sc.length) + sc.length) % sc.length;
  return th.root + sc[i] + 12 * (o + oct);
}
function schedule() {
  if (!cur || !ac) return;
  const th = cur, spb = 60 / th.bpm / 2; // 8th note
  while (nextT < ac.currentTime + 0.25) {
    const bar = Math.floor(step / 8), s8 = step % 8;
    const chord = th.prog[bar % th.prog.length];
    const t = nextT, b = th.bus;
    // bass on beats
    if (s8 % 4 === 0) tone('triangle', NOTE(deg(th, chord, -2)), NOTE(deg(th, chord, -2)), spb * 3.5, 0.16, b, t, 0.01);
    // pad at bar start
    if (s8 === 0 && th.pad) for (const k of [0, 2, 4]) { tone('sine', NOTE(deg(th, chord + k, 0)), NOTE(deg(th, chord + k, 0)), spb * 7.5, 0.035, b, t, 0.3, (k - 2) * 4); }
    // arpeggio
    const ap = [0, 2, 4, 7, 4, 2, 0, 2][s8];
    if (th.density > 0.35 || s8 % 2 === 0) tone(th.arp, NOTE(deg(th, chord + ap, 1)), NOTE(deg(th, chord + ap, 1)), spb * 0.8, 0.025, b, t, 0.005);
    // lead motif (alternating variation), skip every 4th phrase for breathing room
    const phrase = Math.floor(bar / 2);
    if (phrase % 4 !== 3) {
      const mot = cur.motif[phrase % 2];
      const d = mot[step % 16];
      if (d !== -99) tone(th.lead, NOTE(deg(th, chord + d, 1)), NOTE(deg(th, chord + d, 1)), spb * 1.6, th.lead === 'sawtooth' ? 0.03 : 0.045, b, t, 0.01);
    }
    // drums
    if (th.drums) {
      if (s8 % 4 === 0) { tone('sine', 120, 40, 0.15, th.drums > 2 ? 0.3 : 0.18, b, t); }
      if (th.drums >= 2 && s8 % 4 === 2) noise(0.1, 0.12, b, t, 'highpass', 1500, 800);
      if (th.drums >= 1 && s8 % 2 === 1) noise(0.03, 0.04, b, t, 'highpass', 8000, 6000);
      if (th.drums >= 3 && (s8 === 3 || s8 === 7)) tone('sine', 160, 60, 0.1, 0.15, b, t);
    }
    nextT += spb; step++;
  }
}
