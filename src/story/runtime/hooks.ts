// Every hook the story scripts use, the visible world changes, and the ending → credits → "chapter complete" flow.
import { G } from '../../core/game';
import { TEAM_NEUTRAL, TEAM_GLOAM } from '../../core/types';
import type { Entity, MusicState } from '../../core/types';
import { registerHook, NPCS, NPC_BY_ID, ENDING_BY_ID, MAREN_AFTER, SCRIPTS, runScript } from '../index';
import type { StoryCtx } from '../index';
import { story as storyMeta } from '../../meta/story';
import { showCredits } from '../../ui/credits';
import { setTod } from '../../sim/env';
import { X, RT, emit, flag, now, sleep, later, place, alive, players, lead, findEnt, npcEnt, spawnMob, itemAdd, play } from './rt';
import { startWave, startSiege, startBoss, revealBoss, bossPending, ensureSpots } from './siege';

type Args = Record<string, unknown>;
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const attempt = (fn: () => unknown): unknown => { try { return fn(); } catch { return undefined; } };

// ------------------------------------------------------------------------------------------------ fade overlay
let veil: HTMLElement | null = null;
/** Our own veil: one-way fades (out … world changes … in) and the dim behind the epilogue cards. */
export async function fadeTo(alpha: number, ms: number): Promise<void> {
  if (typeof document === 'undefined') return;
  if (!veil) {
    veil = document.createElement('div');
    veil.style.cssText = 'position:absolute;inset:0;background:#0d0b14;opacity:0;pointer-events:none;z-index:30';
    (document.getElementById('ui') || document.body).appendChild(veil);
  }
  veil.style.transition = `opacity ${RT.fast ? 0 : ms}ms linear`;
  void veil.offsetWidth;
  veil.style.opacity = String(alpha);
  await sleep(ms / 1000);
}

// ------------------------------------------------------------------------------------------------ emotes / barks
const GLYPH: Record<string, [string, number]> = {
  heart: ['<3', 0xff8fa8], alert: ['!', 0xffd98a], question: ['?', 0xffd98a], note: ['~', 0x9fe0c0], sad: [';_;', 0x8fa8d8],
  sleep: ['z z', 0xb9b3d8], angry: ['#!', 0xff6a4a], dots: ['...', 0xd8cfba], spark: ['*', 0xfff0b0],
};
function whoEnt(who: string, ctx?: StoryCtx): Entity | null {
  if (who === 'pip') {
    const pip = (attempt(() => X.pets?.pip?.()) as Entity | null) || findEnt(e => e.kind === 'pet');
    return pip || ctx?.player || lead();
  }
  return (ctx?.npc === who && ctx.entity) || npcEnt(who);
}
export function emoteAt(who: string, kind: string, ctx?: StoryCtx): void {
  const e = whoEnt(who, ctx), g = GLYPH[kind] || GLYPH.alert;
  emit('emote', { who, kind, entity: e });
  if (!e) return;
  const z = (e.height || 1) + (who === 'pip' && e.kind === 'player' ? 0.9 : 0.5);
  attempt(() => G.fx?.floatText?.(g[0], e.x, e.y, z, g[1], { big: true, life: 1.4 }));
  if (who === 'pip') attempt(() => G.audio?.play?.(kind === 'sad' ? 'chirp_sad' : kind === 'heart' || kind === 'note' ? 'chirp_happy' : 'chirp', { x: e.x, y: e.y }));
}
export function worldBark(who: string, text: string): void {
  const n = NPC_BY_ID[who], e = who ? npcEnt(who) : null;
  const near = !!(e && lead() && Math.hypot(e.x - lead()!.x, e.y - lead()!.y) < 12), bubble = near && !!G.ui?.speech;
  if (bubble) attempt(() => G.ui.speech(text, e!.x, e!.y, (e!.height || 1.6) + 0.5, n ? n.short : '', { ent: e }));   // readable plate over the speaker
  else if (near) attempt(() => G.fx?.floatText?.(text, e!.x, e!.y, (e!.height || 1.6) + 0.5, 0xefe6d2, { life: 3.5 }));
  if (!bubble) G.ui?.toast?.((n ? n.short + ': ' : '') + text, { kind: 'lore', ms: 4500 });
  if (n) attempt(() => G.audio?.play?.(n.voice));
}

