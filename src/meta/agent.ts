// The agent interface: window.gloamwick.
// It is NOT a cheat layer and ships in every build: it can only READ what a player could see on screen
// and PRESS what a player could press (one virtual controller on player slot 1, plus menu navigation).
// There are deliberately no state-mutation calls here (no teleport, heal, spawn, flag or save editing).
import { G } from '../core/game';
import {
  Btn, SIM_DT, Z_PX, TEAM_FOLK, TEAM_NEUTRAL, emptyFrame, worldDirToScreen, wsx, wsy,
  type BtnName, type DialogLine, type Entity, type InputFrame, type UiAction, type Vec2,
} from '../core/types';
import { initStoryMeta, story } from './story';
import { savedEnding } from './save';
import { objectiveMarker } from '../ui/journal/nav';

export const AGENT_API_VERSION = '1.0';

// ------------------------------------------------------------------------------------------------
// public shapes
// ------------------------------------------------------------------------------------------------
export interface AgentInput {
  /** SCREEN-space stick: [x right, y down], magnitude <= 1. e.g. [1,0] = walk right on screen. */
  move?: [number, number];
  /** Walk in a straight line toward a point given relative to you in tiles (same dx/dy as observe()). Stops on arrival. */
  toward?: { dx: number; dy: number };
  /** SCREEN-space aim direction (right stick). */
  aim?: [number, number];
  /** Aim at a point relative to you in tiles (same dx/dy as observe()), like pointing the mouse at it. */
  aimAt?: { dx: number; dy: number };
  /** Buttons held for the whole call (and, in step-lock mode, until a later call stops holding them). */
  hold?: BtnName[];
  /** Buttons tapped once at the start of the call. */
  press?: BtnName[];
  /** By default a call returns early when you are hurt or a new enemy/prompt comes into view. true = never return early for those. */
  noInterrupt?: boolean;
}
export interface AgentObservation { [k: string]: unknown }
export interface AgentApi {
  version: string;
  observe(): AgentObservation;
  act(input?: AgentInput, ms?: number): Promise<AgentObservation>;
  advance(ms?: number): Promise<AgentObservation>;
  press(btn: BtnName, ms?: number): Promise<AgentObservation>;
  releaseAll(): void;
  setStepLock(on: boolean): boolean;
  ui: { actions(names: UiAction[]): Promise<AgentObservation>; state(): AgentObservation };
  help(): string;
}
declare global { interface Window { gloamwick: AgentApi; render_game_to_text?: () => string; advanceTime?: (ms: number) => Promise<unknown> } }

// ------------------------------------------------------------------------------------------------
// what the player has been shown (captured from the UI/Fx contract calls, never from game internals)
// ------------------------------------------------------------------------------------------------
const UI_ACTIONS: readonly UiAction[] = ['up', 'down', 'left', 'right', 'confirm', 'cancel', 'tabL', 'tabR', 'menu', 'journal', 'alt', 'alt2'];
const BTN_NAMES = Object.keys(Btn) as BtnName[];
const COMPASS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'] as const;
const LOG_MAX = 6, PROMPT_MAX = 8, TELE_MAX = 12, TAP_STEPS = 8, MAX_MS = 10_000;

interface LogEntry { t: number; kind: string; text: string }
const log: LogEntry[] = [];
let objectiveText = '';
let dialogLine: DialogLine | null = null;
let sayLines: DialogLine[] | null = null;
const boss = { on: false, name: '', hp: 0, maxHp: 0, sub: '' };
let todPhase = '';

interface PromptRec { x: number; y: number; z: number; text: string; btn: string; slot: number; progress: number }
const prompts: PromptRec[] = [];
for (let i = 0; i < PROMPT_MAX; i++) prompts.push({ x: 0, y: 0, z: 0, text: '', btn: '', slot: 0, progress: -1 });
let promptN = 0, promptFrame = -1, promptNow = -1;

interface TeleRec { shape: string; x: number; y: number; r: number; len: number; end: number; follow: Entity | null }
const teles: TeleRec[] = [];
for (let i = 0; i < TELE_MAX; i++) teles.push({ shape: '', x: 0, y: 0, r: 0, len: 0, end: -1, follow: null });
let teleNext = 0;

const uiQueue: UiAction[] = [];

// ------------------------------------------------------------------------------------------------
// the virtual controller
// ------------------------------------------------------------------------------------------------
const vf: InputFrame = emptyFrame();
let virtualOn = false;
let prevHeld = 0;
let lock = false;
let chain: Promise<unknown> = Promise.resolve();
const v2: Vec2 = { x: 0, y: 0 };

function pushLog(kind: string, text: string): void {
  if (!text) return;
  const e = log.length >= LOG_MAX ? (log.shift() as LogEntry) : { t: 0, kind: '', text: '' };
  e.t = Math.round(G.time.now * 10) / 10; e.kind = kind; e.text = text.length > 200 ? text.slice(0, 197) + '...' : text;
  log.push(e);
}

