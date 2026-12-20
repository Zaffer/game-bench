// Goal-directed "human" bot: plays the frozen production build through window.gloamwick only (observe/act/ui.actions).
//   bun tests/play/human.ts [--dir <build>] [--secs 200] [--fresh]
// Resumes the way a person does: the game's own save (localStorage "gloamwick:save:1") is exported to
// tests/out/human-save.json at the end of a run and put back + "Continue" at the start of the next.
// Map knowledge ("the wiki"): the bot path-finds on the published area layouts (src/world builders, pure data, run
// here in bun, never in the page) because observe() reports no terrain. Everything dynamic comes from observe().
import { openGame } from '../harness';
import { existsSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildVale } from '../../src/world/vale';
import { buildChapel, buildBeacon } from '../../src/world/dungeons/index';

const argv = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const DIR = arg('--dir', '/tmp/claude-1000/s/884287991987/scratchpad/frozen3');
const SECS = Number(arg('--secs', '200'));
const OUT = join(import.meta.dir, '..', 'out');
const SAVE = join(OUT, 'human-save.json'), TL = join(OUT, 'human-timeline.log'), MEM = join(OUT, 'human-mem.json');
const FRESH = argv.includes('--fresh');
const VERBOSE = argv.includes('-v');

// ---------------------------------------------------------------- map knowledge
interface Grid { w: number; h: number; solid: Uint8Array; water: Uint8Array; objects: any[]; pois: any[]; arrivals: any }
function grid(b: any): Grid {
  const a = b.area, n = a.w * a.h, solid = new Uint8Array(n), water = new Uint8Array(n);
  for (let i = 0; i < n; i++) { solid[i] = a.flags[i] & 1; water[i] = a.flags[i] & 24 ? 1 : 0; }
  return { w: a.w, h: a.h, solid, water, objects: b.objects, pois: b.pois, arrivals: b.arrivals || {} };
}
const GRIDS: Record<string, Grid> = { vale: grid(buildVale()), chapel: grid(buildChapel()), beacon: grid(buildBeacon()) };
const blockedTmp: Record<string, Map<number, number>> = { vale: new Map(), chapel: new Map(), beacon: new Map() };
function areaKey(name: string): string {
  const n = (name || '').toLowerCase();
  if (n.includes('chapel')) return 'chapel'; if (n.includes('beacon') || n.includes('tower')) return 'beacon';
  return 'vale';
}
let now = 0;
function isSolid(g: Grid, k: string, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return true;
  const i = y * g.w + x; if (g.solid[i]) return true;
  const t = blockedTmp[k].get(i); return t !== undefined && t > now;
}
function astar(k: string, sx: number, sy: number, tx: number, ty: number): [number, number][] | null {
  const g = GRIDS[k], W = g.w, N = g.w * g.h;
  sx |= 0; sy |= 0; tx |= 0; ty |= 0;
  // snap the target to the nearest free cell
  if (isSolid(g, k, tx, ty)) { let best = -1, bd = 1e9; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { if (!isSolid(g, k, tx + dx, ty + dy)) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = (ty + dy) * W + tx + dx; } } } if (best < 0) return null; tx = best % W; ty = (best / W) | 0; }
  const gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap: number[] = [], hf: number[] = [];
  const push = (i: number, f: number) => { let c = heap.length; heap.push(i); hf.push(f); while (c > 0) { const p = (c - 1) >> 1; if (hf[p] <= f) break; heap[c] = heap[p]; hf[c] = hf[p]; c = p; } heap[c] = i; hf[c] = f; };
  const pop = (): number => { const top = heap[0], li = heap.pop()!, lf = hf.pop()!; const n = heap.length; if (n) { let c = 0; for (;;) { let l = c * 2 + 1; if (l >= n) break; if (l + 1 < n && hf[l + 1] < hf[l]) l++; if (hf[l] >= lf) break; heap[c] = heap[l]; hf[c] = hf[l]; c = l; } heap[c] = li; hf[c] = lf; } return top; };
  const s = sy * W + sx, t = ty * W + tx; gs[s] = 0; push(s, 0);
  let it = 0;
  while (heap.length && it++ < 400000) {
    const i = pop(); if (closed[i]) continue; closed[i] = 1; if (i === t) break;
    const x = i % W, y = (i / W) | 0;
    for (let d = 0; d < 8; d++) {
      const dx = [1, -1, 0, 0, 1, 1, -1, -1][d], dy = [0, 0, 1, -1, 1, -1, 1, -1][d], xx = x + dx, yy = y + dy;
      if (isSolid(g, k, xx, yy)) continue;
      if (d >= 4 && (isSolid(g, k, x + dx, y) || isSolid(g, k, x, y + dy))) continue;
      const j = yy * W + xx; if (closed[j]) continue;
      let c = d >= 4 ? 1.414 : 1;
      if (g.water[j]) c += 2.5;
      // keep off walls
      if (isSolid(g, k, xx + 1, yy) || isSolid(g, k, xx - 1, yy) || isSolid(g, k, xx, yy + 1) || isSolid(g, k, xx, yy - 1)) c += 1.2;
      const ng = gs[i] + c; if (ng < gs[j]) { gs[j] = ng; from[j] = i; push(j, ng + Math.hypot(tx - xx, ty - yy)); }
    }
  }
  if (from[t] < 0 && s !== t) return null;
  const path: [number, number][] = []; for (let i = t; i >= 0 && i !== s; i = from[i]) path.push([i % W + 0.5, ((i / W) | 0) + 0.5]);
  return path.reverse();
}
function los(k: string, x0: number, y0: number, x1: number, y1: number): boolean {
  const g = GRIDS[k], d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d * 4);
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    for (const [ox, oy] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) if (isSolid(g, k, Math.floor(x + ox), Math.floor(y + oy))) return false; }
  return true;
}