// ------------------------------------------------------------------------------------------------ npcs
/** Put an NPC where the story says they are (flag `npc_at:<id>` = place id | 'nowhere'). */
export function placeNpc(id: string): void {
  const to = flag('npc_at:' + id);
  if (typeof to !== 'string' || !to) return;
  if (to === 'nowhere') { attempt(() => X.world?.setObjectActive?.('npc:' + id, false)); const e = npcEnt(id); if (e) e.hidden = true; return; }
  const def = NPC_BY_ID[id], p = place(to);
  if (!p) return;
  let x = p.x, y = p.y;
  if (def && def.day.poi === to) { x = def.day.x + 0.5; y = def.day.y + 0.5; }
  else if (id === 'maren' && to === 'inn' && MAREN_AFTER.descended) { x = MAREN_AFTER.descended.x + 0.5; y = MAREN_AFTER.descended.y + 0.5; }
  else if (id !== 'sabine') { const i = NPCS.findIndex(n => n.id === id); x += ((i % 3) - 1) * 1.3; y += ((Math.floor(i / 3) % 3) - 1) * 1.3 + 1; }
  attempt(() => X.world?.setObjectActive?.('npc:' + id, true));
  attempt(() => X.world?.moveNpc?.(id, p.area, x, y));
}
export function moveNpc(id: string, to: string): void { G.setFlag('npc_at:' + id, to); placeNpc(id); emit('npcMoved', { npc: id, to }); }

// ------------------------------------------------------------------------------------------------ world changes
const marks: Record<string, Entity[]> = {};
function mark(id: string, make: () => (Entity | null)[]): void {
  if ((marks[id] || []).some(alive)) return;
  marks[id] = (attempt(make) as (Entity | null)[] | undefined || []).filter(alive);
}
function glow(x: number, y: number, color: number, radius: number, intensity: number): Entity | null {
  const e = attempt(() => X.sim?.spawn?.('entity', x, y, { def: 'story_light', light: { radius, color, intensity, flicker: 0.12, z: 4 }, emissive: true, radius: 0, shadow: 0 })) as Entity | null;
  return e || null;
}
function villageLamps(on: boolean): void {
  const c = place('village');
  if (!c || G.area?.id !== c.area) return;
  for (const e of G.area.entities) {
    const k = (e as any).interact?.kind, tag = (e as any).tag;
    if ((k === 'lamp_post' || k === 'brazier') && typeof tag === 'string' && Math.hypot(e.x - c.x, e.y - c.y) < 16) attempt(() => X.world?.setLit?.(tag, on, null));
  }
}
function shades(id: string, at: string, n: number, tint: number): void {
  const p = place(at);
  if (!p || G.area?.id !== p.area) return;
  mark(id, () => Array.from({ length: n }, (_, i) => {
    const e = spawnMob('mourner', p.x + Math.cos(i * 1.9) * (2.5 + (i % 3)), p.y + Math.sin(i * 1.9) * (2.5 + (i % 3)), { passive: true, zone: 'story:' + id });
    if (e) { e.team = TEAM_NEUTRAL; e.tint = tint; e.alpha = 0.75; (e as any).passive = true; const m = (e as any).mob; if (m?.mem) m.mem.passive = 1; }
    return e;
  }));
}
/** Make a story world change visible in the current area. Idempotent; re-run on every area change. */
function applyWorld(id: string): void {
  const vale = G.area?.id === 'vale', tower = place('beacon_tower'), night = G.env && (G.env.tod >= 0.78 || G.env.tod < 0.22);
  switch (id) {
    case 'beacon_lit': if (vale && tower) mark(id, () => [glow(tower.x, tower.y, 0xffd98a, 30, 1.7)]); break;
    case 'beacon_hearth_gold': if (vale && tower) mark(id, () => [glow(tower.x, tower.y, 0xd9a8ff, 18, 1.2), glow(tower.x + 1, tower.y + 1, 0xffc870, 22, 1.2)]); break;
    case 'village_lamps_bright': villageLamps(true); break;
    case 'village_moves_uphill':
      villageLamps(false);
      for (const n of ['sabine', 'odile', 'finch', 'hob', 'tam', 'greaves']) if (flag('npc_at:' + n) !== 'causeway') G.setFlag('npc_at:' + n, 'causeway');
      break;
    case 'gloam_gathers_at_rise': if (vale && night) shades(id, 'causeway', 5, 0xe8c8ff); break;
    case 'gloam_claims_lowland': if (vale && night) shades(id, 'marsh_edge', 4, 0xb8c8e8); break;
    case 'fenwick_dark': attempt(() => X.world?.setLit?.('lamp:fenwick_farm', false, null)); break;
    case 'choir_silent': if (G.area?.id === 'chapel') for (const e of G.area.entities) if (String((e as any).tag || '').startsWith('choir_')) e.remove = true; break;
    default: break;
  }
}
export function worldChange(id: string): void {
  G.setFlag('world:' + id, true);
  if (id === 'gloam_recedes') G.setFlag('gloam_cap', 0.15);
  if (id === 'gloam_claims_lowland') G.setFlag('gloam_floor', 0.6);
  if (id === 'marsh_feral') G.setFlag('danger_bonus:saltmarsh', 1);
  if (id === 'thornwood_dark') G.setFlag('danger_bonus:thornwood', 1);
  if (id === 'choir_silent') G.setFlag('choir', 'silent');
  if (id === 'choir_sings') G.setFlag('choir', 'sings');
  emit('worldChange', { id });
  applyWorld(id);
}
/** Called on every area change / load: replay npc placements and persistent world changes. */
export function reapplyWorld(): void {
  for (const k in marks) delete marks[k];
  for (const k in G.flags) if (k.startsWith('world:') && G.flags[k]) applyWorld(k.slice(6));
  for (const n of NPCS) placeNpc(n.id);
  ensureSpots();
}