function wrap(obj: any, key: string, make: (orig: (...a: any[]) => any) => (...a: any[]) => any): void {
  try {
    const orig = obj && obj[key];
    if (typeof orig !== 'function') return;
    obj[key] = make(orig.bind(obj));
  } catch (e) { console.warn('[gloamwick] agent: could not observe ' + key, e); }
}

function installTaps(): void {
  const ui = G.ui as any, input = G.input as any, fx = G.fx as any;
  wrap(ui, 'toast', (orig) => (text: string, opts?: { kind?: string }) => { pushLog((opts && opts.kind) || 'info', String(text)); return orig(text, opts); });
  wrap(ui, 'banner', (orig) => (title: string, sub?: string, opts?: unknown) => { pushLog('banner', sub ? title + ' \u2014 ' + sub : String(title)); return orig(title, sub, opts); });
  wrap(ui, 'objective', (orig) => (text: string) => { objectiveText = text || ''; return orig(text); });
  wrap(ui, 'bossBar', (orig) => (info: { name: string; hp: number; maxHp: number; sub?: string } | null) => {
    if (info) { boss.on = true; boss.name = info.name; boss.hp = info.hp; boss.maxHp = info.maxHp; boss.sub = info.sub || ''; } else boss.on = false;
    return orig(info);
  });
  wrap(ui, 'prompt', (orig) => (x: number, y: number, z: number, text: string, btn: BtnName, slot: number, progress?: number) => {
    const fr = G.time.frame, now = G.time.now;
    if (fr !== promptFrame || now !== promptNow) { promptN = 0; promptFrame = fr; promptNow = now; }
    if (promptN < PROMPT_MAX) {
      const p = prompts[promptN++];
      p.x = x; p.y = y; p.z = z; p.text = text; p.btn = btn; p.slot = slot; p.progress = progress === undefined ? -1 : progress;
    }
    return orig(x, y, z, text, btn, slot, progress);
  });
  wrap(ui, 'dialog', (orig) => (line: DialogLine) => {
    dialogLine = line;
    const p = orig(line) as Promise<number>;
    const done = () => { if (dialogLine === line) dialogLine = null; };
    if (p && typeof p.then === 'function') p.then(done, done); else done();
    return p;
  });
  wrap(ui, 'say', (orig) => (lines: DialogLine[]) => {
    sayLines = lines;
    const p = orig(lines) as Promise<number>;
    const done = () => { if (sayLines === lines) sayLines = null; };
    if (p && typeof p.then === 'function') p.then(done, done); else done();
    return p;
  });
  wrap(fx, 'telegraph', (orig) => (shape: string, x: number, y: number, p: { r?: number; len?: number }, dur: number, follow?: Entity) => {
    const t = teles[teleNext]; teleNext = (teleNext + 1) % TELE_MAX;
    t.shape = shape; t.x = x; t.y = y; t.r = (p && p.r) || 0; t.len = (p && p.len) || 0; t.end = G.time.now + dur; t.follow = follow || null;
    return orig(shape, x, y, p, dur, follow);
  });
  // menu navigation: one queued action is handed to the UI per update, exactly like a button press
  wrap(input, 'uiActions', (orig) => () => {
    const a = orig() as UiAction[];
    if (uiQueue.length === 0) return a;
    const out = a ? a.slice() : [];
    out.push(uiQueue.shift() as UiAction);
    return out;
  });
  // press/release edges of the virtual controller live for exactly one sim step
  wrap(input, 'consume', (orig) => (slot: number) => {
    orig(slot);
    if (slot === 0 && virtualOn && (vf.pressed | vf.released) !== 0) { vf.pressed = 0; vf.released = 0; input.setVirtual(0, vf); }
  });
  G.events.on('timeOfDay', (p) => { todPhase = p.phase; });
}

// ------------------------------------------------------------------------------------------------
// observe()
// ------------------------------------------------------------------------------------------------
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
function compass(dx: number, dy: number): string {
  if (Math.abs(dx) + Math.abs(dy) < 1e-4) return '';
  worldDirToScreen(dx, dy, v2);
  return COMPASS[((Math.round(Math.atan2(v2.y, v2.x) / (Math.PI / 4)) % 8) + 8) % 8];
}
function tryGet<T>(fn: () => T, fallback: T): T { try { const v = fn(); return v === undefined ? fallback : v; } catch { return fallback; } }

function lead(): Entity | null { return (G.players && G.players[0]) || null; }

function inView(x: number, y: number, z: number, height: number): boolean {
  const cam = tryGet(() => G.view.camera, null as any), r = G.renderer;
  const me = lead();
  if (!cam || !r || !(r.viewW > 0)) return me ? Math.hypot(x - me.x, y - me.y) < 13 : true;
  const zoom = cam.zoom || 1;
  const sx = wsx(x, y) - wsx(cam.x, cam.y), sy = wsy(x, y, z) - wsy(cam.x, cam.y, cam.z || 0);
  const hw = r.viewW / 2 / zoom + 6, hh = r.viewH / 2 / zoom + 6;
  return sx >= -hw && sx <= hw && sy >= -hh && sy <= hh + height * Z_PX;
}