// ---------------------------------------------------------------- session
const s = await openGame({ dir: DIR, query: 'agent=1', viewport: { width: 1280, height: 720 } });
if (!FRESH && existsSync(SAVE)) {
  const sv = JSON.parse(readFileSync(SAVE, 'utf8'));
  await s.page.evaluate((kv: Record<string, string>) => { for (const k in kv) localStorage.setItem(k, kv[k]); }, sv);
  await s.page.reload({ waitUntil: 'load' }); await s.page.waitForFunction('!!window.gloamwick');
}
const mem: { picked: string[]; lamps: string[]; deaths: number; kindlings: number; kills: number; notes: Record<string, any> } =
  !FRESH && existsSync(MEM) ? JSON.parse(readFileSync(MEM, 'utf8')) : { picked: [], lamps: [], deaths: 0, kindlings: 0, kills: 0, notes: {} };
const picked = new Set<string>(mem.picked);
const A = <T = any>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick; ${code} })()`);
const obs = () => A(`return A.observe()`);
const act = (inp: any, ms: number) => A(`return await A.act(${JSON.stringify(inp)}, ${ms})`);
const ui = (names: string[]) => A(`return await A.ui.actions(${JSON.stringify(names)})`);
const uiState = () => A(`return A.ui.state()`);
let lastClock = '';
function tl(msg: string): void { const line = `[${lastClock || '--:--'}] ${msg}`; console.log(line); appendFileSync(TL, line + '\n'); }
if (FRESH) writeFileSync(TL, '');
let shotN = Number(mem.notes.shotN || 0);
async function shot(name: string): Promise<void> { shotN++; mem.notes.shotN = shotN; await A(`await A.advance(34)`).catch(() => 0); await s.screenshot(`human-${String(shotN).padStart(2, '0')}-${name}`); }

// ---------------------------------------------------------------- dialogue + menus
/** Preferred answers (regex on choice text), tried in order; otherwise the first choice not picked before, else the last. */
const PREFER: RegExp[] = [];
const AVOID: RegExp[] = [/Stand the night|card|vigil|play a hand|bout|fight in the pit|buy|sell|trade|wares/i];
async function handleDialog(o: any): Promise<void> {
  const d = o.dialog; if (!d) return;
  if (d.typing) { await ui(['confirm']); return; }
  const ch = d.choices as any[] | undefined;
  if (ch && ch.length) {
    const key = (c: any) => (d.speaker || '') + '|' + c.text;
    let i = ch.findIndex(c => !c.disabled && PREFER.some(r => r.test(c.text)));
    if (i < 0) i = ch.findIndex(c => !c.disabled && !picked.has(key(c)) && !AVOID.some(r => r.test(c.text)));
    if (i < 0) { i = ch.length - 1; while (i > 0 && ch[i].disabled) i--; }
    picked.add(key(ch[i]));
    tl(`choice (${d.speaker || '?'}): ${ch.map((c, j) => (j === i ? '>' : '') + (c.disabled ? '~' : '') + c.text.slice(0, 34)).join(' / ').slice(0, 230)}`);
    const f = d.focus ?? 0, moves: string[] = [];
    for (let k = f; k < i; k++) moves.push('down'); for (let k = f; k > i; k--) moves.push('up'); moves.push('confirm');
    await ui(moves);
  } else {
    if (VERBOSE) console.log(`   "${(d.speaker || '') + ': ' + String(d.text).slice(0, 110)}"`);
    await ui(['confirm']);
  }
}
async function menuPick(label: RegExp, maxMoves = 12): Promise<boolean> {
  for (let i = 0; i < maxMoves; i++) {
    const st = await uiState();
    if (st.focused && label.test(st.focused)) { await ui(['confirm']); return true; }
    await ui(['down']);
  }
  return false;
}
let wantLampMenu: 'rest' | 'kindle' | 'dawn' | 'dusk' | null = null;
async function handleMenu(o: any): Promise<void> {
  const st = await uiState(); const id = st.screen || (o.screen && o.screen.id) || '';
  if (id === 'waylamp') {
    const p = o.players && o.players[0];
    let want = wantLampMenu || 'rest'; wantLampMenu = null;
    if (want === 'rest' && p && (mem.notes.freeKindle || p.wax >= (mem.notes.kindleCost || 60)) && !mem.notes.kindleTried) want = 'kindle';
    tl(`waylamp menu -> ${want}  (wax ${p && p.wax})`);
    if (want === 'kindle') { mem.notes.kindleTried = 1; if (await menuPick(/^Kindle/)) return; }
    if (want === 'dawn') { if (await menuPick(/^Wait until dawn/)) return; }
    if (want === 'dusk') { if (await menuPick(/^Wait until dusk/)) return; }
    mem.notes.kindleTried = 0;
    if (await menuPick(/^Rest/)) { mem.notes.rested = now; return; }
  } else if (/kindle/i.test(id)) {
    console.log('   KINDLE SCREEN:', JSON.stringify(st.text).slice(0, 700), '| focus:', st.focused);
    await kindleScreen(st); return;
  } else console.log('   menu?', id, '|', String(st.text).slice(0, 300), '| focus:', st.focused);
  await ui(['cancel']);
}
async function kindleScreen(st: any): Promise<void> {
  // spend while the screen lets us (alternating Vigor and Edge), then leave
  for (let n = 0; n < 6; n++) {
    const before = String(st.text);
    if (mem.kindlings % 2 === 1 && /^Vigor/.test(String(st.focused))) { await ui(['down', 'down']); }
    const f = (await uiState()).focused;
    await ui(['confirm']); const a = await uiState();
    if (!a.screen || String(a.text) === before) break;
    mem.kindlings++; tl(`KINDLED (#${mem.kindlings}) ${String(f).slice(0, 40)}`); st = a;
    if (!/kindle/i.test(String(a.screen))) { await ui(['confirm']); st = await uiState(); if (!st.screen) return; }
  }
  for (let i = 0; i < 3; i++) { const b = await uiState(); if (!b.screen) break; await ui(['cancel']); }
}