// ------------------------------------------------------------------------------------------------ endings
/** storyComplete: record it, shout it, open the endgame and put the party back in the village. */
export async function completeChapter(ending: string): Promise<void> {
  const def = ENDING_BY_ID[ending];
  const title = def?.title || ending;
  storyMeta.completed = true; storyMeta.ending = ending; if (!storyMeta.at) storyMeta.at = Math.round(now()) || 1;
  G.setFlag('ending', ending);
  G.setFlag('ending_pending', '');
  G.setFlag('endgame', 1);
  G.setFlag('unlock:undertow', true);
  const fate = flag('maren_fate');
  if (fate === 'keeper') G.setFlag('npc_at:maren', 'beacon_hearth');
  const home = place('village') || { area: 'vale', x: 131.5, y: 133.5 };
  const go = async (): Promise<void> => {
    if (typeof X.world?.travel === 'function') { try { await X.world.travel(home.area, X.world?.build?.(home.area)?.arrivals?.village ? 'village' : { x: home.x, y: home.y + 2 }); return; } catch { /* sim */ } }
    attempt(() => X.sim?.setArea?.(home.area, home.x, home.y + 2));
  };
  await go();
  for (const p of players()) { p.hp = p.maxHp; }
  attempt(() => setTod(ending === 'quiet_tide' ? 0.8 : 0.3));
  reapplyWorld();
  attempt(() => G.audio?.music?.('village'));
  await fadeTo(0, 1500);
  RT.banner = `Chapter Complete \u2014 ${title}`;
  G.ui?.banner?.(RT.banner, 'The valley stays open. The Undertow waits below the Hollow.', { kind: 'victory', ms: 11000 });
  attempt(() => G.audio?.play?.('quest_done'));
  G.ui?.toast?.(`CHAPTER COMPLETE: ${title}. Endgame unlocked.`, { kind: 'good', ms: 12000 });
  later(12, () => G.ui?.toast?.('Now open: the Undertow below the Hollow, the Pit, bounties, and everyone has something new to say.', { kind: 'info', ms: 9000 }));
  emit('chapterComplete', { ending, title });
  attempt(() => G.save?.save?.(true));
}

