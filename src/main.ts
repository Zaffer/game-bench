import { Renderer } from "./render/renderer";
import { View } from "./render/view";
import { buildVale } from "./sim/map";
import { Game } from "./sim/game";
import { dare } from "./sim/account";
import { Actor, B, Cmd, Ev, noCmd } from "./sim/types";
import { HEROES } from "./sim/data";
import { clamp, dist, hyp } from "./core/math";
import { Dev, Input } from "./input";
import { UI } from "./ui/ui";
import { Busts } from "./ui/busts";
import { Audio } from "./audio";
import { Net } from "./net";
import { installAgent } from "./agent";
import { nth } from "./sim/winter";
import { installDev } from "./dev";
declare const DEV: boolean;
declare const VERSION: string;

export interface Settings { master: number; music: number; sfx: number; shake: number; ui: number; quality: number; rumble: number; bars: boolean; hints: boolean; seen: Record<string, number>; keys: Record<string, string>; ease: number; fixq?: boolean; lefty?: boolean; tsize?: number; cap?: number; smooth?: boolean }
const DEF: Settings = { master: 0.8, music: 0.7, sfx: 0.9, shake: 1, ui: 1, quality: 2, rumble: 1, bars: true, hints: true, seen: {}, keys: {}, ease: 1 };
const KEY = "coalbearers:";
const store = { get<T>(k: string): T | null { try { const s = localStorage.getItem(KEY + k); return s ? (JSON.parse(s) as T) : null; } catch { return null; } }, set(k: string, v: unknown) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* private mode: play on without */ } }, del(k: string) { try { localStorage.removeItem(KEY + k); } catch { /* nothing to do */ } } };
type Save = ReturnType<Game["story"]["save"]>;
/** What was kept, if it can be read. A damaged one counts as none, rather than a door that will not open. */
const saved = (): Save | null => { const s = store.get<Save>("save"); return s && typeof s.flags === "object" && s.flags && Array.isArray(s.players) && s.players.length && s.players.every((p) => HEROES.some((h) => h.id === p?.hero)) ? s : null; };
export interface Seat { dev: string; p: Actor }