function isHostile(e: Entity, me: Entity | null): boolean {
  const flag = (e as any).hostile;
  if (typeof flag === 'boolean') return flag;
  if (e.kind !== 'mob' && e.kind !== 'proj') return false;
  if (e.team === TEAM_NEUTRAL || e.team === TEAM_FOLK) return false;
  return !me || e.team !== me.team;
}
function nameOf(e: Entity): string | undefined {
  const a = e as any;
  const n = a.name ?? (a.npc && a.npc.name) ?? (a.mob && a.mob.name) ?? (a.pet && a.pet.name);
  return typeof n === 'string' && n ? n : undefined;
}
function seen(e: Entity): boolean {
  return !e.remove && !e.hidden && e.alpha > 0.12 && inView(e.x, e.y, e.z, e.height || 1);
}
function countHostilesInView(): number {
  const me = lead(), list = G.area && G.area.entities;
  if (!list) return 0;
  let n = 0;
  for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.dead && isHostile(e, me) && e.kind === 'mob' && seen(e)) n++; }
  return n;
}
function promptsLive(): number {
  if (promptN === 0) return 0;
  return promptFrame >= G.time.frame - 1 || promptNow >= G.time.now - SIM_DT * 1.5 ? promptN : 0;
}

function uiRoot(): HTMLElement | null { return typeof document !== 'undefined' ? document.getElementById('ui') : null; }
function shown(el: Element): boolean {
  const h = el as HTMLElement;
  if (!h.isConnected) return false;
  const r = h.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  const cs = getComputedStyle(h);
  return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
}
const squash = (s: string, max: number) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > max ? t.slice(0, max - 3) + '...' : t; };
const FOCUS_SEL = '.gw-focus,[data-agent-focus],[data-focus="1"],[data-focus="true"],[data-focused="true"],.focused,.is-focused,.focus,.selected,.is-selected,.sel,[aria-selected="true"],[aria-current="true"]';
/** The item the menu cursor is on, as the player sees it (DOM text; convention: the UI marks it with one of FOCUS_SEL or real focus). */
function focusedText(): string {
  const root = uiRoot(); if (!root) return '';
  try {
    const act = document.activeElement;
    if (act && act !== document.body && root.contains(act) && shown(act)) { const t = squash((act as HTMLElement).innerText || '', 140); if (t) return t; }
    const all = root.querySelectorAll(FOCUS_SEL);
    for (let i = all.length - 1; i >= 0; i--) {
      if (!shown(all[i])) continue;
      const t = squash((all[i] as HTMLElement).innerText || '', 140);
      if (t) return t;
    }
  } catch { /* DOM not ready */ }
  return '';
}
function uiText(max: number): string {
  const root = uiRoot(); if (!root) return '';
  try { return squash(root.innerText || '', max); } catch { return ''; }
}

function currentDialog(): AgentObservation | null {
  let line = dialogLine;
  if (!line && sayLines && sayLines.length && tryGet(() => G.ui.capturing, false)) {
    // say() did not route through dialog(): find the line on screen by its opening words
    const text = uiText(4000);
    for (let i = sayLines.length - 1; i >= 0 && !line; i--) {
      const head = squash(sayLines[i].text || '', 400).slice(0, 14);
      if (head && text.indexOf(head) >= 0) line = sayLines[i];
    }
    if (!line) line = sayLines[0];
  }
  if (!line) return null;
  const out: AgentObservation = { text: line.text };
  if (line.speaker) out.speaker = line.speaker;
  const choosing = !line.choices || !line.choices.length || typeof document === 'undefined' || !!document.querySelector('.gw-dialog-choosing');
  if (line.choices && line.choices.length && !choosing) { out.typing = true; out.how = "the line is still being written: ui.actions(['confirm']) once to finish it, then observe() again to see the choices"; }
  else if (line.choices && line.choices.length) {
    out.choices = line.choices.map((c, i) => {
      const o: AgentObservation = { i, text: c.text };
      if (c.disabled) o.disabled = true;
      if (c.hint) o.hint = c.hint;
      return o;
    });
    const f = focusedText();
    if (f) { const idx = line.choices.findIndex(c => f.indexOf(c.text) >= 0 || c.text.indexOf(f) >= 0); if (idx >= 0) out.focus = idx; }
    out.how = "ui.actions(['up'|'down']) moves the cursor, ['confirm'] chooses";
  } else out.how = "ui.actions(['confirm']) to continue";
  return out;
}

function phaseOf(dialog: AgentObservation | null): string {
  if (!tryGet(() => G.sim.started, false)) return 'title';
  if (dialog && !tryGet(() => G.ui.currentScreen(), null)) return 'dialog';   // a screen over a dialogue hides it: that is a menu
  if (tryGet(() => G.ui.currentScreen(), null) || tryGet(() => G.ui.capturing, false)) return 'menu';
  if (tryGet(() => !!G.players[0]?.player?.downed, false)) return 'downed';
  return 'playing';
}