// ------------------------------------------------------------------------------------------------ registration
const MUSIC: Record<string, MusicState> = {
  explore: 'explore', village: 'village', combat: 'combat', boss: 'boss', silence: 'none', ending: 'victory', night: 'night', dungeon: 'dungeon', calm: 'calm', finale: 'finale',
};
const TOD: Record<string, number> = { dawn: 0.26, day: 0.5, noon: 0.5, dusk: 0.76, night: 0.9 };
const GATES: Record<string, string> = { village_south: 'gate_south', village_north: 'gate_north', village_west: 'gate_west', chapel_door: 'chapel_gate' };
const ITEM_NAMES: Record<string, string> = {
  deed_fallow_rise: 'Deed to Fallow Rise', lens_requiem: 'Requiem Lens', wick_choir: 'Choir Wick', bow_harthorn: 'Harthorn Bow', charm_harts_favour: "Hart's Favour",
  hammer_kiln: 'Kiln Hammer', lens_ward: 'Ward (lantern art)', sunstone: 'Sunstone', lens_shards: 'Old Lens Shards', glimmer_fat: 'Glimmer Fat', honeythistle: 'Honeythistle',
  lamp_oil: 'Lamp Oil', barricade_kit: 'Barricade Kit', lamp_post_kit: 'Lamp Post Kit',
};
/** Open another module's screen and wait until it closes, so hub menus do not redraw over it. */
async function openAndWait(what: string, args: Args, direct: () => unknown): Promise<void> {
  emit('storyOpen', { what, ...args });
  let opened = false;
  try { opened = direct() !== undefined; } catch { opened = false; }
  if (!opened && (X.ui?.hasScreen?.(what) ?? false)) { attempt(() => G.ui.openScreen(what, args)); }
  await sleep(0.05);
  if (RT.fast) return;
  if (!G.ui?.currentScreen?.()) { if (!opened) G.ui?.toast?.('Not tonight. Come back when the lamps are lit.', { kind: 'info' }); return; }
  while (G.ui.currentScreen()) await sleep(0.15);
}

