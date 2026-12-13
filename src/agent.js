// Agent API: lets automated players (LLM agents, test bots) observe and act. See AGENTS.md.
import { G } from './state.js';
import { input } from './input.js';
import { ui } from './ui.js';
import { SKILLS } from './skills.js';
import { RARITY, itemScore } from './items.js';
import { POI } from './overworld.js';
import { ID } from './util.js';

let cmd = null; // current command {until, move, moveTo, aim, attack, edges:{...}}
export const agent = {
  manual: false,
  init() {
    const api = {
      help: () => HELP,
      state: () => observe(),
      act: (c = {}) => { setCmd(c); return 'ok'; },
      stop: () => { cmd = null; input.agent = null; return 'ok'; },
      step: (frames = 60) => stepFrames(frames),
      pause: (on = true) => { this.manual = !!on; return this.manual; },
      menu: () => menuState(),
      choose: (q) => chooseMenu(q),
      back: () => { input.menuEvents.push({ type: 'back', dev: 'kb' }); ui.handleMenuInput(); input.menuEvents.length = 0; return menuState(); },
      open: (tab) => { ui.open('menu', { tab: tab || 'hero' }); return menuState(); },
      newGame: (name = 'Agent', calling = 'vanguard') => import('./title.js').then(async (t) => { const { newProfile } = await import('./save.js'); ui.layers.length = 0; t.title.begin(newProfile(name, calling), true); return 'started'; }),
      continueGame: () => import('./save.js').then((s) => { const p = s.loadProfile(); if (!p) return 'no save'; return import('./title.js').then((t) => { ui.layers.length = 0; t.title.begin(p); return 'continued'; }); }),
      teleport: (x, y) => { const p = G.players[0]; if (p) { p.x = x; p.y = y; } return 'ok'; },
    };
    window[ID] = Object.assign(window[ID] || {}, { agent: api });
    window.lanternfallAgent = api;
  },
};