function todName(tod: number): string {
  if (todPhase) return todPhase;
  return tod < 0.2 || tod >= 0.8 ? 'night' : tod < 0.3 ? 'dawn' : tod < 0.7 ? 'day' : 'dusk';
}

function playerView(e: Entity, me: Entity): AgentObservation {
  const p = e.player!;
  const o: AgentObservation = {
    slot: p.slot + 1, name: p.name,
    hp: Math.ceil(e.hp), maxHp: Math.ceil(e.maxHp),
    stamina: Math.round(p.stamina), maxStamina: Math.round(p.maxStamina),
    flame: Math.floor(p.flame), maxFlame: p.maxFlame,
    flask: p.flask, maxFlask: p.maxFlask,
    wax: Math.floor(p.wax), kindled: p.kindled,
    x: r1(e.x), y: r1(e.y),
    facing: compass(Math.cos(e.facing), Math.sin(e.facing)),
    anim: e.anim,
    lantern: p.lanternOn ? 'lit' : 'shuttered',
    weapon: p.weaponName || p.weapon,
  };
  if (e !== me) { o.dx = r1(e.x - me.x); o.dy = r1(e.y - me.y); }
  if (!p.local) o.remote = true;
  if (p.downed) { o.downed = true; o.revive = r2(p.reviveT); }
  if (e.dead) o.dead = true;
  if (p.statuses && p.statuses.length) o.statuses = p.statuses.map(s => s.id + (s.t > 0 && s.t < 600 ? ':' + r1(s.t) + 's' : ''));
  if (p.quick) o.item = p.quick.name + ' x' + p.quick.count;
  if (p.arts) {
    const arts: AgentObservation[] = [];
    for (let i = 0; i < p.arts.length; i++) {
      const a = p.arts[i]; if (!a) continue;
      arts.push({ btn: 'Art' + (i + 1), name: a.name, cost: a.cost, ready: a.cd <= 0 && p.flame >= a.cost, ...(a.cd > 0 ? { cd: r1(a.cd) } : {}) });
    }
    if (arts.length) o.arts = arts;
  }
  if (p.streak > 0) o.streak = p.streak;
  return o;
}

function entityView(e: Entity, me: Entity | null, ox: number, oy: number): AgentObservation {
  const dx = e.x - ox, dy = e.y - oy;
  const o: AgentObservation = { id: e.id, kind: e.kind, def: e.def };
  const n = nameOf(e); if (n) o.name = n;
  o.dx = r1(dx); o.dy = r1(dy); o.dist = r1(Math.hypot(dx, dy)); o.dir = compass(dx, dy);
  if (e.kind === 'mob' || e.kind === 'npc' || e.kind === 'pet') {
    if (e.maxHp > 0 && e.hp < e.maxHp) o.hp = r2(Math.max(0, e.hp) / e.maxHp);
    if (e.anim) o.anim = e.anim;
    if (e.anim && /wind|charg|cast|tele|prep|aim|draw/i.test(e.anim)) o.windup = true;
    if (e.anim && /stagger|stun/i.test(e.anim)) o.staggered = true;
  }
  if (isHostile(e, me)) o.hostile = true;
  if (e.dead) o.dead = true;
  if (e.z > 0.3) o.z = r1(e.z);
  return o;
}