// ---------------------------------------------------------------- goals
interface Goal { name: string; area: string; x: number; y: number; r?: number; talk?: RegExp; then?: () => void; wait?: 'night' | 'day' }
const obj = (id: string, k = 'vale') => { const o = GRIDS[k].objects.find(o => o.id === id || o.npcId === id || o.id === 'npc:' + id || o.id === 'trigger:' + id); if (!o) throw new Error('no object ' + id); return o; };
const poi = (id: string, k = 'vale') => { const o = GRIDS[k].pois.find(p => p.id === id); if (!o) throw new Error('no poi ' + id); return o; };
function goalFor(o: any, k: string): Goal | null {
  const t = String(o.objective || '');
  const at = (name: string, p: { x: number; y: number }, extra: Partial<Goal> = {}): Goal => ({ name, area: 'vale', x: p.x, y: p.y, ...extra });
  if (k !== 'vale') return dungeonGoal(o, k, t);
  const N = mem.notes;
  if (/Follow the Tallow Road/i.test(t)) return mem.lamps.length ? at('village gate', obj('village_gate'), { r: 1.5 }) : at('road waylamp', obj('lamp:tallow_road'), { r: 1.6 });
  if (/Sabine|elders|inn\b|Guttered/i.test(t)) return at('sabine', obj('sabine'), { talk: /./, r: 1.6 });
  if (/Ask Odile/i.test(t)) return at('odile', obj('odile'), { talk: /./, r: 1.6 });
  if (/Ask Brannoch/i.test(t)) return at('brannoch', obj('brannoch'), { talk: /./, r: 1.6 });
  if (/Meet Odile at the marsh edge/i.test(t)) return at('marsh edge', poi('marsh_edge'), { talk: /Talk|Odile/, r: 2 });
  if (/Cross the Saltmarsh/i.test(t)) return N.fenwick ? at('chapel door', obj('door:chapel'), { talk: /./, r: 1.6 }) : at('fenwick farm', obj('fenwick'), { talk: /./, r: 1.8, then: () => { N.fenwick = 1; } });
  if (/crypt|First Flame/i.test(t) && !/lantern/i.test(t)) return at('chapel door', obj('door:chapel'), { talk: /./, r: 1.6 });
  if (/glowing spoor/i.test(t)) return N.thornLamp ? at('hart glade', poi('hart_glade'), { r: 2 }) : at('thornwood lamp', obj('lamp:thorn_gate'), { r: 1.6, then: () => { N.thornLamp = 1; } });
  if (/Track the Glimmerhart|Decide what the hart|Hold the glade/i.test(t)) return at('hart glade', poi('hart_glade'), { r: 2 });
  if (/Tell Sabine/i.test(t)) return at('sabine', obj('sabine'), { talk: /./, r: 1.6 });
  if (/Find Marta/i.test(t) && !N.sabine2) return at('sabine', obj('sabine'), { talk: /./, r: 1.6, then: () => { N.sabine2 = 1; } });
  if (/Keeper's Rise|Beacon tower|lamp room|Find Marta/i.test(t)) return N.riseFoot ? at('beacon door', obj('door:beacon'), { talk: /./, r: 1.6, wait: 'night' }) : at('rise foot', obj('lamp:rise_foot'), { r: 1.6, then: () => { N.riseFoot = 1; if (o.time && /day|dawn/.test(o.time.phase)) wantLampMenu = 'dusk'; } });
  // a finished lead whose line is still pinned: take the next one (the journal lists them; Brannoch is at the inn)
  if (/in your lantern/i.test(t)) return at('brannoch', obj('brannoch'), { talk: /./, r: 1.6 });
  if (/Beacon has its oil|glimmercap|lens is cast/i.test(t)) return at('sabine', obj('sabine'), { talk: /./, r: 1.6 });
  return null;
}
function dungeonGoal(o: any, k: string, t: string): Goal | null {
  const g = GRIDS[k], N = mem.notes, p = o.players[0];
  const O = (id: string) => { const q = g.objects.find(o => o.id === id) || g.pois.find(o => o.id === id); if (!q) throw new Error('no ' + id); return q; };
  const use = (id: string, extra: Partial<Goal> = {}): Goal => ({ name: id, area: k, x: O(id).x, y: O(id).y, r: 1.7, talk: /./, ...extra });
  if (k === 'chapel') {
    if (!/Saltmarsh|crypt|Reach the First Flame/i.test(t)) return use('chapel_exit');
    if (!N.chapelLever) return use('chapel_lever', { then: () => { N.chapelLever = 1; } });
    if (!N.cryptLamp && p.y > 24) return { name: 'crypt stair', area: k, x: 28, y: 24, r: 1.2, then: () => { N.cryptLamp = 1; } };
    return { name: 'flame_altar', area: k, x: 28, y: 2, r: 0.6 };
  }
  if (k === 'beacon') {
    if (o.story && o.story.completed) return use('beacon_exit');
    if (p.y < 22.5) return { name: 'beacon_hearth', area: k, x: 24, y: 10, r: 0.6 };
    if (p.x < 19.5) return use('beacon_stair_1_up');
    if (p.x < 37) return use('beacon_stair_2_up');
    return use('beacon_stair_3_up');
  }
  return null;
}

// ---------------------------------------------------------------- main loop
let path: [number, number][] | null = null, pathGoal = '', pathAt = 0;
let lastPos = { x: 0, y: 0, t: 0 }, stuckN = 0;
let lastObjective = '', lastArea = '', lastHp = -1, lastBoss = '', lastStory = false;
const talkedAt: Record<string, number> = {};
let lampTry: Record<string, number> = {};
const t0 = Date.now();
const hostiles = (o: any) => ((o.entities || []) as any[]).filter(e => e.hostile && !e.dead && e.kind === 'mob');
let seenIds = new Map<number, string>(); const seenLog = new Set<string>();

async function fight(o: any, p: any, foes: any[]): Promise<boolean> {
  const f = foes[0]; if (!f) return false;
  const boss = !!o.boss;
  if (f.dist > (boss ? 14 : 6.5)) return false;
  const away = { dx: -f.dx / (f.dist || 1) * 3, dy: -f.dy / (f.dist || 1) * 3 };
  const side = { dx: -f.dy / (f.dist || 1) * 3, dy: f.dx / (f.dist || 1) * 3 };
  // telegraphed ground attacks on me
  const tele = ((o.telegraphs || []) as any[]).find(t => t.inMs < 450 && Math.hypot(t.dx, t.dy) < (t.r || 1.5) + 0.6);
  const threat = foes.find(e => e.windup && e.dist < 3.0);
  if ((tele || threat) && p.stamina >= 18) {
    const src = tele || threat; const d = Math.hypot(src.dx, src.dy) || 1;
    const dir = d < 0.4 ? side : { dx: -src.dx / d * 3 + side.dx * 0.5, dy: -src.dy / d * 3 + side.dy * 0.5 };
    await act({ toward: dir, press: ['Dodge'], noInterrupt: true }, 330); return true;
  }
  if (p.hp < p.maxHp * 0.45 && p.flask > 0) {
    if (f.dist < 3) await act({ toward: away, press: ['Dodge'], noInterrupt: true }, 300);
    await act({ toward: away, press: ['Flask'], noInterrupt: true }, 700); tl(`flask (hp ${p.hp}/${p.maxHp}, left ${p.flask - 1})`); return true;
  }
  if (f.dist > 1.7) {
    const art = (p.arts || []).find((a: any) => a.ready);
    if (art && f.dist < 5) { await act({ aimAt: { dx: f.dx, dy: f.dy }, press: [art.btn] }, 260); return true; }
    await act({ toward: { dx: f.dx * 0.8, dy: f.dy * 0.8 }, aimAt: { dx: f.dx, dy: f.dy } }, 180); return true;
  }
  if (p.stamina < 8) { await act({ toward: away }, 300); return true; }
  await act({ aimAt: { dx: f.dx, dy: f.dy }, press: [f.staggered ? 'Heavy' : 'Attack'] }, 170);
  return true;
}

async function navigate(o: any, p: any, k: string, goal: Goal): Promise<void> {
  const d = Math.hypot(goal.x + 0.5 - p.x, goal.y + 0.5 - p.y);
  const key = goal.name + '@' + k;
  if (!path || pathGoal !== key || now - pathAt > 6) {
    path = astar(k, p.x, p.y, goal.x, goal.y); pathGoal = key; pathAt = now;
    if (!path) { tl(`!! no path to ${goal.name} from ${p.x},${p.y}`); await act({ move: [Math.random() * 2 - 1, Math.random() * 2 - 1] }, 400); return; }
  }
  // drop reached nodes, then head for the furthest node in a straight clear line
  while (path.length > 1 && Math.hypot(path[0][0] - p.x, path[0][1] - p.y) < 0.8) path.shift();
  let pick = 0; for (let i = Math.min(path.length - 1, 9); i > 0; i--) if (los(k, p.x, p.y, path[i][0], path[i][1])) { pick = i; break; }
  if (pick > 0) path.splice(0, pick);
  const n = path[0] || [goal.x + 0.5, goal.y + 0.5];
  const r = await act({ toward: { dx: n[0] - p.x, dy: n[1] - p.y } }, d < 3 ? 160 : 420);
  const q = r.players && r.players[0]; if (!q) return;
  if (Math.hypot(q.x - lastPos.x, q.y - lastPos.y) > 0.5) { lastPos = { x: q.x, y: q.y, t: r.t }; stuckN = 0; }
  else if (r.t - lastPos.t > 1.2 && r.phase === 'playing') {
    stuckN++; lastPos.t = r.t;
    const m = Math.hypot(n[0] - q.x, n[1] - q.y) || 1, bx = Math.floor(q.x + (n[0] - q.x) / m), by = Math.floor(q.y + (n[1] - q.y) / m);
    // something not on the map is in the way (a prop, a cart, a shut gate): remember it for a while and go round
    const props = ((r.entities || []) as any[]).filter(e => e.kind === 'prop' && e.dist < 1.6);
    for (const e of props) blockedTmp[k].set(Math.floor(q.y + e.dy) * GRIDS[k].w + Math.floor(q.x + e.dx), now + 120);
    if (bx !== Math.floor(q.x) || by !== Math.floor(q.y)) blockedTmp[k].set(by * GRIDS[k].w + bx, now + 60);
    if (stuckN % 3 === 0) tl(`stuck x${stuckN} at ${q.x},${q.y} -> ${goal.name}; props near: ${props.map(e => e.def).join(',')}`);
    path = null;
    await act({ move: [Math.random() * 2 - 1, Math.random() * 2 - 1], press: stuckN > 2 ? ['Dodge'] : [], noInterrupt: true }, 300);
  }
}

async function finish(code = 0): Promise<never> {
  try {
    const kv = await s.page.evaluate(() => { const o: Record<string, string> = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('gloamwick')) o[k] = localStorage.getItem(k)!; } return o; });
    if (kv['gloamwick:save:1']) writeFileSync(SAVE, JSON.stringify(kv));
    mem.picked = [...picked]; writeFileSync(MEM, JSON.stringify(mem));
    const o = await obs(); const p = o.players && o.players[0];
    tl(`run end: area=${o.area} pos=${p && p.x},${p && p.y} hp=${p && p.hp}/${p && p.maxHp} wax=${p && p.wax} kindled=${p && p.kindled} obj="${o.objective}" story=${JSON.stringify(o.story)} deaths=${mem.deaths} kindlings=${mem.kindlings} title="${await s.page.title()}"`);
    console.log('LOG', JSON.stringify(o.log)); console.log('ERRORS', s.errors.slice(0, 6).join('\n').slice(0, 800));
    console.log('CONSOLE', s.console.filter(l => /STORY|gloamwick\]/.test(l)).slice(-5).join('\n'));
    await s.screenshot('human-last');
  } catch (e) { console.log('finish error', e); }
  await s.close(); process.exit(code);
}