export function registerHooks(): void {
  const H = (name: string, fn: (a: Args, ctx: StoryCtx) => void | Promise<void>): void => registerHook(name, fn);
  H('wait', a => sleep(Number(a.s) || 0));
  H('fade', a => fadeTo(a.dir === 'out' ? 1 : 0, Number(a.ms) || 800));
  H('music', a => {
    const s = str(a.state), m = s === 'ending' && a.id === 'quiet_tide' ? 'calm' : MUSIC[s];
    // do not stomp boss music with 'explore' while another fight is still pending
    if (m && !(m === 'explore' && bossPending())) attempt(() => G.audio?.music?.(m === 'explore' && G.area?.id !== 'vale' ? 'dungeon' : m));
  });
  H('sfx', a => { attempt(() => G.audio?.play?.(str(a.id))); });
  H('emote', (a, ctx) => emoteAt(str(a.who), str(a.kind, 'alert'), ctx));
  H('bark', a => worldBark(str(a.who), str(a.text)));
  H('pip', (a, ctx) => {
    emit('pipCmd', { ...a, player: ctx.player || lead() });
    attempt(() => X.pets?.cmd?.(str(a.do), a));
    if (a.do === 'bond') G.setFlag('pip_bond', ((flag('pip_bond') as number) || 0) + (Number(a.n) || 1));
    if (a.do === 'scarf') G.setFlag('pip_scarf', true);
    if (a.do === 'shrine') G.setFlag('shrines_found', Math.min(6, ((flag('shrines_found') as number) || 0) + (flag('shrine_fresh') ? 1 : 0)));
    emoteAt('pip', a.do === 'wake' ? 'spark' : 'note', ctx);
  });
  H('feed_pip', (_a, ctx) => { emit('pipCmd', { do: 'feed', player: ctx.player || lead() }); attempt(() => X.pets?.feed?.()); emoteAt('pip', 'heart', ctx); });
  H('give_item', (a, ctx) => {
    const id = str(a.item), n = Number(a.n) || 1;
    itemAdd(id, n, ctx.player);
    emit('storyItem', { item: id, n, player: ctx.player || lead() });
    G.ui?.toast?.(`Received: ${ITEM_NAMES[id] || id.replace(/_/g, ' ')}${n > 1 ? ' x' + n : ''}`, { kind: 'good' });
    attempt(() => G.audio?.play?.('pickup_rare'));
  });
  H('take_item', (a, ctx) => { itemAdd(str(a.item), -(Number(a.n) || 1), ctx.player); emit('storyItem', { item: str(a.item), n: -(Number(a.n) || 1), player: ctx.player || lead() }); });
  H('spawn_wave', a => startWave(a));
  H('start_siege', a => startSiege(a));
  H('spawn_boss', a => startBoss(str(a.id), str(a.then)));
  H('reveal_boss', a => revealBoss(str(a.id), a.passive !== false));
  H('open_gate', a => {
    const id = str(a.id);
    G.setFlag('gate:' + id, true);
    attempt(() => X.world?.openGate?.(GATES[id] || id, true));
    emit('gateOpened', { id });
    attempt(() => G.audio?.play?.('door'));
  });
  H('move_npc', a => moveNpc(str(a.npc), str(a.to)));
  H('camera_pan', () => sleep(0.25));
  H('unlock', a => {
    const what = str(a.what);
    G.setFlag('unlock:' + what, true);
    emit('unlock', { what });
    if (what === 'build') ensureSpots();
    if (what === 'undertow') G.ui?.toast?.('The Undertow is open, below the Hollow.', { kind: 'good' });
  });
  H('save', () => { attempt(() => G.save?.save?.(true)); });
  H('set_time', a => { const t = TOD[str(a.to)]; if (t !== undefined) attempt(() => setTod(t)); });
  H('world_change', a => worldChange(str(a.id)));
  H('choir', a => {
    const state = str(a.state, 'hostile');
    G.setFlag('choir', state);
    emit('choir', { state });
    attempt(() => X.world?.wakeGroup?.('choir'));
    if (state === 'hostile') for (const e of G.area?.entities || []) {
      if (String((e as any).tag || '').startsWith('choir_') && e.kind === 'mob') { e.team = TEAM_GLOAM; (e as any).passive = false; const m = (e as any).mob; if (m) { m.alert = 30; if (m.mem) { m.mem.passive = 0; m.mem.asleep = 0; } } }
    }
  });
  H('ally', a => {
    // who stands with the Wick against the Undertow: each ally acts once, staggered, with a line and a small mercy
    const order = ['odile', 'choir', 'hart', 'marta'].filter(k => {
      const c = str(a[k]);
      if (!c) return false;
      const eq = c.split('=');
      return eq.length === 2 ? flag(eq[0]) === eq[1] : !!flag(c);
    });
    G.setFlag('allies', order.join(','));
    emit('storyAllies', { allies: order });
    order.forEach((k, i) => later(9 + i * 13, () => {
      if (!bossPending('undertow')) return;
      if (SCRIPTS['beacon_ally_' + k]) void runScript('beacon_ally_' + k).catch(() => {});
      if (k === 'odile' || k === 'marta') attempt(() => X.world?.setLit?.('beacon_brazier_' + (k === 'odile' ? 1 : 3), true, null));
      for (const p of players()) if (!p.dead) { p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * 0.15)); if (p.player) p.player.flame = Math.min(p.player.maxFlame, p.player.flame + 1); attempt(() => G.fx?.burst?.('light', p.x, p.y, 1, 8)); }
      emit('allyAct', { ally: k });
    }));
  });
  H('epilogue', async a => {
    emit('epilogue', { id: str(a.id) });
    attempt(() => X.world?.setSpawningEnabled?.(false));
    await fadeTo(0.82, 1200);
  });
  H('credits', async a => {
    const e = ENDING_BY_ID[str(a.ending)];
    await fadeTo(1, 900);
    await showCredits(e?.title, e?.sub);
    attempt(() => X.world?.setSpawningEnabled?.(true));
  });
  H('rest', async (_a, ctx) => {
    const night = G.env.tod >= 0.7 || G.env.tod < 0.22;
    const act = (): void => {
      for (const p of players()) { if (!p.dead) p.hp = p.maxHp; if (p.player) { p.player.flask = p.player.maxFlask; p.player.flame = p.player.maxFlame; } }
      attempt(() => setTod(night ? 0.27 : 0.78));
    };
    if (RT.fast || typeof G.ui?.fade !== 'function') act(); else await G.ui.fade(act, 900);
    G.ui?.toast?.(night ? 'You sleep until first light.' : 'You sleep through the day. The lamps are being lit as you wake.', { kind: 'info' });
    emit('rest', { lampId: 'inn', player: ctx.player || lead() });
  });
  H('open_shop', a => openAndWait('shop', a, () => X.progress?.openShop?.(str(a.shop)) ?? X.shop?.open?.(str(a.shop))));
  H('open_cards', a => openAndWait('cards', a, () => X.cards?.startCardMatch?.(str(a.opponent))));
  H('open_pets', a => openAndWait('pets', a, () => X.pets?.open?.(str(a.mode))));
  H('open_craft', a => openAndWait('craft', a, () => X.progress?.openCraft?.(str(a.station))));
  H('open_pit', a => openAndWait('pit', a, () => X.pit?.open?.(str(a.mode))));
  H('open_noticeboard', a => openAndWait('noticeboard', a, () => X.endgame?.openNoticeboard?.() ?? X.progress?.openNoticeboard?.()));
}