export function observe(): AgentObservation {
  const out: AgentObservation = {};
  const dialog = tryGet(currentDialog, null);
  const started = tryGet(() => G.sim.started, false);
  out.phase = phaseOf(dialog);
  if (G.time.paused) out.paused = true;
  out.stepLock = lock;
  out.t = r1(G.time.now);
  if (started || story.completed) out.story = { completed: story.completed, ending: story.completed ? story.ending : null };
  else { const s = tryGet(() => savedEnding((G.save as any).slot || 1), { done: false, ending: '' }); out.story = { completed: s.done, ending: s.done ? s.ending : null }; }

  if (started) {
    const tod = G.env ? G.env.tod : 0.5, mins = Math.floor((((tod % 1) + 1) % 1) * 1440);
    out.time = { phase: todName(tod), clock: String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0') };
    if (G.area) out.area = G.area.name || G.area.id;
    if (objectiveText) out.objective = objectiveText;
    const nm = tryGet(() => objectiveMarker(objectiveText), null);
    out.objectiveMarker = nm ? { name: nm.name, dx: r1(nm.dx), dy: r1(nm.dy), dist: r1(nm.dist), dir: compass(nm.dx, nm.dy) } : null;

    const me = lead();
    if (me && G.players) {
      const ps: AgentObservation[] = [];
      for (const e of G.players) { if (e && e.player) { try { ps.push(playerView(e, me)); } catch { /* half-built player */ } } }
      out.players = ps;
    }
    const ox = me ? me.x : tryGet(() => G.view.camera.x, 0), oy = me ? me.y : tryGet(() => G.view.camera.y, 0);

    const list = (G.area && G.area.entities) || [];
    const foes: Entity[] = [], rest: Entity[] = [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.kind === 'player' || e.kind === 'fxobj' || !seen(e)) continue;
      if (e.dead && e.kind !== 'mob') continue;
      (isHostile(e, me) && !e.dead ? foes : rest).push(e);
    }
    const byDist = (a: Entity, b: Entity) => (a.x - ox) ** 2 + (a.y - oy) ** 2 - ((b.x - ox) ** 2 + (b.y - oy) ** 2);
    foes.sort(byDist); rest.sort(byDist);
    const ents: AgentObservation[] = [];
    const sight = (e: Entity) => !me || tryGet(() => G.sim.los(me.x, me.y, e.x, e.y), true);
    const push = (e: Entity) => { const o = entityView(e, me, ox, oy); o.los = sight(e); ents.push(o); };
    for (let i = 0; i < foes.length && i < 16; i++) push(foes[i]);
    // the cap keeps the nearest 14 others, then anything a live prompt belongs to and the nearest one of every def
    const keep = new Set<Entity>(), defs = new Set<string>(), np0 = promptsLive();
    for (let i = 0; i < rest.length; i++) {
      const e = rest[i]; let k = i < 14;
      if (!defs.has(e.kind + ':' + e.def)) { defs.add(e.kind + ':' + e.def); k = true; }
      if (!k) for (let j = 0; j < np0; j++) if (Math.abs(prompts[j].x - e.x) + Math.abs(prompts[j].y - e.y) < 1.5) { k = true; break; }
      if (k && keep.size < 30) keep.add(e);
    }
    for (let i = 0; i < rest.length; i++) if (keep.has(rest[i])) push(rest[i]);
    out.entities = ents;
    const more = Math.max(0, foes.length - 16) + (rest.length - keep.size);
    if (more) out.moreEntities = more;
    if (me) {
      const b: AgentObservation = {};
      for (let i = 0; i < 8; i++) {
        // COMPASS[i] is a SCREEN direction (N = up the screen); turn it into a world step and probe 0.6 and 1.2 tiles out
        const a = i * Math.PI / 4, u = Math.cos(a), w = Math.sin(a);
        let wx = u / 2 + w, wy = w - u / 2; const m = Math.hypot(wx, wy) || 1; wx /= m; wy /= m;
        b[COMPASS[i]] = !tryGet(() => G.sim.walkable(me.x + wx * 0.6, me.y + wy * 0.6, 0.3) && G.sim.walkable(me.x + wx * 1.2, me.y + wy * 1.2, 0.3), true);
      }
      out.blocked = b;
    }

    const tl: AgentObservation[] = [];
    for (let i = 0; i < TELE_MAX; i++) {
      const t = teles[i]; if (t.end <= G.time.now) continue;
      const x = t.follow ? t.follow.x : t.x, y = t.follow ? t.follow.y : t.y;
      if (!inView(x, y, 0, 0)) continue;
      const o: AgentObservation = { shape: t.shape, dx: r1(x - ox), dy: r1(y - oy), inMs: Math.round((t.end - G.time.now) * 1000) };
      if (t.r) o.r = r1(t.r); if (t.len) o.len = r1(t.len);
      tl.push(o);
    }
    if (tl.length) out.telegraphs = tl;

    const np = promptsLive();
    if (np) {
      const pl: AgentObservation[] = [];
      for (let i = 0; i < np; i++) {
        const p = prompts[i]; if (p.slot !== 0 && p.slot !== undefined) continue;
        const o: AgentObservation = { text: p.text, btn: p.btn, dx: r1(p.x - ox), dy: r1(p.y - oy) };
        if (p.progress >= 0) o.progress = r2(p.progress);
        pl.push(o);
      }
      if (pl.length) { out.interact = pl; out.prompts = pl; }
    }
    if (boss.on) out.boss = { name: boss.name, hp: r2(boss.maxHp > 0 ? Math.max(0, boss.hp) / boss.maxHp : 0), ...(boss.sub ? { sub: boss.sub } : {}) };
  }

  if (dialog) out.dialog = dialog;
  const screen = tryGet(() => G.ui.currentScreen(), null);
  if (screen || out.phase === 'title' || out.phase === 'menu') {
    const s: AgentObservation = { id: screen || (out.phase === 'title' ? 'title' : 'overlay') };
    const f = focusedText(); if (f) s.focused = f;
    out.screen = s;
  }
  if (log.length) out.log = log.map(e => ({ t: e.t, kind: e.kind, text: e.text }));
  return out;
}

function uiState(): AgentObservation {
  const dialog = tryGet(currentDialog, null);
  const out: AgentObservation = {
    phase: phaseOf(dialog),
    capturing: tryGet(() => G.ui.capturing, false),
    blocking: tryGet(() => G.ui.blocking, false),
    screen: tryGet(() => G.ui.currentScreen(), null),
    focused: focusedText() || null,
    dialog,
    /** everything written on the overlay right now, as a player would read it */
    text: uiText(1800),
  };
  return out;
}