// title
{ let o = await obs(); let n = 0;
  while (o.phase === 'title' && n++ < 20) { const st = await uiState(); if (n === 1) tl(`title: focused "${st.focused}"`); await ui(['confirm']); await s.sleep(400); o = await obs(); }
  if (FRESH) await shot('start'); }

let idle = 0, loops = 0, noPrompt = 0;
while (Date.now() - t0 < SECS * 1000) {
  loops++;
  let o: any; try { o = await obs(); } catch (e) { console.log('observe failed', e); break; }
  now = o.t; if (o.time) lastClock = o.time.clock + ' ' + o.time.phase[0];
  const p = o.players && o.players[0];
  const k = areaKey(o.area || '');
  if (o.area !== lastArea) { tl(`AREA: ${o.area}`); lastArea = o.area; path = null; await shot('area-' + k); }
  if (o.objective !== lastObjective) { tl(`OBJECTIVE: ${o.objective}  @${p && p.x},${p && p.y}`); lastObjective = o.objective; path = null; await shot('obj'); }
  if (o.boss && o.boss.name !== lastBoss) { lastBoss = o.boss.name; tl(`BOSS: ${o.boss.name}`); await shot('boss'); }
  if (!o.boss && lastBoss) { tl(`boss bar gone: ${lastBoss}`); lastBoss = ''; await shot('boss-over'); }
  if (o.story && o.story.completed && !lastStory) { lastStory = true; tl(`STORY COMPLETE: ${o.story.ending} title="${await s.page.title()}"`); await shot('complete'); }
  for (const l of (o.log || [])) { const key = l.t + l.text; if (!seenLog.has(key)) { seenLog.add(key); if (/free kindling/i.test(l.text)) mem.notes.freeKindle = 1; if (l.kind === 'banner' || VERBOSE) tl(`  log[${l.kind}]: ${l.text.slice(0, 120)}`); } }
  // kills
  for (const e of (o.entities || [])) if (e.kind === 'mob' && e.dead && seenIds.has(e.id)) { seenIds.delete(e.id); mem.kills++; if (/boss/.test(e.def)) tl(`KILL boss ${e.def}`); }
  for (const e of hostiles(o)) seenIds.set(e.id, e.def);

  if (o.phase === 'title') { await ui(['confirm']); await s.sleep(300); continue; }
  if (o.phase === 'dialog') { await handleDialog(o); continue; }
  if (o.phase === 'menu') { await handleMenu(o); await s.sleep(60); continue; }
  if (!p) { await A(`await A.advance(200)`); continue; }
  if (o.phase === 'downed') {
    if (lastHp !== -99) { mem.deaths++; tl(`DOWNED (#${mem.deaths}) at ${p.x},${p.y}`); await shot('downed'); lastHp = -99; }
    await act({ hold: ['Interact'], noInterrupt: true }, 1500); continue;
  }
  if (lastHp === -99) { tl(`up again at ${p.x},${p.y} hp ${p.hp}`); path = null; A(`A.releaseAll()`); }
  lastHp = p.hp;

  // 1. fight what is close
  // only what can actually be reached: things seen through a wall (the next room, the next floor) are not a fight yet
  const foes = hostiles(o).filter((e: any) => e.dist < 1.8 || los(k, p.x, p.y, p.x + e.dx, p.y + e.dy));
  if (await fight(o, p, foes)) { idle = 0; continue; }

  // 2. prompts in reach: kindle dark waylamps, rest at lit ones when it helps
  const prompts = (o.interact || []) as any[];
  const kp = prompts.find(q => /^Kindle/i.test(q.text));
  if (kp) { const id = k + ':' + Math.round(p.x + kp.dx) + ',' + Math.round(p.y + kp.dy);
    if ((lampTry[id] || 0) < 4) { lampTry[id] = (lampTry[id] || 0) + 1; await act({ hold: ['Interact'], noInterrupt: true }, 1300); A(`A.releaseAll()`); const o2 = await obs(); if (!(o2.interact || []).some((q: any) => /^Kindle/i.test(q.text))) { tl(`kindled waylamp at ${id}`); mem.lamps.push(id); await shot('waylamp'); } continue; } }
  const rp = prompts.find(q => /^Rest/i.test(q.text));
  if (rp && (p.hp < p.maxHp * 0.7 || p.flask < p.maxFlask || mem.notes.freeKindle || p.wax >= (mem.notes.kindleCost || 60)) && now - (mem.notes.restAt || -999) > 20) { mem.notes.restAt = now; await act({ press: ['Interact'] }, 200); continue; }

  // 2b. the hunt: the hart does not fight until struck
  const hart = ((o.entities || []) as any[]).find(e => /glimmerhart/.test(e.def) && !e.hostile && !e.dead);
  if (hart && /hart|Glimmerhart/i.test(String(o.objective))) { if (hart.dist > 1.6) await act({ toward: { dx: hart.dx * 0.85, dy: hart.dy * 0.85 } }, 250); else { tl('striking the hart'); await act({ aimAt: { dx: hart.dx, dy: hart.dy }, press: ['Attack'] }, 220); } continue; }
  if (wantLampMenu && rp) { await act({ press: ['Interact'] }, 200); continue; }

  // 3. the objective
  const goal = goalFor(o, k);
  if (!goal) { idle++; if (idle % 40 === 1) tl(`?? no goal for objective "${o.objective}" in ${o.area} at ${p.x},${p.y}; prompts ${JSON.stringify(prompts)}`); await A(`await A.advance(300)`); if (idle > 200) break; continue; }
  const d = Math.hypot(goal.x + 0.5 - p.x, goal.y + 0.5 - p.y);
  // a dark waylamp in view: go and kindle it (a person would)
  const lamp = ((o.entities || []) as any[]).find(e => e.def === 'waylamp' && e.dist < 9 && e.dist > 1.2 && !mem.lamps.includes(k + ':' + Math.round(p.x + e.dx) + ',' + Math.round(p.y + e.dy)) && (lampTry['v' + e.id] || 0) < 60);
  if (lamp && d > 3) { lampTry['v' + lamp.id] = (lampTry['v' + lamp.id] || 0) + 1; await navigate(o, p, k, { name: 'lamp' + lamp.id, area: k, x: Math.floor(p.x + lamp.dx), y: Math.floor(p.y + lamp.dy) + 1 }); continue; }
  if (d <= (goal.r || 1.5) + 0.4) {
    const tp = goal.talk ? prompts.find(q => goal.talk!.test(q.text) && !/^(Rest|Kindle|Snuff|Light)$/i.test(q.text)) : null;
    const tkey = goal.name + '|' + lastObjective;
    if (tp && now - (talkedAt[tkey] || -99) > 4) { talkedAt[tkey] = now; tl(`interact "${tp.text}" at ${goal.name}`); await act({ press: ['Interact'] }, 250); if (goal.then) goal.then(); continue; }
    if (!goal.talk && goal.then) { goal.then(); continue; }
    if (goal.talk && !tp) { // in reach by the map, but no prompt: try the other sides of it, facing it
      noPrompt++; if (noPrompt % 40 === 1) tl(`no prompt at ${goal.name} (me ${p.x},${p.y}); near: ${JSON.stringify((o.entities || []).filter((e: any) => e.dist < 3).map((e: any) => [e.kind, e.def, e.dx, e.dy, e.hostile ? 'H' : '']))} prompts ${JSON.stringify(prompts)} log ${JSON.stringify((o.log || []).slice(-1))}`);
      const offs = [[-1, 0], [0, 1], [1, 0], [0, -1]].filter(([ox, oy]) => !isSolid(GRIDS[k], k, Math.floor(goal.x) + ox, Math.floor(goal.y) + oy));
      if (offs.length) { const [ox, oy] = offs[Math.floor(noPrompt / 6) % offs.length]; const sx = Math.floor(goal.x) + ox + 0.5, sy = Math.floor(goal.y) + oy + 0.5;
        if (Math.hypot(sx - p.x, sy - p.y) > 0.35) await act({ toward: { dx: sx - p.x, dy: sy - p.y }, noInterrupt: true }, 220);
        else await act({ move: [0, 0], aimAt: { dx: goal.x + 0.5 - p.x, dy: goal.y + 0.5 - p.y }, toward: { dx: (goal.x + 0.5 - p.x) * 0.3, dy: (goal.y + 0.5 - p.y) * 0.3 }, noInterrupt: true }, 160);
        continue; }
    }
    if (d > 0.9) { await act({ toward: { dx: goal.x + 0.5 - p.x, dy: goal.y + 0.5 - p.y } }, 200); continue; }
    idle++; await A(`await A.advance(250)`);
    if (idle > 3000) { tl('gave up waiting'); break; }
    if (idle % 60 === 1) tl(`waiting at ${goal.name} (${p.x},${p.y}) obj "${o.objective}" prompts ${JSON.stringify(prompts.map(q => q.text))}`);
    continue;
  }
  idle = 0; await navigate(o, p, k, goal);
}
await finish(0);