export class App {
  set: Settings = { ...DEF, ...store.get<Settings>("settings") }; input = new Input(this.set.keys); view: View; busts: Busts; ui: UI; audio: Audio; net: Net; game: Game | null = null; state: "title" | "play" = "title"; seats: Seat[] = []; roster: Save["players"] = []; private last = performance.now(); private held = new Map<string, number>(); private idle: Game; private saveT = 0; perf = { ms: 0, n: 0, worst: 0, fps: 60 }; private titleT = 0; speed = 1; agentPause = false; agentCmds: Record<number, () => Cmd> = {}; busyT = 0; onFrame: ((dt: number, evs: Ev[]) => void)[] = [];
  constructor() {
    const r = new Renderer(document.getElementById("view") as HTMLCanvasElement); this.idle = this.backdrop(); this.view = new View(r, this.idle); this.busts = new Busts(r, this.view); this.audio = new Audio(this); this.view.onStep = (a, s, i) => this.audio.step(a, s, i); this.view.onGlint = (a, u) => this.audio.glint(a, u); this.net = new Net(this); this.ui = new UI(this); this.applySettings();
    this.input.onDev = (d) => { if (this.state === "play") this.ui.touchUI(d.kind === "touch"); document.body.dataset.dev = d.kind; for (const p of this.ui.panels) p.root.dataset.dev = d.kind; }; this.input.onFound = (id) => { if (this.state === "play" && this.seats.length && this.seats.length < 4 && this.seatOf(id) < 0 && !this.game?.client && this.input.last.kind !== "touch") this.ui.toast("Another pad. Press its bottom button to sit down and join in."); }; this.input.onLost = (id) => { if (this.state === "play" && this.seats.some((s) => s.dev === id)) { const T = `${this.seats[this.seatOf(id)]!.p.pl!.name}'s pad has gone quiet. Wake it up, or carry on with something else.`; if (!this.ui.pausing) this.ui.pause(id, T); else this.ui.toast(T); } };
    window.addEventListener("resize", () => { r.resize(); this.ui.resize(); }); document.addEventListener("visibilitychange", () => { if (document.hidden) this.save(); this.audio.mute(); this.last = performance.now(); }); window.addEventListener("pagehide", () => this.save());
    document.body.dataset.dev = this.input.last.kind; this.ui.title(); this.camTitle(); requestAnimationFrame(this.tick);
  }
  private backdrop() { const g = new Game(buildVale(), 3); g.noSpawn = true; g.clock = 17.9; g.flags.stopclock = 1; g.story.begin(); return g; }
  private camTitle() { this.view.cam.free = { x: 122, z: 143, zoom: 1 }; this.view.cam.snap = true; this.view.locals = []; }
  sound(n: string) { this.audio.ui(n); } mute() {} voice(w: string, t: string) { this.audio.voice(w, t); }
  /** What somebody was holding when they went home. It is theirs, and does not start driving whoever stayed. */ private gone = new Set<string>();
  seatOf(dev: string) { if (this.seats.length <= 1) return this.seats.length && !this.gone.has(dev) ? 0 : -1; return this.seats.findIndex((s) => s.dev === dev); }
  seatDev(i: number): Dev | undefined { if (this.seats.length > 1) return this.input.dev(this.seats[i]!.dev); if (!this.gone.has(this.input.last.id)) return this.input.last; const own = this.input.dev(this.seats[0]?.dev ?? ""); if (!own) this.gone.clear(); return own ?? this.input.last; }
  /** Who was carrying it, and how far they had got. */
  savedSong(): number { const F = saved()?.flags as Record<string, number> | undefined; return F?.end_home ? F.song ?? 0 : 0; }
  /** Something Pip would like to see tried. */
  savedDare(): string { const s = saved() as any; if (!s) return ""; try { return dare(s.flags ?? {}, s.acct ?? {}, (Object.values(s.players ?? {}) as any[]).map((p) => p.hero ?? p.h ?? p[0]), Math.floor((s.time ?? 0) / 97)); } catch { return ""; } }
  savedLine(): string { const s = saved(); if (!s) return ""; try { const F = s.flags as Record<string, number>, L = Object.values(s.players as any) as any[], N = L.map((p) => { const h = p.hero ?? p.h ?? p[0]; return p.name ?? HEROES.find((q) => q.id === h)?.name.split(" ")[h === "cob" ? 1 : 0]; }).filter(Boolean), m = Math.round((s.time ?? 0) / 60), n = Array.isArray(s.lit) ? s.lit.filter((h: string) => h !== "great").length : 0, w = F.wn ?? 0, k = F.winters ?? 0, fires = `${n || "no"} ${n === 1 ? "hearth" : "hearths"} lit`; return `${N.length > 1 ? N.slice(0, -1).join(", ") + " and " + N[N.length - 1] : N[0] ?? "Somebody"}. ${w ? `The ${nth(w)} winter, ${fires}` : F.ended ? (k ? `Summer, ${k} more ${k > 1 ? "winters" : "winter"} behind you` : "The first summer in eleven years") : `The eleventh winter, ${fires}`}. ${m < 90 ? m + " minutes" : Math.floor(m / 60) + " h " + (m % 60) + " min"} on the road.`; } catch { return ""; } }
  hasSave() { return !!saved(); }
  saveSettings() { store.set("settings", this.set); }
  applySettings() { const s = this.set, v = this.view; v.shakeK = s.shake; v.bars = s.bars; v.r.look(!!s.smooth, s.quality); v.weather = s.quality === 0 ? 0.4 : 1; v.parts.budget = [0.45, 0.8, 1][s.quality]!; this.input.rumble = s.rumble; this.audio.vol(s.master, s.music, s.sfx); this.ui?.resize(); this.saveSettings(); }
  fullscreen() { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).then(() => (screen.orientation as any)?.lock?.("landscape").catch(() => {})).catch(() => {}); }
  exit() { this.save(); location.href = "/"; }
  /** Nobody goes home without hearing how they did, if there is anything to tell. */
  goodnight(then: () => void) { const g = this.game, A = g?.story.acct; if (this.state !== "play" || !g || !A || (A.now.t ?? 0) < 240 || A.lines(g).length < 2) { then(); return; } this.save(); this.ui.list(false, then); }

  /* ---- starting, joining, leaving ---- */
  private boot(devs: string[]) { const g = (this.game = new Game(buildVale(), (Math.random() * 1e9) | 0)); this.seats = []; this.state = "play"; this.view.g = g; this.view.cam.free = null; this.ui.closeAll(); void devs; return g; }
  newGame(heroes: string[], devs: string[], intro = true, ease: number[] = []) {
    this.fade(() => { const g = this.boot(devs); this.roster = []; heroes.forEach((h, i) => { const p = g.addPlayer(h, i); p.pl!.ease = ease[i] ?? this.set.ease; this.seats.push({ dev: devs[i]!, p }); }); g.story.begin(); this.enter(); if (intro) this.ui.intro(() => { /* the last shot ends where play begins */ }); this.save(); });
  }
  resume(who?: { dev: string; i: number }[]) { const s = saved(); if (!s) return; if (!who && s.players.length > 1) { this.ui.sit(s.players, (w) => this.resume(w)); return; } const W = who ?? [{ dev: this.input.last.id, i: 0 }]; this.fade(() => { const g = this.boot([]); g.story.load(s); this.roster = s.players; const h = g.map.hearths.find((q) => q.id === s.last) ?? g.map.hearths[0]!; W.forEach(({ dev, i }, k) => { const a = s.players[i]!, p = g.addPlayer(a.hero, k, a.name); g.story.applyPlayer(p, a); const q = g.solid(h.x + 1.5 - k * 1.7, h.z + 2.6 + (k > 1 ? 1.4 : 0)); p.x = q.x; p.z = q.z; this.seats.push({ dev, p }); }); const p = this.seats[0]!.p; g.story.begin(); if (g.story.dog) { g.story.dog.x = p.x - 1.5; g.story.dog.z = p.z + 0.5; } this.enter(); }); }
  private enter() { this.view.setMap(); this.view.locals = this.seats.map((s) => s.p); this.ui.startHud(); this.saveT = 60; }
  fade(f: () => void) { const e = this.ui.fade; e.style.opacity = "1"; this.busyT = 0.5; setTimeout(() => { f(); this.last = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => { e.style.opacity = "0"; this.busyT = 0; })); }, 330); }
  /** Another pair of hands. They bring back whoever they were last time. */
  askJoin(dev: string) { if (this.game?.client || this.game!.players.length >= 4 || this.seats.length >= 4 || this.ui.any("select")) return; if (this.seats.length === 1 && this.seats[0]!.dev === dev) return; const taken = this.seats.map((s) => HEROES.findIndex((h) => h.id === s.p.pl!.hero)); this.ui.select("join", (h, _d, w) => { this.joinHero(h[0]!, dev, undefined, w?.[0]); }, dev, taken); }
  /** How hard this one had chosen to have it, last time they were here. */
  easeOf(hero: string) { return this.roster.find((q) => q.hero === hero)?.ease; }
  joinHero(hero: string, dev: string, remote?: string, ease?: number) {
    this.gone.delete(dev);
    const g = this.game!, a = this.seats[0]!.p; let slot = 0; while (g.players.some((p) => p.pl!.slot === slot)) slot++; const p = g.addPlayer(hero, slot); const old = this.roster.find((q) => q.hero === hero); const m = a.pl!, l = p.pl!; if (old) g.story.applyPlayer(p, old); else { l.workings = [...new Set([...l.workings, ...m.workings])]; for (const t in m.tools) l.tools[t] = Math.max(l.tools[t] ?? 0, 1); const best = Math.max(...Object.values(m.tools)); l.tools[l.tool] = Math.max(l.tools[l.tool] ?? 1, best); l.coats = [...new Set([...l.coats, ...m.coats])]; l.fitBag = [...m.fitBag, ...m.fits]; l.ease = this.set.ease; } if (ease !== undefined) l.ease = ease;
    const q = g.solid(a.x + 1.2, a.z + 0.4); p.x = q.x; p.z = q.z; p.inv = 2; if (l.tempers.length < m.tempers.length && !l.pick) g.story.offer(p); if (remote) l.remote = remote; else { this.seats.push({ dev, p }); this.view.locals = this.seats.map((s) => s.p); this.ui.startHud(); } g.ev("join", p.x, p.z, { id: p.id }); this.sound("join"); this.ui.toast(`${l.name} is here.`); return p;
  }
  /* ---- walking with someone far away ---- */
  /** My own bearer, as they stand in my own winter. */
  mine(hero: string) { const s = saved()?.players.find((q) => q.hero === hero); return s ?? null; }
  bringHome(p: Actor) { const s = saved(), i = s?.players.findIndex((q) => q.hero === p.pl!.hero) ?? -1; if (!s || i < 0) return; const l = p.pl!, o = s.players[i]!; Object.assign(o, { tool: l.tool, tools: l.tools, coat: l.coat, coats: l.coats, w: l.w, workings: l.workings, tempers: l.tempers, fits: l.fits, fitBag: l.fitBag, pick: l.pick }); store.set("save", s); }
  enterNet(g: Game) { this.fade(() => { this.game = g; this.seats = []; this.state = "play"; this.view.g = g; this.view.cam.free = null; this.ui.closeAll(); this.view.setMap(); this.net.first = true; this.net.ready(); }); }
  seatNet(p: Actor) { this.seats = [{ dev: this.input.last.id, p }]; this.view.locals = [p]; this.view.cam.snap = true; this.ui.startHud(); this.ui.toast("You have found them."); }
  dropSeat(i: number) { const s = this.seats[i]; if (!s || this.seats.length < 2) return; this.keep(s.p); if (s.p.pl!.carryEgg) this.game!.story.dropEgg(s.p); this.game!.removePlayer(s.p); this.seats.splice(i, 1); if (this.seats.length === 1) this.gone.add(s.dev); this.view.locals = this.seats.map((q) => q.p); this.ui.startHud(); this.ui.toast(`${s.p.pl!.name} heads home. The fire will keep.`); this.save(); }
  /** Remember a bearer who has left, for when they come back. */
  keep(p: Actor) { const s = this.game!.story.save().players.find((q) => q.slot === p.pl!.slot); if (s) { this.roster = this.roster.filter((q) => q.hero !== s.hero); this.roster.push(s); } }
  toTitle() { this.gone.clear(); this.save(); this.net.leave(); this.fade(() => { this.game = null; this.seats = []; this.state = "title"; this.idle = this.backdrop(); this.view.g = this.idle; this.view.setMap(); this.camTitle(); this.ui.touchUI(false); this.ui.title(); }); }
  save() { const g = this.game; if (!g || this.state !== "play" || g.client || g.story.prologue || !g.flags.begun || g.duel?.on) return; const s = g.story.save(); for (const r of this.roster) if (!s.players.some((p) => p.hero === r.hero)) s.players.push(r); store.set("save", s); this.saveT = 45; }
  act(p: Actor, act: string, arg = "") { if (act === "travel") { if (this.game!.players.filter((q) => !q.pl!.away).length > 1) { this.game!.story.hooks.travel = (id) => this.travel(id); this.game!.story.askTrip(p, arg); } else this.travel(arg); return; } if (this.net.on && !this.net.host) this.net.send(act, arg); else this.game!.story.ui(p, act, arg); }
  canTravel(p: Actor) { const g = this.game!; return g.mapId === "vale" && !g.client && !g.story.boss && !(g.story.egg && !g.flags.egg_home) && !g.story.siege && !g.duel?.on && g.map.hearths.some((h) => h.lit && dist(h.x, h.z, p.x, p.z) < 7); }
  private darkT = 0;
  private travel(id: string) { const g = this.game!, h = g.map.hearths.find((q) => q.id === id); if (!h?.lit) return; this.sound("travel"); this.fade(() => { g.story.lastHearth = id; g.players.forEach((p, i) => { const q = g.solid(h.x + Math.sin(i * 1.3 + 0.4) * 2.7, h.z + Math.cos(i * 1.3 + 0.4) * 2.7); p.x = q.x; p.z = q.z; p.y = g.map.height(q.x, q.z); }); const d = g.story.dog; if (d) { d.x = h.x + 2; d.z = h.z + 2.4; } g.clock = (g.clock + 1) % 24; this.view.cam.snap = true; this.save(); }); }

  /* ---- the loop ---- */
  private nav() {
    const kb = this.input.latched, ui = this.ui; if (kb.has("Mouse0") && ui.dlgOk("kb")) this.eat("kb"); for (const { dev, n } of this.input.takeNav()) {
      if (ui.arm) { if (n === "start" && this.seatOf(dev) >= 0) ui.pause(dev); continue; } if (ui.handle(dev, n)) { this.eat(dev); continue; } if (this.state !== "play" || this.busyT > 0) continue; const s = this.seatOf(dev);
      if (n === "ok" && dev.startsWith("pad") && (s < 0 || (this.seats.length === 1 && this.seats[0]!.dev !== dev && this.other(dev)))) { this.askJoin(dev); this.eat(dev); } else if (n === "start" || (n === "back" && dev === "kb")) { if (s < 0) this.askJoin(dev); else ui.pause(dev); this.eat(dev); } else if (this.game?.story.cards && ["map", "alt", "left"].includes(n)) {} else if (n === "map" && s >= 0) { ui.book(s, 0); this.eat(dev); } else if (n === "alt" && dev === "kb" && s >= 0) { ui.book(s, 1); this.eat(dev); } else if (n === "left" && dev.startsWith("pad") && s >= 0 && navigator.getGamepads()[+dev.slice(3)]?.buttons[14]?.pressed) { ui.book(s, 1); this.eat(dev); }
    }
  }
  /** One seat, and two people pressing: this pad is somebody else, not the same hands having moved. */
  private other(dev: string) { const own = this.seats[0]!.dev, c = this.input.lately(dev) || ((this.roster.length > 1 || (own.startsWith("pad") && dev.startsWith("pad"))) && own !== "touch" && this.input.dev(own) ? own : ""); if (c) this.seats[0]!.dev = c; return !!c; }
  agentHold(i: number) { const p = this.seats[i]?.p; if (p) p.pl!.cmd = noCmd(); }
  /** Buttons that closed a menu do nothing in the world until they are let go. */
  private eat(dev: string) { this.held.set(dev, -1); }
  private feed() {
    const g = this.game!, v = this.view; this.input.feet = !!g.story.ball.on; this.seats.forEach((s, i) => { const pl = s.p.pl!, ag = this.agentCmds[i]; if (ag) { pl.cmd = { ...ag() }; return; } const d = this.seatDev(i); if (!d) { pl.cmd = noCmd(); return; } const c = this.input.read(d, () => { const y = g.map.height(s.p.x, s.p.z) + 0.5, [x, z] = v.r.unproject(this.input.mx, this.input.my, y); return { x: x - s.p.x, z: z - s.p.z }; }); const Z = g.story.cards?.z; this.watch[i] = !!Z && Z.by === s.p.id && !!g.story.cards?.T && !!(c.b & (B.dash | B.use | B.strike)); let h = this.held.get(d.id) ?? 0; h &= c.b; this.held.set(d.id, h); const own = this.ui.panels.some((p) => !p.seatless && p.owner === i); c.b &= ~h; if (Z && Z.by === s.p.id && this.ui.any("cards")) { c.b = 0; c.mx = c.mz = 0; } if (own) { this.held.set(d.id, c.b | h); c.b = 0; c.mx = c.mz = 0; this.shut[i] = performance.now(); } else if (performance.now() - (this.shut[i] ?? -9e9) < 450) c.b &= ~(B.use | B.stoke); /* the press that says goodbye does not say hello again */ pl.cmd = c; });
  }
  /** Two people on one sofa share one screen, so neither can walk off the edge of it. */
  private tugT = 0; private tugAt = -99; private shut: number[] = []; /** Leaning over somebody's shoulder, by seat. */ watch: boolean[] = [];
  private leash() {
    const L = this.seats.map((s) => s.p); if (L.length < 2) return; const r = this.view.r, g = this.game!, W = Math.min(36, r.lw / 24 / 0.58 - 9), H = Math.min(26, (r.lh / 24 / Math.sin(r.elev) - 9) / 0.58); const up = L.filter((p) => p.act !== "down"), A = up.length ? up : L; const x0 = Math.min(...A.map((p) => p.x)), x1 = Math.max(...A.map((p) => p.x)), z0 = Math.min(...A.map((p) => p.z)), z1 = Math.max(...A.map((p) => p.z)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    let tug: Actor | null = null as Actor | null; for (const p of L) { const ox = Math.abs(p.x - cx) - W / 2, oz = Math.abs(p.z - cz) - H / 2; if (ox <= 0 && oz <= 0) continue; if (ox > 4 || oz > 4) { const o = A.find((q) => q !== p); if (o) { const q = g.solid(o.x + 1, o.z + 0.5); g.ev("tug", p.x, p.z, { id: p.id }); p.x = q.x; p.z = q.z; g.ev("tug", p.x, p.z, { id: p.id }); g.story.toast2("catchup", `${p.pl!.name} runs to catch up. Nobody gets left out of the light.`); } continue; } const nx = clamp(p.x, cx - W / 2, cx + W / 2), nz = clamp(p.z, cz - H / 2, cz + H / 2); if (g.map.walkable(nx, nz, 0.3)) { p.x = nx; p.z = nz; } const c = p.pl!.cmd; if (c.mx * (p.x - cx) * +(ox > 0) + c.mz * (p.z - cz) * +(oz > 0) > 0 && p.act !== "down") tug = p; }
    if (!tug) { this.tugT = Math.max(0, this.tugT - 0.03); return; } this.tugT += 1 / 60; if (this.tugT > 0.8 && g.time - this.tugAt > 14) { this.tugAt = g.time; this.tugT = 0; const o = A.find((q) => q !== tug); g.ev("tug", tug.x, tug.z, { id: tug.id }); if (o && !o.say) { g.bark(o, ["Wait for me.", "Not without me.", "Hold on. Hold ON.", "We go together or I go home."][g.rng.int(0, 3)]!, 2.2); g.ev("tug", o.x, o.z, { id: o.id }); } }
  }
  private slowFor = 0;
  /** A machine that cannot keep up gets less to draw, one step at a time, unless somebody has chosen for themselves. */
  private easeOff(dt: number) { const S = this.set; if (this.state !== "play" || S.fixq || !S.quality || this.busyT > 0 || this.agentPause || document.hidden) { this.slowFor = 0; return; } this.slowFor = Math.max(0, this.slowFor + (this.perf.fps < (S.cap ? 26 : 46) ? dt : -dt * 2)); if (this.slowFor > 5) { this.slowFor = -6; S.quality--; this.applySettings(); } }
  tick = (now: number) => {
    requestAnimationFrame(this.tick); const t0 = performance.now(); if (this.set.cap && t0 - this.last < 1000 / this.set.cap - 4) return; if (this.audio.ctx?.state === "suspended" && navigator.userActivation?.hasBeenActive) this.audio.wake(); let dt = Math.min(0.1, (t0 - this.last) / 1000); this.last = t0; void now; if (dt <= 0) return; this.perf.fps += (1 / dt - this.perf.fps) * 0.05; this.easeOff(dt); this.input.poll(t0); this.nav();
    const g = this.game ?? this.idle, play = this.state === "play"; let evs: Ev[] = []; if (play) { this.net.frame(dt); const stop = ((this.ui.pausing || this.view.r.gl.getContext().isContextLost()) && !this.net.on) || this.busyT > 0 || this.agentPause; if (!stop) { this.feed(); const T = dt * this.speed, n = Math.max(1, Math.ceil(T / (1 / 90))); for (let i = 0; i < n; i++) { g.step(T / n); for (const s of this.seats) s.p.pl!.cmd.b &= ~0; } this.leash(); if ((this.saveT -= dt) < 0 && !g.story.boss && !g.story.siege) this.save(); } else if (!this.net.on) for (const s of this.seats) { const d = this.seatDev(this.seats.indexOf(s)); if (d) this.eat(d.id); } evs = g.events; g.events = []; this.net.post(dt, evs); if (!stop) g.story.acct.tick(dt); if (stop && !evs.length && this.ui.pausing && !this.ui.picking) dt *= 0.0001; this.onEvents(evs); } else { this.titleT += dt; const f = this.view.cam.free; if (f) { f.x = 121 + Math.sin(this.titleT * 0.05) * 5; f.z = 142.5 + Math.cos(this.titleT * 0.037) * 3; } const q = this.idle; q.step(Math.min(dt, 0.034)); evs = q.events; q.events = []; }
    this.view.frame(dt, evs); this.audio.frame(dt, evs); this.ui.frame(dt); for (const f of this.onFrame) f(dt, evs); this.input.endFrame(); const ms = performance.now() - t0; this.perf.ms += (ms - this.perf.ms) * 0.05; this.perf.worst = Math.max(this.perf.worst * 0.99, ms);
  };
  private onEvents(evs: Ev[]) {
    const g = this.game!, ui = this.ui; for (const e of evs) { g.story.acct.heard(g, e); const mine = this.seats.findIndex((s) => s.p.id === e.id || (e.k === "hit" && s.p.id === e.q)); const D = mine >= 0 ? this.seatDev(mine) : undefined, near = this.seats.some((s) => dist(s.p.x, s.p.z, e.x, e.z) < 14), all = (a: number, b: number, m: number) => { if (near || e.x === 0) this.seats.forEach((_s, i) => this.input.buzz(this.seatDev(i), a, b, m)); };
      switch (e.k) { case "toast": ui.toast(e.s!); break; case "aloud": ui.aloud(e.s!); break; case "list": ui.list(!!e.p); break; case "named": ui.named(e.id!, e.s!); this.audio.play("boss", 0.35); break; case "epitaph": ui.epitaph(e.s!); break; case "voice": ui.call(e.s!, e.x, e.z); this.audio.voice("wen", e.s!); break; case "place": ui.place(e.s!, 0, !!e.q); break; case "save": this.save(); break; case "wipe": ui.fade.style.transition = "none"; ui.fade.style.opacity = "1"; this.view.cam.snap = true; setTimeout(() => { ui.fade.style.transition = ""; ui.fade.style.opacity = "0"; }, 260); this.saveT = 1; break; case "hearth": ui.place(e.s! + "|" + "The hearth is lit. The snow is letting go."); all(0.7, 0.7, 420); break; case "ending": this.saveT = 1; break; case "dark": ui.fade.style.opacity = "1"; clearTimeout(this.darkT); this.darkT = setTimeout(() => { ui.fade.style.opacity = "0"; }, 5000) as unknown as number; break; case "map": clearTimeout(this.darkT); this.view.cam.snap = true; setTimeout(() => { ui.fade.style.opacity = "0"; }, 180); break;
        case "nibble": this.input.buzz(D, 0, 0.35, 40); break; case "bite": this.input.buzz(D, 0.9, 0.9, 220); break; case "run": this.input.buzz(D, 0.35, 0.8, 420); break; case "snap": this.input.buzz(D, 0.8, 0.2, 90); break; case "caught": this.input.buzz(D, 0.5, 0.5, 260); ui.catch(e); break; case "hit": this.input.buzz(D, e.p && e.p > 1 ? 0.55 : 0.18, 0.4, e.p && e.p > 1 ? 110 : 55); break; case "armshove": ui.arm?.shove(e.p ?? 1); this.input.buzz(D, e.p === 2 ? 0.8 : 0.15, 0.3, e.p === 2 ? 160 : 40); break; case "armbeat": if (!e.p) this.seats.forEach((_s, i) => this.input.buzz(this.seatDev(i), 0, 0.35, 40)); break; case "dstep": if (e.p) this.input.buzz(D, e.p === 1 ? 0.6 : 0.12, e.p === 4 ? 0.7 : 0.4, e.p === 1 ? 130 : 45); break; case "eggcatch": case "coalcatch": this.input.buzz(D, 0.4, 0.5, 120); break; case "ouch": { if (mine >= 0) for (const q of ui.panels) if (q.name === "book" && q.owner === mine) q.close(); const s = this.seats.findIndex((q) => hyp(q.p.x - e.x, q.p.z - e.z) < 0.7); if (s >= 0) this.input.buzz(this.seatDev(s), 0.8, 0.5, 160); break; } case "deflect": all(0.5, 0.9, 120); break; case "shatter": case "shatterkill": all(0.6, 0.5, 110); break; case "slam": case "roar": case "boom": all(0.9, 0.4, 260); break; case "crack": all(0.2, 0.6, 70); break;
      } } void g;
  }
}
const app = new App(); if (DEV) installDev(app); installAgent(app);
if ("serviceWorker" in navigator && !DEV && location.protocol !== "file:") navigator.serviceWorker.register("sw.js", { scope: "./" }).then(() => navigator.serviceWorker.ready).then((r) => setTimeout(() => r.active?.postMessage("late"), 20000)).catch(() => {}); void VERSION;