// ------------------------------------------------------------------------------------------------
// act() / advance()
// ------------------------------------------------------------------------------------------------
function mask(names: readonly BtnName[] | undefined, what: string): number {
  if (names === undefined || names === null) return 0;
  if (!Array.isArray(names)) throw new Error(`gloamwick.act: "${what}" must be an array of button names, e.g. ["Attack"]. Valid: ${BTN_NAMES.join(', ')}`);
  let m = 0;
  for (const n of names) {
    const bit = (Btn as Record<string, number>)[n];
    if (bit === undefined) throw new Error(`gloamwick.act: unknown button "${n}". Valid: ${BTN_NAMES.join(', ')}`);
    m |= bit;
  }
  return m;
}
function vec(v: unknown, what: string): [number, number] | null {
  if (v === undefined || v === null) return null;
  if (!Array.isArray(v) || v.length < 2 || !Number.isFinite(v[0]) || !Number.isFinite(v[1])) throw new Error(`gloamwick.act: "${what}" must be [x, y] in screen space (x right, y down)`);
  let x = Number(v[0]), y = Number(v[1]); const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  return [x, y];
}
function rel(v: unknown, what: string): { dx: number; dy: number } | null {
  if (v === undefined || v === null) return null;
  const o = v as { dx?: unknown; dy?: unknown };
  if (typeof o !== 'object' || !Number.isFinite(o.dx) || !Number.isFinite(o.dy)) throw new Error(`gloamwick.act: "${what}" must be {dx, dy} in tiles relative to you (as reported by observe())`);
  let dx = Number(o.dx), dy = Number(o.dy); const m = Math.hypot(dx, dy);
  if (m > 14) { dx *= 14 / m; dy *= 14 / m; }               // only as far as you can see
  return { dx, dy };
}
function install(): void { virtualOn = true; G.input.setVirtual(0, vf); }
function sleep(ms: number): Promise<void> { return new Promise(res => setTimeout(res, ms)); }
function safe(fn: () => void): void { try { fn(); } catch (e) { console.error('[gloamwick] agent step error', e); } }

/** Menu presses a controller would make with the same physical buttons, for when a screen has the controls. */
function toUiActions(inp: AgentInput): UiAction[] {
  const out: UiAction[] = [];
  const m = inp.move;
  if (m && Array.isArray(m) && Math.hypot(m[0], m[1]) > 0.5) out.push(Math.abs(m[0]) > Math.abs(m[1]) ? (m[0] > 0 ? 'right' : 'left') : (m[1] > 0 ? 'down' : 'up'));
  for (const n of inp.press || []) {
    if (n === 'Interact' || n === 'Attack') out.push('confirm');
    else if (n === 'Dodge' || n === 'Block') out.push('cancel');
    else if (n === 'Pause') out.push('menu');
    else if (n === 'Journal') out.push('journal');
  }
  return out;
}

async function sendUi(names: readonly UiAction[]): Promise<void> {
  for (const n of names) {
    if (UI_ACTIONS.indexOf(n) < 0) throw new Error(`gloamwick.ui.actions: unknown action "${n}". Valid: ${UI_ACTIONS.join(', ')}`);
  }
  for (const n of names) {
    uiQueue.push(n);
    safe(() => G.ui.update(1 / 60));                           // the UI drains input.uiActions() here
    await sleep(34);                                           // let promises, fades and the next frame settle
    let guard = 0;
    while (uiQueue.length && guard++ < 30) await sleep(16);    // UI was not listening yet: the frame loop will deliver it
  }
  await sleep(50);
}

interface RunResult { ms: number; interrupted?: string }

