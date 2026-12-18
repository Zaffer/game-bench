// WRECKLIGHT audio system — everything is synthesised at runtime with the Web Audio API.
//
//   import { audio } from './audio/audio.ts';
//   audio.unlock();                       // from a user gesture
//   audio.play('hit_flesh', { vol: 0.8, pan: -0.3 });
//   audio.setMood('combat'); audio.setIntensity(0.7);
//   audio.setAmbience({ sea: 0.6, wind: 0.3, night: 0, indoor: false });
//
// Graph: voices -> sfxBus / musicBus / ambBus (+ one shared convolver reverb fed by per-bus
//        sends) -> master gain -> DynamicsCompressor -> makeup trim -> soft-clip -> destination.
// Safe to import and call anywhere: before unlock(), or where AudioContext does not exist
// (Bun tests, workers), every method is a silent no-op.
//
// Files: core.ts (graph, cached noise / plucked-string / reverb buffers, the Voice builder),
//        sfx.ts (72 recipes), sfx_trim.ts (generated per-recipe loudness trims),
//        music.ts (step sequencer + the eight moods), ambience.ts (surf, wind, night, rain).
// Verify with `bun tools/test/audio_check.ts` (renders everything offline in headless Chrome
// and measures it); after editing a recipe run it once with `--calibrate`.

import { Core, Voice, clamp } from './core.ts';
import { SFX } from './sfx.ts';
import { TRIM, DEFAULT_TRIM } from './sfx_trim.ts';
import { Music, type Mood } from './music.ts';
import { Amb, type Ambience } from './ambience.ts';

export type { Mood } from './music.ts';
export type { Ambience } from './ambience.ts';

export const SFX_NAMES: readonly string[] = [
  'swing_light', 'swing_heavy', 'hit_flesh', 'hit_shell', 'hit_metal', 'hit_crit', 'kill', 'parry', 'block', 'dodge',
  'step_sand', 'step_wet', 'step_wood', 'splash', 'wade', 'hurt', 'down', 'revive', 'levelup', 'pickup', 'coin',
  'crate_open', 'equip', 'ui_move', 'ui_ok', 'ui_back', 'ui_error', 'flask', 'bell', 'beacon_light', 'fire_whoosh',
  'explode', 'zap', 'net', 'flare', 'gun_shot', 'gun_reload', 'harpoon_hit', 'ballista', 'crab_click', 'gull_cry',
  'spit', 'eel_hiss', 'jelly_pop', 'roar', 'wearer_moan', 'lure_hum', 'door', 'card_place', 'card_flip', 'card_win',
  'card_lose', 'fish_cast', 'fish_bite', 'fish_reel', 'fish_catch', 'build', 'plant', 'harvest', 'eat', 'pet_happy',
  'whistle', 'shanty', 'story_sting', 'quest', 'chapter_complete', 'wave_warn', 'break_wood', 'break_shell', 'charge',
  'stagger', 'tide_turn',
];

const MAX_SFX_VOICES = 20;
const RATE_LIMIT_S = 0.03;
const LOOKAHEAD_S = 0.14;
const TICK_MS = 25;
const CLASS_WEIGHT = [0.5, 1, 1.6];

export interface AudioDebugStats {
  ready: boolean; state: string; time: number;
  /** voices built / finished since the context was attached, and currently alive */
  created: number; ended: number; active: number;
  /** AudioNodes owned by live voices */
  nodes: number;
  sfxVoices: number; musicVoices: number; ambVoices: number; tracks: number;
  /** plays skipped by the per-name rate limit / voices cut by the polyphony cap */
  limited: number; stolen: number;
  /** exceptions swallowed inside play() / the scheduler */
  errors: number; lastError: string;
  mood: Mood; intensity: number;
}

export class AudioSys {
  /** true once the context is running */
  ready = false;

  private core: Core | null = null;
  private music: Music | null = null;
  private amb: Amb | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private manual = false;                 // injected OfflineAudioContext: the test pumps the clock
  private paused = false;                 // suspend() was called by the game
  private lastTick = 0;
  private vMaster = 0.9; private vMusic = 0.7; private vSfx = 1;
  private mood: Mood = 'none';
  private intensity = 0;
  private ambience: Ambience = { sea: 0, wind: 0, night: 0, indoor: false, rain: 0 };
  private ambSet = false;
  private sfxVoices: Voice[] = [];
  private lastPlay = new Map<string, number>();
  private limited = 0; private stolen = 0; private errors = 0; private lastError = '';

