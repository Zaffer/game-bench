// Scratch harness for src/ui: fake G services, then a scene chosen by ?m=title|game|pause (&d=touch|kbm|xbox).
import { G } from '../../../src/core/game';
import type { Entity, UiAction } from '../../../src/core/types';
import { createUI } from '../../../src/ui/index';

const q = new URLSearchParams(location.search);
const mode = q.get('m') || 'title', dev = (q.get('d') || 'kbm') as any;
const uiQ: UiAction[] = [];
(window as any).act = (a: UiAction) => uiQ.push(a);
const KEYS: Record<string, string> = { Attack: 'LMB', Heavy: 'RMB', Dodge: 'Space', Block: 'Shift', Art1: '1', Art2: '2', Art3: '3', Interact: 'E', Flask: 'Q', Item: 'F', ItemNext: 'Tab', Lantern: 'L', PetCmd: 'C', Journal: 'J', Pause: 'Esc' };
const frame = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, held: 0, pressed: 0, released: 0 } as any;
G.input = { init() {}, poll() {}, localSlots: () => 1, frame: () => frame, consume() {}, device: () => dev, glyph: (_s: number, b: string) => dev === 'touch' ? '' : (KEYS[b] || b),
  uiActions: () => uiQ.splice(0), uiCapture: false, rumble() {}, setVirtual() {}, onJoinRequest: null, setTouchVisible() {}, pointer: () => null } as any;
G.audio = { play() {}, unlock() {}, music() {}, setVolumes() {}, update() {} } as any;
G.save = { hasSave: () => true, meta: () => ({ time: 0, playtime: 5400, area: 'vale', kindled: 3, storyDone: false }), settings: G.settings, saveSettings() {}, save() {}, load: () => true, register() {}, erase() {} } as any;
G.atlas = { frames: {} } as any;
G.renderer = { worldToScreen: (_x: number, _y: number, _z: number, o: any) => { o.x = innerWidth * 0.5; o.y = innerHeight * 0.46; return o; } } as any;
G.env.tod = mode === 'pause' ? 0.9 : 0.4; G.env.gloam = mode === 'pause' ? 0.8 : 0;
function player(slot: number, name: string, color: number, hp: number): Entity {
  return { id: slot + 1, kind: 'player', hp, maxHp: 120, remove: false, x: 0, y: 0, z: 0,
    player: { slot, name, color, local: true, inputSlot: slot === 0 ? 0 : -1, stamina: slot ? 12 : 70, maxStamina: 100, flame: 3, maxFlame: 5, flask: 2, maxFlask: 3, wax: 1240,
      downed: false, reviveT: 0, lanternOn: true, arts: [{ id: 'flare', name: 'Flare', icon: '', cd: 0, cdMax: 4, cost: 1 }, { id: 'ward', name: 'Ward', icon: '', cd: 2, cdMax: 4, cost: 4 }, null],
      quick: { id: 'bomb', name: 'Tar bomb', icon: '', count: 4 }, weapon: 's', weaponName: 'Sabre', weaponIcon: '', statuses: [{ id: 'burn', icon: '', t: 7, good: false }, { id: 'ward', icon: '', t: 2, good: true }], streak: slot ? 0 : 3, kindled: 0 } } as any;
}
G.sim = { started: false, newGame() { this.started = true; }, continueGame() { this.started = true; return true; } } as any;
const ui = createUI(); G.ui = ui;
ui.init(document.getElementById('ui')!);
if (mode === 'title') ui.showTitle();
else {
  G.sim.started = true;
  G.players.push(player(0, 'Wren', 0xf5a93b, 86), player(1, 'Odalys', 0x7ab8c8, 22));
  ui.objective('Follow the mill race north to the Drowned Chapel');
  ui.bossBar({ name: 'The Choirmaster', hp: 620, maxHp: 1000, sub: 'Second verse' });
  if (mode === 'game') {
    ui.toast('Waylamp kindled', { kind: 'good' }); ui.toast('The fog thickens.', { kind: 'lore' }); ui.toast('Flask is empty', { kind: 'bad' });
    ui.banner(q.get('b') === 'kindle' ? 'Waylamp Kindled' : 'The Drowned Chapel', 'Where the choir still keeps time', { ms: 60000, kind: (q.get('b') as any) || 'area' });
    void ui.dialog({ speaker: 'Keeper Maren', text: 'You took your time, lamplighter. The *Beacon* has been dark nine winters.\nWill you carry the flame up?', choices: [{ text: 'Aye. Give me the wick.' }, { text: 'Not yet.' }, { text: 'Burn it all.', disabled: true, hint: 'needs 3 kindlings' }] });
  } else setTimeout(() => ui.openScreen(mode), 50);
}
let last = performance.now();
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.sim.started && mode !== 'title' && !ui.capturing) ui.prompt(0, 0, 0, 'Kindle', 'Interact', 0, 0.6);
  ui.update(dt);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