async function run(inp: AgentInput, ms: number, neutral: boolean): Promise<RunResult> {
  const me = lead();
  const holdM = neutral ? 0 : mask(inp.hold, 'hold'), pressM = neutral ? 0 : mask(inp.press, 'press');
  const mv = neutral ? null : vec(inp.move, 'move'), aim = neutral ? null : vec(inp.aim, 'aim');
  const toward = neutral ? null : rel(inp.toward, 'toward'), aimAt = neutral ? null : rel(inp.aimAt, 'aimAt');
  const tx = me && toward ? me.x + toward.dx : 0, ty = me && toward ? me.y + toward.dy : 0;
  const steps = Math.max(1, Math.ceil(ms / (1000 * SIM_DT)));
  const startNow = G.time.now, startHp = me ? me.hp : 0, wasDowned = !!(me && me.player && me.player.downed);
  const startFoes = countHostilesInView(), startPrompts = promptsLive();
  const watch = !inp.noInterrupt;
  let arrived = false;

  const steer = (): void => {
    if (toward && me && !arrived) {
      const dx = tx - me.x, dy = ty - me.y;
      if (Math.hypot(dx, dy) < 0.3) { arrived = true; vf.moveX = 0; vf.moveY = 0; }
      else { worldDirToScreen(dx, dy, v2); vf.moveX = v2.x; vf.moveY = v2.y; }
    }
  };
  const begin = (): void => {
    vf.moveX = mv ? mv[0] : 0; vf.moveY = mv ? mv[1] : 0;
    vf.aimX = aim ? aim[0] : 0; vf.aimY = aim ? aim[1] : 0;
    if (aim) { const m = Math.hypot(vf.aimX, vf.aimY); if (m > 1e-6) { vf.aimX /= m; vf.aimY /= m; } }
    vf.hasAimPoint = !!(aimAt && me);
    if (aimAt && me) { vf.aimWX = me.x + aimAt.dx; vf.aimWY = me.y + aimAt.dy; }
    const held = holdM | pressM;
    vf.held = held; vf.pressed = held & ~prevHeld; vf.released = prevHeld & ~held;
    prevHeld = held;
    steer(); install();
  };
  const endTap = (): void => {
    if ((pressM & ~holdM) === 0 || vf.held === holdM) return;
    vf.released |= vf.held & ~holdM; vf.held = holdM; prevHeld = holdM; install();
  };
  const interrupt = (): string | undefined => {
    if (!G.sim.started) return 'title';
    if (G.ui.capturing) return dialogLine || sayLines ? 'dialog' : 'menu';
    if (me && me.player && me.player.downed && !wasDowned) return 'downed';
    if (!watch) return undefined;
    if (me && me.hp < startHp - 0.01) return 'hurt';
    return undefined;
  };
  const scan = (): string | undefined => {
    if (!watch) return undefined;
    if (startFoes === 0 && countHostilesInView() > 0) return 'enemy-sighted';
    if (startPrompts === 0 && promptsLive() > 0) return 'prompt';
    return undefined;
  };

  let why: string | undefined;
  begin();
  if (lock) {
    // The world only moves here: N fixed steps, with the same per-frame order as the real loop (poll -> ui -> sim x2 -> fx).
    const dtFrame = SIM_DT * 2;
    let stalled = 0;
    for (let i = 0; i < steps; i++) {
      if ((i & 1) === 0) { safe(() => G.input.poll()); safe(() => G.ui.update(dtFrame)); }
      if (i === TAP_STEPS) endTap();
      if ((why = interrupt())) break;
      steer(); if (toward) install();
      if (G.time.paused || G.ui.blocking) { if (++stalled > 8) { why = G.time.paused ? 'paused' : 'menu'; break; } }
      else { G.sim.step(); stalled = 0; }
      if ((vf.pressed | vf.released) !== 0) { vf.pressed = 0; vf.released = 0; install(); }
      if ((i & 1) === 1) safe(() => G.fx.update(dtFrame));
      if (i % 12 === 11 && (why = scan())) break;
      if (i % 120 === 119) await sleep(0);                     // stay responsive on long waits
    }
    safe(() => G.ui.update(0));
    safe(() => G.view.render());
    G.time.frame++;
  } else {
    // Real-time mode: the normal frame loop is running the sim; hold the inputs until enough SIM time has passed.
    const deadline = performance.now() + ms * 4 + 3000;
    let tapDone = false, n = 0;
    for (;;) {
      await sleep(8);
      const el = (G.time.now - startNow) * 1000;
      if (!tapDone && el >= TAP_STEPS * SIM_DT * 1000) { tapDone = true; endTap(); }
      steer(); if (toward) install();
      if ((why = interrupt())) break;
      if (++n % 12 === 0 && (why = scan())) break;
      if (el >= ms) break;
      if (performance.now() > deadline) { why = G.time.paused ? 'paused' : 'stalled'; break; }
    }
    release();                                                  // nothing stays held once a real-time act ends
  }
  const res: RunResult = { ms: Math.round((G.time.now - startNow) * 1000) };
  if (why) res.interrupted = why;
  if (toward && arrived) (res as any).arrived = true;
  return res;
}

function release(): void {
  vf.moveX = 0; vf.moveY = 0; vf.aimX = 0; vf.aimY = 0; vf.hasAimPoint = false;
  vf.released = prevHeld; vf.pressed = 0; vf.held = 0; prevHeld = 0;
  if (virtualOn || vf.released) install();
}

function queue<T>(job: () => Promise<T>): Promise<T> {
  const p = chain.then(job, job);
  chain = p.catch(() => undefined);
  return p;
}