  private onSfxEnd = (v: Voice): void => {
    const i = this.sfxVoices.indexOf(v);
    if (i >= 0) this.sfxVoices.splice(i, 1);
  };
  private onState = (): void => {
    const c = this.core;
    if (!c) return;
    this.ready = this.manual || c.ctx.state === 'running';
    if (this.ready && !this.manual) this.startTimer(); else this.stopTimer();
  };
  private tick = (): void => {
    const c = this.core;
    if (!c || !this.ready) return;
    const now = c.ctx.currentTime;
    // A throttled timer (background tab) gets a longer horizon so the music does not starve.
    const gap = now - this.lastTick;
    this.lastTick = now;
    this._pump(now + (gap > 0.25 ? Math.min(2, gap + 0.3) : LOOKAHEAD_S));
  };

  /** Call from a user gesture. Creates / resumes the AudioContext. Safe to call repeatedly. */
  unlock(): void {
    try {
      if (!this.core) {
        const g = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const AC = g.AudioContext || g.webkitAudioContext;
        if (typeof AC !== 'function') return;
        let ctx: AudioContext;
        try { ctx = new AC({ latencyHint: 'interactive' }); } catch { ctx = new AC(); }
        this.attach(ctx, false);
        // iOS Safari only unlocks once a source has been started inside the gesture
        try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(); } catch { /* ignore */ }
      }
      const ctx = this.core!.ctx as AudioContext;
      if (!this.manual && !this.paused && ctx.state !== 'running' && typeof ctx.resume === 'function') {
        ctx.resume().then(this.onState, () => { /* still locked; try again on the next gesture */ });
      }
      this.onState();
    } catch (e) { this.fail(e); }
  }

  /** One-shot SFX. Unknown names are ignored; never throws. */
  play(name: string, o?: { vol?: number; pitch?: number; pan?: number }): void {
    const c = this.core;
    if (!c || !this.ready) return;
    try {
      const r = SFX[name];
      if (!r || this.vSfx <= 0) return;
      const now = c.ctx.currentTime;
      const last = this.lastPlay.get(name);
      if (last !== undefined && now - last < RATE_LIMIT_S && now >= last) { this.limited++; return; }
      const vol = o && typeof o.vol === 'number' && o.vol === o.vol ? clamp(o.vol, 0, 2) : 1;
      if (!(vol > 0.001)) return;
      this.lastPlay.set(name, now);
      if (this.sfxVoices.length >= MAX_SFX_VOICES) this.steal(now);
      const pitch = clamp(o && o.pitch !== undefined ? +o.pitch || 1 : 1, 0.25, 4);
      const vary = r.vary ?? 0.05;
      const v = c.voice(c.sfxBus, now, vol * (TRIM[name] ?? DEFAULT_TRIM), o && o.pan ? +o.pan || 0 : 0);
      v.name = name; v.prio = (r.prio ?? 1) * CLASS_WEIGHT[r.c] * vol;
      v.onEnd = this.onSfxEnd;
      this.sfxVoices.push(v);
      try {
        r.f(v, now, pitch * (1 + (Math.random() * 2 - 1) * vary));
        if (r.rev) v.send(c.revSfx, r.rev);
      } catch (e) { this.fail(e); }
      v.done();
    } catch (e) { this.fail(e); }
  }

  /** Crossfades to another mood (~1.5 s). Same mood = no-op. */
  setMood(m: Mood): void {
    if (m === this.mood) return;
    this.mood = m;
    try { if (this.music && this.core) this.music.setMood(m, this.core.ctx.currentTime); } catch (e) { this.fail(e); }
  }

  /** 0..1 layer intensity inside the current mood. Cheap; call as often as you like. */
  setIntensity(x: number): void {
    this.intensity = clamp(+x || 0, 0, 1);
    if (this.music) this.music.intensity = this.intensity;
  }

  /** Looping ambience targets (each 0..1). Cheap; values are smoothed on the audio thread. */
  setAmbience(a: Ambience): void {
    if (!a) return;
    const d = this.ambience;
    d.sea = a.sea; d.wind = a.wind; d.night = a.night; d.indoor = a.indoor; d.rain = a.rain ?? 0;
    this.ambSet = true;
    if (this.amb) this.amb.set(d);
  }

  setVolumes(master: number, music: number, sfx: number): void {
    this.vMaster = clamp(+master || 0, 0, 1); this.vMusic = clamp(+music || 0, 0, 1); this.vSfx = clamp(+sfx || 0, 0, 1);
    this.applyVolumes(0.03);
  }

  /** Page hidden. */
  suspend(): void {
    this.paused = true;
    this.stopTimer();
    try {
      const ctx = this.core?.ctx as AudioContext | undefined;
      if (ctx && !this.manual && typeof ctx.suspend === 'function' && ctx.state === 'running') ctx.suspend().then(this.onState, () => {});
    } catch (e) { this.fail(e); }
  }

  /** Page visible again. */
  resume(): void {
    this.paused = false;
    try {
      const ctx = this.core?.ctx as AudioContext | undefined;
      if (ctx && !this.manual && typeof ctx.resume === 'function' && ctx.state !== 'running') ctx.resume().then(this.onState, () => {});
      this.onState();
    } catch (e) { this.fail(e); }
  }

  // ---------------------------------------------------------------- test / debug hooks

  /**
   * Use a caller-supplied context (tests). With an OfflineAudioContext no timer runs: drive
   * the sequencers with `_pump(horizon)` from `ctx.suspend(t)` callbacks.
   */
  _useContext(ctx: BaseAudioContext): void {
    try { this.attach(ctx, typeof (ctx as OfflineAudioContext).startRendering === 'function'); this.onState(); }
    catch (e) { this.fail(e); }
  }

  /** Schedule music and ambience events up to `horizon` (context time). */
  _pump(horizon?: number): void {
    const c = this.core;
    if (!c) return;
    try {
      const now = c.ctx.currentTime, h = horizon ?? now + LOOKAHEAD_S;
      if (this.music) this.music.pump(now, h);
      if (this.amb) this.amb.pump(now, h);
    } catch (e) { this.fail(e); }
  }

  /** Final node before the destination (connect an AnalyserNode to it in tests). */
  _outputNode(): AudioNode | null { return this.core ? this.core.out : null; }

  debugStats(): AudioDebugStats {
    const c = this.core, m = this.music ? this.music.stats() : { tracks: 0, voices: 0, errors: 0 };
    return {
      ready: this.ready, state: c ? c.ctx.state : 'none', time: c ? c.ctx.currentTime : 0,
      created: c ? c.stats.created : 0, ended: c ? c.stats.ended : 0, active: c ? c.stats.created - c.stats.ended : 0,
      nodes: c ? c.stats.nodes : 0,
      sfxVoices: this.sfxVoices.length, musicVoices: m.voices, ambVoices: this.amb ? this.amb.voices.size : 0, tracks: m.tracks,
      limited: this.limited, stolen: this.stolen, errors: this.errors + m.errors, lastError: this.lastError,
      mood: this.mood, intensity: this.intensity,
    };
  }

  // ---------------------------------------------------------------- internals

  private attach(ctx: BaseAudioContext, manual: boolean): void {
    this.detach();
    this.manual = manual;
    const core = this.core = new Core(ctx);
    this.music = new Music(core);
    this.music.intensity = this.intensity;
    this.amb = new Amb(core);
    this.applyVolumes(0);
    if (this.mood !== 'none') this.music.setMood(this.mood, ctx.currentTime);
    if (this.ambSet) this.amb.set(this.ambience);
    if (!manual && typeof ctx.addEventListener === 'function') ctx.addEventListener('statechange', this.onState);
  }

  private detach(): void {
    this.stopTimer();
    const c = this.core;
    if (!c) return;
    try { c.ctx.removeEventListener('statechange', this.onState); } catch { /* ignore */ }
    for (const v of this.sfxVoices.slice()) v.cleanup();
    this.sfxVoices.length = 0;
    this.music?.dispose(); this.amb?.dispose(); c.dispose();
    this.core = null; this.music = null; this.amb = null; this.ready = false;
    this.lastPlay.clear();
  }

  private applyVolumes(tc: number): void {
    const c = this.core;
    if (!c) return;
    const t = c.ctx.currentTime;
    const set = (p: AudioParam, v: number): void => { if (tc > 0) p.setTargetAtTime(v, t, tc); else p.value = v; };
    set(c.master.gain, this.vMaster);
    set(c.musicBus.gain, this.vMusic); set(c.revMusic.gain, this.vMusic);
    set(c.sfxBus.gain, this.vSfx); set(c.revSfx.gain, this.vSfx);
    set(c.ambBus.gain, this.vSfx); set(c.revAmb.gain, this.vSfx);          // ambience rides the SFX slider
  }

  /** Polyphony cap: cut the voice that matters least (quiet, low priority, mostly played out). */
  private steal(now: number): void {
    const vs = this.sfxVoices;
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i];
      const left = v.dur > 0 ? clamp(1 - (now - v.t0) / v.dur, 0.02, 1) : 0.02;
      const score = v.prio * left;
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (best < 0) return;
    const v = vs[best];
    vs.splice(best, 1);
    v.onEnd = null;
    v.kill(now);
    this.stolen++;
  }

  private startTimer(): void {
    if (this.timer !== null || this.manual || this.paused || typeof setInterval !== 'function') return;
    this.lastTick = this.core ? this.core.ctx.currentTime : 0;
    this.timer = setInterval(this.tick, TICK_MS);
    this.tick();
  }
  private stopTimer(): void {
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
  }
  private fail(e: unknown): void {
    this.errors++;
    this.lastError = e instanceof Error ? e.message : String(e);
  }
}

/** The game's singleton. */
export const audio: AudioSys = new AudioSys();
