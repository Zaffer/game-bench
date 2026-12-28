import type { Settings } from "./save";

const FILES: Record<string, string> = {
  rifle: "./audio/rifle.wav",
  shotgun: "./audio/shotgun.wav",
  lmg: "./audio/lmg.wav",
  dmr: "./audio/dmr.wav",
  rocket: "./audio/rocket.wav",
  explode: "./audio/explode.mp3",
  reload: "./audio/reload.wav",
  pickup: "./audio/pickup.wav",
  hurt: "./audio/hurt.wav",
  dash: "./audio/dash.wav",
  ui: "./audio/ui.wav",
  back: "./audio/back.wav",
  click: "./audio/click.wav",
  alarm: "./audio/alarm.wav",
  music: "./audio/music.mp3",
  menu: "./audio/menu.mp3",
};

export class AudioBus {
  ctx: AudioContext | null = null;
  buffers = new Map<string, AudioBuffer>();
  musicSrc: AudioBufferSourceNode | null = null;
  musicGain: GainNode | null = null;
  master = 0.8;
  musicVol = 0.45;
  currentMusic = "";
  unlocked = false;

  async unlock() {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state !== "running") await this.ctx.resume();
    this.unlocked = true;
    if (this.buffers.size === 0) await this.loadAll();
  }

  apply(s: Settings) {
    this.master = s.volume;
    this.musicVol = s.music;
    if (this.musicGain) this.musicGain.gain.value = this.musicVol * this.master;
  }

  async loadAll() {
    if (!this.ctx) return;
    await Promise.all(
      Object.entries(FILES).map(async ([k, url]) => {
        try {
          const res = await fetch(url);
          const buf = await res.arrayBuffer();
          this.buffers.set(k, await this.ctx!.decodeAudioData(buf.slice(0)));
        } catch {
          /* missing clip is non-fatal */
        }
      }),
    );
  }

  play(name: string, vol = 1, rate = 1) {
    if (!this.ctx || !this.unlocked) return;
    const buf = this.buffers.get(name);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol * this.master;
    src.connect(g).connect(this.ctx.destination);
    src.start();
  }

  playMusic(name: "music" | "menu") {
    if (!this.ctx || !this.unlocked) return;
    if (this.currentMusic === name && this.musicSrc) return;
    this.stopMusic();
    const buf = this.buffers.get(name);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = this.musicVol * this.master;
    src.connect(g).connect(this.ctx.destination);
    src.start();
    this.musicSrc = src;
    this.musicGain = g;
    this.currentMusic = name;
  }

  stopMusic() {
    try {
      this.musicSrc?.stop();
    } catch {
      /* already stopped */
    }
    this.musicSrc = null;
    this.currentMusic = "";
  }
}
