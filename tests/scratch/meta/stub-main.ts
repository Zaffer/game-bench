// Stand-in boot used ONLY to exercise src/meta/** before the real modules exist.
// Mirrors src/main.ts but with minimal fake services that follow the contract.
import { G } from '../../../src/core/game';
import { Btn, SIM_DT, emptyFrame, screenDirToWorld, type Entity, type InputFrame, type UiAction, type DialogLine, type Area } from '../../../src/core/types';
import { createSave } from '../../../src/meta/save';
import { initMeta } from '../../../src/meta/index';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;
uiRoot.style.cssText = 'position:fixed;inset:0;color:#f5a93b;font:16px monospace;padding:16px';

function ent(id: number, kind: Entity['kind'], def: string, x: number, y: number, team: number): Entity {
  return { id, kind, def, x, y, z: 0, vx: 0, vy: 0, vz: 0, radius: 0.3, height: 1.4, facing: 0, team, sprite: '', frame: null, anim: 'idle', animFrame: 0,
    flash: 0, tint: 0xffffff, alpha: 1, scale: 1, accent: 0, shadow: 0.3, shake: 0, light: null, emissive: false, outline: 0, hidden: false, hp: 100, maxHp: 100,
    dead: false, remove: false, freeze: 0 };
}
const area: Area = { id: 'stub', name: 'Stubfield', w: 40, h: 40, outdoor: true, ground: new Uint8Array(1600), variant: new Uint8Array(1600), flags: new Uint8Array(1600),
  elev: new Uint8Array(1600), fog: new Float32Array(1600), decos: [], decoVersion: 0, tilesVersion: 0, entities: [], ambient: null };
G.area = area; G.areas = { stub: area };