function act(input?: AgentInput, ms = 250): Promise<AgentObservation> {
  return queue(async () => {
    const inp = (input && typeof input === 'object' ? input : {}) as AgentInput;
    const dur = Math.min(MAX_MS, Math.max(SIM_DT * 1000, Number(ms) || 0));
    // validate before anything happens so typos never cost game time
    mask(inp.hold, 'hold'); mask(inp.press, 'press'); vec(inp.move, 'move'); vec(inp.aim, 'aim'); rel(inp.toward, 'toward'); rel(inp.aimAt, 'aimAt');
    if (!G.sim.started) {
      const o = observe(); o.acted = { ms: 0, note: "No game is running yet: use gloamwick.ui.actions(['confirm']) on the title menu (see ui.state())." };
      return o;
    }
    if (G.ui.capturing) {
      const sent = toUiActions(inp);
      if (sent.length) await sendUi(sent);
      const o = observe();
      o.acted = { ms: 0, ui: sent, note: sent.length ? 'A dialogue or screen had the controls, so your input was sent to it as menu presses.' : 'A dialogue or screen has the controls: use gloamwick.ui.actions([...]).' };
      return o;
    }
    const opensMenu = (inp.press || []).indexOf('Pause') >= 0 ? 'menu' : (inp.press || []).indexOf('Journal') >= 0 ? 'journal' : null;
    const res = await run(inp, dur, false);
    if (opensMenu && !G.ui.capturing) { await sendUi([opensMenu]); if (G.ui.capturing) res.interrupted = 'menu'; }
    const o = observe(); o.acted = res;
    return o;
  });
}

function advance(ms = 250): Promise<AgentObservation> {
  return queue(async () => {
    const dur = Math.min(MAX_MS, Math.max(SIM_DT * 1000, Number(ms) || 0));
    let res: RunResult;
    if (!G.sim.started || G.ui.blocking || G.time.paused) {
      // the world is held by a menu, a dialogue or the title: only real time can pass (typewriters, fades)
      const t0 = performance.now(), wait = Math.min(dur, 3000);
      while (performance.now() - t0 < wait) { if (lock) safe(() => G.ui.update(1 / 60)); await sleep(16); }
      res = { ms: 0, interrupted: !G.sim.started ? 'title' : G.time.paused ? 'paused' : 'menu' };
    } else res = await run({}, dur, true);
    const o = observe(); o.acted = res;
    return o;
  });
}

function setStepLock(on: boolean): boolean {
  lock = !!on;
  (G as any).agentLock = lock;
  if (!lock) releaseAll();
  return lock;
}

function releaseAll(): void {
  release();
  if (!lock && virtualOn) {
    // hand the slot back to the real devices once the release has been seen by the sim
    setTimeout(() => { if (!lock && prevHeld === 0 && vf.held === 0) { virtualOn = false; safe(() => G.input.setVirtual(0, null)); } }, 60);
  }
}

const HELP = `Gloamwick agent interface v${AGENT_API_VERSION} (window.gloamwick). Full guide: ./AGENTS.md
You play exactly as a person would: read the screen with observe(), press buttons with act(). There are no cheats.
  observe()                 -> JSON of what is on screen: phase, players, entities (dx/dy in tiles from you), interact prompts, dialog, screen, log.
  await act(input, ms)      -> hold an input for ms of GAME time, then returns observe() plus acted:{ms, interrupted?}.
        input = { move:[x,y] | toward:{dx,dy}, aim:[x,y] | aimAt:{dx,dy}, hold:[buttons], press:[buttons], noInterrupt? }
        move/aim are SCREEN space (x right, y down). toward/aimAt use the same dx/dy tiles as observe().
        Returns early on: hurt, enemy-sighted, prompt, dialog, menu, downed.
  await press(button, ms)   -> shorthand for act({press:[button]}, ms).
  await advance(ms)         -> let time pass with nothing pressed.
  await ui.actions([...])   -> menu/dialogue navigation: ${UI_ACTIONS.join(', ')}.
  ui.state()                -> open screen, focused item, dialogue and all overlay text.
  setStepLock(true)         -> the world only moves inside act()/advance() (on automatically with ?agent=1). Take your time.
  releaseAll()              -> let go of everything.
Buttons: ${BTN_NAMES.join(', ')}.
Story: observe().story.completed turns true, the tab title becomes "Gloamwick \u2014 STORY COMPLETE" and the console logs "[gloamwick] MAIN STORY COMPLETE: <ending>".`;

let installed = false;
export function installAgentApi(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  initStoryMeta();
  installTaps();
  const api: AgentApi = {
    version: AGENT_API_VERSION,
    observe,
    act,
    advance,
    press: (btn: BtnName, ms = 120) => act({ press: [btn] }, ms),
    releaseAll,
    setStepLock,
    ui: {
      actions: (names: UiAction[]) => queue(async () => { await sendUi(Array.isArray(names) ? names : [names as unknown as UiAction]); return observe(); }),
      state: uiState,
    },
    help: () => HELP,
  };
  Object.freeze(api.ui); Object.freeze(api);
  window.gloamwick = api;
  // the conventional hook names some harnesses look for
  window.render_game_to_text = () => JSON.stringify(observe());
  window.advanceTime = (ms: number) => advance(ms);
  let wantLock = false;
  try { const q = new URLSearchParams(location.search); wantLock = q.has('agent') && q.get('agent') !== '0'; } catch { /* no location */ }
  if (wantLock) {
    setStepLock(true);
    console.log('[gloamwick] agent mode: the world advances only inside gloamwick.act()/advance(). gloamwick.help() for the manual.');
  }
}