function setCmd(c) {
  const frames = c.frames ?? (c.ms ? Math.round(c.ms / 1000 * 60) : 30);
  cmd = { left: frames, move: c.move || null, moveTo: c.moveTo || null, aim: c.aim || null, aimAt: c.aimAt ?? null, attack: !!c.attack, hold: c.hold || {},
    edges: { skill: c.skill, dodge: !!c.dodge, interact: !!c.interact, flare: !!c.flare, flask: !!c.flask, pet: !!c.pet } };
  input.agent = agentIntent;
}
function agentIntent(p) {
  if (!cmd) return null;
  const it = { mx: 0, my: 0, ax: 0, ay: 0, aimSet: false, attack: cmd.attack, attackP: cmd.attack && cmd.firstFrameDone !== true, skill: [false, false, false, false], skillHeld: [false, false, false, false],
    dodge: false, interact: false, flare: false, flask: false, pause: false, map: false, inventory: false, talents: false, journal: false, pet: false };
  if (cmd.move) { const [dx, dy] = cmd.move; const l = Math.hypot(dx, dy) || 1; it.mx = dx / l; it.my = dy / l; }
  if (cmd.moveTo) { const [tx, ty] = cmd.moveTo; const dx = tx - p.x, dy = ty - p.y, l = Math.hypot(dx, dy); if (l > 0.3) { it.mx = dx / l; it.my = dy / l; } else cmd.moveTo = null; }
  if (cmd.aimAt != null) { const t = G.entities.find((e) => e.id === cmd.aimAt); if (t) { it.ax = t.x - p.x; it.ay = t.y - p.y; it.aimSet = true; it.mouseAim = true; } }
  else if (cmd.aim) { it.ax = cmd.aim[0] - p.x; it.ay = cmd.aim[1] - p.y; it.aimSet = true; it.mouseAim = true; }
  if (!cmd.firstFrameDone) {
    const e = cmd.edges;
    if (e.skill !== undefined && e.skill !== null) it.skill[e.skill] = true;
    it.dodge = e.dodge; it.interact = e.interact; it.flare = e.flare; it.flask = e.flask; it.pet = e.pet;
    cmd.firstFrameDone = true;
  }
  if (cmd.hold.skill !== undefined) it.skillHeld[cmd.hold.skill] = true;
  if (--cmd.left <= 0) { cmd = null; input.agent = null; }
  return it;
}
async function stepFrames(n) {
  const { tick } = await import('./main.js');
  for (let i = 0; i < n; i++) { tick(1 / 60); const { clearEdges } = await import('./input.js'); clearEdges(); }
  return observe();
}
function r1(v) { return Math.round(v * 10) / 10; }
function observe() {
  const p = G.players[0];
  const out = { mode: G.mode, paused: G.paused, menu: ui.top ? (ui.top.name || 'dialog/panel') : null, fps: G.fps };
  if (!p || G.mode !== 'play') { out.hint = 'At title. Call newGame(name, calling) or continueGame(). Callings: vanguard, ranger, arcanist.'; out.menuItems = menuState().items; return out; }
  const h = p.hero;
  out.area = G.rift ? G.rift.name + ` (room ${G.rift.room}/${G.rift.rooms + 1}, ${G.rift.state})` : G.areaName;
  out.level = G.level.kind;
  out.time = r1(G.dayTime * 24);
  out.player = { x: r1(p.x), y: r1(p.y), hp: Math.round(p.hp), maxHp: p.maxHp, focus: Math.round(p.focus), level: h.level, xp: h.xp, talentPoints: h.pts || 0, calling: h.calling, dead: p.dead, state: p.state,
    flasks: Math.floor(h.flask.charges), dodges: p.dodgeCharges, flareCd: r1(Math.max(0, p.flareCd)),
    skills: h.skills.map((id, i) => ({ slot: i, id, name: SKILLS[id].name, cost: SKILLS[id].cost, ready: (p.skillCharges[id] ?? 1) > 0 && SKILLS[id].lvl <= h.level, cd: r1(p.cds[id] || 0), unlocked: SKILLS[id].lvl <= h.level })),
    status: Object.keys(p.st).filter((k) => p.st[k] > 0) };
  out.gold = G.save.gold; out.mats = G.save.mats; out.bag = h.bag.length;
  out.upgradesInBag = h.bag.filter((it) => (!it.c || it.c === h.calling) && itemScore(it) > itemScore(h.gear[it.s])).length;
  const ob = G.tracker ? G.tracker.replace(/<[^>]+>/g, '\n').split('\n').map((s) => s.trim()).filter(Boolean) : [];
  out.quest = ob;
  if (G.questMarker) out.questMarker = { x: r1(G.questMarker.x), y: r1(G.questMarker.y), dist: r1(Math.hypot(G.questMarker.x - p.x, G.questMarker.y - p.y)) };
  out.enemies = G.entities.filter((e) => e.type === 'mob' && !e.dead && e.team === 1 && Math.hypot(e.x - p.x, e.y - p.y) < (e.boss ? 30 : 14)).map((e) => ({ id: e.id, name: e.name || e.kind, x: r1(e.x), y: r1(e.y), dist: r1(Math.hypot(e.x - p.x, e.y - p.y)), hp: Math.round(e.hp), maxHp: e.maxHp, elite: !!e.elite, boss: !!e.boss, state: e.state, shrouded: !!(e.st.shroud && !e.st.revealed), staggered: e.staggerT > 0 })).sort((a, b) => a.dist - b.dist).slice(0, 12);
  out.telegraphs = G.groundFx.filter((f) => f.shape).map((f) => Object.assign({ remaining: r1(f.life) }, roundShape(f.shape))).slice(0, 10);
  out.interactables = G.entities.filter((e) => e.type === 'obj' && e.onUse && (!e.canInteract || e.canInteract(p)) && Math.hypot(e.x - p.x, e.y - p.y) < 12).map((e) => ({ label: e.label || e.objKind, x: r1(e.x), y: r1(e.y), dist: r1(Math.hypot(e.x - p.x, e.y - p.y)) })).sort((a, b) => a.dist - b.dist).slice(0, 8);
  out.interactNow = G.interactTarget ? (G.interactTarget.o.label || 'interact') : null;
  out.boss = G.bossFight ? { name: G.bossFight.name, hp: Math.round(G.bossFight.hp), maxHp: G.bossFight.maxHp } : null;
  out.waystones = Object.keys(G.save.world.ws);
  out.hearts = G.save.world.hearts;
  if (ui.top) out.menuItems = menuState().items;
  return out;
}
function roundShape(s) { const o = {}; for (const k in s) o[k] = typeof s[k] === 'number' ? r1(s[k]) : s[k]; return o; }
function menuState() {
  const L = ui.top;
  if (!L) return { open: false, items: [] };
  const items = ui.navItems(L).map((e, i) => ({ i, text: (e.innerText || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 80), focused: e === L.focus }));
  const text = (L.root.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 600);
  return { open: true, name: L.name || null, text, items };
}
function chooseMenu(q) {
  const L = ui.top;
  if (!L) return 'no menu';
  const items = ui.navItems(L);
  let e = typeof q === 'number' ? items[q] : items.find((x) => (x.innerText || '').toLowerCase().includes(String(q).toLowerCase()));
  if (!e) return 'not found';
  e.click();
  return menuState();
}
const HELP = `Lanternfall agent API (window.lanternfall.agent):
 state()                       -> observation JSON (player, enemies, telegraphs, quest marker, interactables, menu)
 act({move:[dx,dy]|moveTo:[x,y], aim:[x,y]|aimAt:id, attack:true, skill:0-3, dodge, interact, flare, flask, pet, frames:30})
                               -> applies an intent for N frames (60 = 1s). move is SCREEN direction ([0,-1] = up), moveTo/aim are WORLD tile coords
 step(frames)                  -> (when paused via pause(true)) advance simulation deterministically, returns state
 menu() / choose(textOrIndex) / back() / open(tab) -> drive menus & dialogs
 newGame(name, calling) / continueGame()
Tips: red ground telegraphs = incoming attacks, dodge (dodge:true with move) out of them. Use interact near NPCs/objects. Follow questMarker.`;