// ---- input ----
const frames: InputFrame[] = [emptyFrame()]; let virt: InputFrame | null = null; const uiQ: UiAction[] = [];
const keyUi: Record<string, UiAction> = { Enter: 'confirm', ArrowUp: 'up', ArrowDown: 'down', Escape: 'menu' };
window.addEventListener('keydown', (e: KeyboardEvent) => { const a = keyUi[e.code]; if (a) uiQ.push(a); });
let consumes = 0;
G.input = {
  init() {}, poll() {}, localSlots: () => 1,
  frame: () => virt ?? frames[0],
  consume() { consumes++; const f = virt ?? frames[0]; f.pressed = 0; f.released = 0; },
  device: () => 'kbm', glyph: (_s, b) => b, uiActions() { return uiQ.splice(0); },
  uiCapture: false, rumble() {}, setVirtual(_s, f) { virt = f; }, onJoinRequest: null, setTouchVisible() {}, pointer: () => null,
};
// ---- sim ----
const world = { x: 0, y: 0 }; let attacks = 0, heavyReleases = 0; let pos = { x: 10, y: 10 }; let wolf: Entity;
G.sim = {
  started: false, init() {},
  newGame() {
    area.entities.length = 0; G.players.length = 0; G.time.now = 0; pos = { x: 10, y: 10 };
    const p = ent(1, 'player', 'lamplighter', 10, 10, 1);
    p.player = { slot: 0, name: 'Wren', color: 0xf5a93b, local: true, inputSlot: 0, stamina: 100, maxStamina: 100, flame: 2, maxFlame: 5, flask: 3, maxFlask: 3, wax: 12,
      downed: false, reviveT: 0, lanternOn: true, arts: [{ id: 'flare', name: 'Flare', icon: '', cd: 0, cdMax: 4, cost: 1 }, null, null], quick: null, weapon: 'sabre', weaponName: 'Lamplighter\'s Sabre', weaponIcon: '',
      statuses: [], streak: 0, kindled: 0 };
    wolf = ent(2, 'mob', 'fogwolf', 13, 10, 2); wolf.hp = 60; wolf.anim = 'windup';
    const far = ent(3, 'mob', 'offscreen_thing', 38, 38, 2);
    const npc = ent(4, 'npc', 'keeper', 9, 12, 4); (npc as any).name = 'Keeper Odalys';
    area.entities.push(p, wolf, far, npc); G.players.push(p);
    this.started = true;
  },
  continueGame() { if (!G.save.load()) return false; this.started = true; return true; },
  step() {
    G.time.now += SIM_DT; G.time.step++;
    const p = G.players[0]; if (!p) return;
    const f = G.input.frame(0);
    screenDirToWorld(f.moveX, f.moveY, world);
    p.x += world.x * 4.6 * SIM_DT; p.y += world.y * 4.6 * SIM_DT;
    if (f.pressed & Btn.Attack) { attacks++; G.fx.telegraph('circle', wolf.x, wolf.y, { r: 1.5 }, 0.6); }
    if (f.released & Btn.Heavy) heavyReleases++;
    if (f.pressed & Btn.Interact && Math.hypot(p.x - 9, p.y - 12) < 2) { G.ui.say([{ speaker: 'Keeper Odalys', text: 'You took your time, lamplighter.' }, { speaker: 'Keeper Odalys', text: 'Will you kindle the Beacon?', choices: [{ text: 'Aye.' }, { text: 'Not yet.' }] }]).then(i => { if (i === 0) G.events.emit('storyComplete', { ending: 'kindled' }); }); }
    if (Math.hypot(p.x - 9, p.y - 12) < 2) G.ui.prompt(9, 12, 1, 'Speak', 'Interact', 0);
    if (G.time.now > 2 && G.time.now < 2 + SIM_DT * 1.5 && Math.hypot(p.x - wolf.x, p.y - wolf.y) < 1.5) p.hp -= 10;
    G.input.consume(0);
  },
  spawn: () => { throw new Error('no'); }, addPlayer: () => G.players[0], removePlayer() {}, damage() {}, setArea() {},
  query: () => 0, los: () => true, walkable: () => true, entityById: () => null,
};
(G.sim as any).debugCounts = () => ({ attacks, heavyReleases, consumes });
// ---- render / fx / audio ----
G.renderer = { viewW: 480, viewH: 270, scale: 2 } as any;
G.fx = { update() {}, telegraph() {}, shake() {}, burst() {}, slash() {}, floatText() {}, screenFlash() {}, draw() {}, clear() {} } as any;
G.view = { init() {}, render() {}, camera: { get x() { return G.players[0]?.x ?? 10; }, get y() { return G.players[0]?.y ?? 10; }, z: 0, zoom: 1 }, snap() {} } as any;
G.audio = { update() {} } as any;
// ---- ui ----
let dlg: { line: DialogLine; res: (n: number) => void; focus: number } | null = null; let title = true; let titleFocus = 0;
const titleItems = ['New Game', 'Continue', 'Exit'];
function paint() {
  if (title) uiRoot.innerHTML = '<h1 id="t">GLOAMWICK</h1>' + titleItems.map((t, i) => `<div class="${i === titleFocus ? 'gw-focus' : ''}">${t}</div>`).join('');
  else if (dlg) uiRoot.innerHTML = `<div class="dialog"><b>${dlg.line.speaker ?? ''}</b><p>${dlg.line.text}</p>${(dlg.line.choices ?? []).map((c, i) => `<div class="${i === dlg!.focus ? 'gw-focus' : ''}">${c.text}</div>`).join('')}</div>`;
  else uiRoot.innerHTML = `<div id="hud">hp ${G.players[0]?.hp}</div>`;
}
G.ui = {
  init() { paint(); },
  update() {
    for (const a of G.input.uiActions()) {
      if (title) {
        if (a === 'down') titleFocus = (titleFocus + 1) % 3; else if (a === 'up') titleFocus = (titleFocus + 2) % 3;
        else if (a === 'confirm') { if (titleFocus === 0) { G.sim.newGame(); title = false; G.ui.banner('Stubfield', 'A place that does not exist'); G.ui.objective('Speak to the Keeper'); } else if (titleFocus === 1 && G.sim.continueGame()) title = false; }
      } else if (dlg) {
        const n = dlg.line.choices?.length ?? 0;
        if (a === 'down' && n) dlg.focus = (dlg.focus + 1) % n; else if (a === 'up' && n) dlg.focus = (dlg.focus + n - 1) % n;
        else if (a === 'confirm') { const d = dlg; dlg = null; d.res(d.focus); }
      }
      paint();
    }
  },
  get blocking() { return title || !!dlg; }, get capturing() { return title || !!dlg; },
  registerScreen() {}, openScreen() {}, closeScreen() {}, currentScreen: () => (title ? 'title' : null),
  dialog(line) { return new Promise<number>(res => { dlg = { line, res, focus: 0 }; paint(); }); },
  // NB: deliberately does NOT route through G.ui.dialog, to exercise the agent's say() fallback
  async say(lines) { let r = 0; for (const l of lines) r = await new Promise<number>(res => { dlg = { line: l, res, focus: 0 }; paint(); }); paint(); return r; },
  toast() {}, banner() {}, prompt() {}, bossBar() {}, objective() {}, fade: async (a) => { await a(); }, showTitle() { title = true; paint(); },
  el: (t) => document.createElement(t), icon: () => document.createElement('canvas'),
} as typeof G.ui;

let secret = { hoard: 'x' };
G.save = createSave(); G.settings = G.save.settings;
G.save.register('stub-world', {
  serialize: () => ({ px: G.players[0]?.x, py: G.players[0]?.y, secret }),
  deserialize(d: any) { G.sim.newGame(); (G.sim as any).started = false; G.players[0].x = d.px; G.players[0].y = d.py; secret = d.secret; },
  reset() { secret = { hoard: 'x' }; },
  compact(level: number) { (window as any).__compacted = level; secret = { hoard: '' }; },
});
(window as any).__stub = { bloat(n: number) { secret = { hoard: 'y'.repeat(n) }; }, counts: () => (G.sim as any).debugCounts(), G };
G.ui.init(uiRoot);
initMeta();
G.ui.showTitle();

let last = performance.now(), acc = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  G.input.poll(); G.ui.update(dt);
  const stepping = !(G.time.paused || G.ui.blocking) && !(G as any).agentLock;
  if (stepping) { acc += dt; let n = 0; while (acc >= SIM_DT && n < 12) { G.sim.step(); acc -= SIM_DT; n++; } } else acc = 0;
  G.time.frame++;
}
requestAnimationFrame(frame);
void canvas;
