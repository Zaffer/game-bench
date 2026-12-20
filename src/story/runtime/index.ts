// Story runtime: wires the script runner to the live game. World events → scripts, encounter outcomes → scripts,
// objectives, the opening, NPC talk + idle barks, and the ending flow. Everything owned by modules written in
// parallel (G.world, G.bosses, G.progress, G.pets, G.home) is reached defensively through `X`.
import { G } from '../../core/game';
import { Btn } from '../../core/types';
import type { Entity } from '../../core/types';
import { initStory, storyApi, setObjectiveRefresher, testCond, leads, LEAD_BY_ID, MAIN_LEADS, NPCS, NPC_BY_ID, LORE, LORE_BY_ID, resetStory } from '../index';
import type { Cond } from '../index';
import { registerInteraction } from '../../sim/interact';
import { undertowObjective } from '../../endgame/index';
import { X, RT, on, emit, flag, now, play, idle, busy, isQueued, onScriptEnd, runTimers, clearTimers, place, players, lead, playerNear, npcEnt, itemCount } from './rt';
import { registerHooks, reapplyWorld, completeChapter, moveNpc, worldBark, fadeTo } from './hooks';
import { tickEncounters, resetEncounters, failEncounters, activeEncounter, bossDown, bossPending, onKill, passiveBoss, revealBoss, buildBarricade, spotPrompt, ensureSpots } from './siege';

export { RT, play, idle } from './rt';
export { buildBarricade, activeEncounter, bossPending } from './siege';

// ------------------------------------------------------------------------------------------------ beats
/** A story beat fired by a world trigger id and/or by walking near a place. `once` beats set flag `beat:<id>`. */
interface Beat { script: string; trig?: string[]; at?: string; area?: string; r?: number; if?: Cond; again?: number; night?: boolean; else?: string }
const lt3: Cond = { flag: 'opening', lt: 3 };
const BEATS: Beat[] = [
  { script: 'opening_waylamp', trig: ['intro_fog'], at: 'road_waylamp', r: 5, if: { flag: 'opening', lt: 2 } },
  { script: 'opening_cart', at: 'oil_cart', r: 5, if: { flag: 'opening', lt: 2 } },
  { script: 'opening_gate', trig: ['village_gate'], at: 'village_gate', r: 4.5, if: { not: { flag: 'met_sabine' } } },
  { script: 'opening_gate', at: 'inn', r: 8, if: { not: { flag: 'met_sabine' } } },   // came in by another gate
  { script: 'hearth_scene', at: 'inn', r: 3, if: { all: [{ flag: 'met_sabine' }, lt3] } },
  { script: 'fallow_rise_arrive', at: 'fallow_rise', r: 6, if: { all: [{ lead: 'fallow_rise', at: 'deed' }, { not: { lead: 'fallow_rise', at: 'arrived' } }] } },
  { script: 'oil_spoor', trig: ['thorn_gate'], at: 'thornwood_lamp_1', r: 4, if: { all: [{ lead: 'oil', at: 'thornwood' }, { flag: 'lead_oil', lt: 2 }] } },
  { script: 'oil_poacher_camp', at: 'poacher_camp', r: 7, if: { all: [{ lead: 'oil', at: 'thornwood' }, { flag: 'lead_oil', lt: 2 }] } },
  { script: 'oil_glade', trig: ['hart_glade'], at: 'hart_glade', r: 7, if: { all: [{ lead: 'oil', at: 'thornwood' }, { not: { lead: 'oil', at: 'glade' } }] } },
  { script: 'glass_hollow', trig: ['hollow'], at: 'hollow', r: 7, if: { all: [{ lead: 'glass', at: 'mine' }, { not: { lead: 'glass', at: 'return' } }] } },
  { script: 'beacon_causeway', trig: ['rise_foot'], at: 'causeway', r: 5, if: { all: [{ lead: 'beacon', at: 'climb' }, { not: { flag: 'ending' } }] } },
  { script: 'beacon_tower', trig: ['beacon_door'], at: 'beacon_tower', r: 3.5, night: true, else: 'beacon_tower_locked',
    if: { all: [{ lead: 'beacon', at: 'climb' }, { not: { lead: 'beacon', at: 'tower' } }] } },
  { script: 'flame_nave', trig: ['flame_nave', 'chapel_nave'], area: 'chapel', if: { flag: 'lead_flame', lt: 2 } },
  { script: 'flame_choirmaster_pre', trig: ['choirmaster_arena'], at: 'chapel_crypt', area: 'chapel', r: 5, if: { all: [{ flag: 'lead_flame', lt: 2 }, { not: { flag: 'boss_dead:choirmaster' } }] } },
  { script: 'flame_altar', trig: ['flame_altar'], at: 'first_flame', area: 'chapel', r: 2.5, again: 20, if: { flag: 'boss_dead:choirmaster' } },
  { script: 'beacon_stair', trig: ['beacon_stair', 'floor2'], area: 'beacon', if: { not: { flag: 'ending' } } },
  { script: 'beacon_maren_pre', trig: ['lamp_room'], area: 'beacon', if: { all: [{ flag: 'lead_beacon', gte: 1 }, { not: { flag: 'undertow_down' } }, { not: { flag: 'ending' } }] } },   // never before two leads are in
  { script: 'beacon_hearth', trig: ['beacon_hearth'], area: 'beacon', again: 15, if: { all: [{ flag: 'undertow_down' }, { not: { flag: 'ending' } }] } },
];
const lastFired: Record<string, number> = {};
const isNight = (): boolean => !!G.env && (G.env.tod >= 0.78 || G.env.tod < 0.22);

function fireBeat(b: Beat, player?: Entity | null): boolean {
  if (b.if !== undefined && !testCond(b.if)) return false;
  if (b.area && G.area && G.area.id !== b.area) return false;
  let script = b.script;
  if (b.night && !isNight()) {
    if (!b.else || now() - (lastFired[b.else] ?? -99) < 30) return false;
    lastFired[b.else] = now();
    void play(b.else, { player });
    return true;
  }
  if (b.again) { if (now() - (lastFired[script] ?? -99) < b.again || isQueued(script)) return false; }
  else if (flag('beat:' + script)) return false;
  // fights restart through the boss runner, never by replaying the scene
  if (bossPending() && /_pre$|hollow$/.test(script)) return false;
  lastFired[script] = now();
  if (!b.again) G.setFlag('beat:' + script, true);
  void play(script, { player });
  return true;
}
function onTrigger(id: string, player?: Entity | null): void {
  let hit = false;
  for (const b of BEATS) if (b.trig?.includes(id)) hit = fireBeat(b, player) || hit;
  // a trigger named after a script runs it once (lets level designers add beats without touching this table)
  if (!hit && storyApi.has(id) && !BEATS.some(b => b.script === id) && !flag('beat:' + id)) { G.setFlag('beat:' + id, true); void play(id, { player }); }
}
function proximityBeats(): void {
  if (busy() || G.ui?.blocking) return;
  const area = G.area?.id;
  for (const b of BEATS) {
    if (!b.at || !b.r) continue;
    if (!b.again && !b.night && flag('beat:' + b.script)) continue;
    const p = place(b.at, b.area);
    if (!p || (b.area || p.area) !== area) continue;
    const who = playerNear(p.x, p.y, b.r);
    if (who && fireBeat(b, who)) return;
  }
}

// ------------------------------------------------------------------------------------------------ talk / use
let lastTalk = -9;
const VILLAGER_LINES = ["Mind the fog past the last lamp. It minds you.", "Forty-one of us left. I count every morning.", "If the lamps go, we go. Simple as bread.", "I heard my mother in the Gloam last night. I didn't answer.", "Pretty moth. Keep it out of the chandler's wax."];
function talk(npcId: string, entity?: Entity | null, player?: Entity | null): void {
  if (busy() || now() - lastTalk < 0.25) return;
  lastTalk = now();
  if (!NPC_BY_ID[npcId]) {   // unnamed villagers never answer with silence
    const L = VILLAGER_LINES; void G.ui.dialog({ speaker: 'Villager', text: L[Math.floor((now() * 7 + (entity?.id || 0)) % L.length)] });
    return;
  }
  if (((flag('opening') as number) || 0) < 3 && npcId !== 'sabine' && npcId !== 'pip') {   // before the hearth scene everyone points you at it
    if (entity && player) entity.facing = Math.atan2(player.y - entity.y, player.x - entity.x);
    void G.ui.dialog({ speaker: NPC_BY_ID[npcId].short || NPC_BY_ID[npcId].name, text: flag('met_sabine') ? "The Guild's Wick. Sabine's holding the hearth for you at the Guttered Candle." : "You'll be the Guild's Wick. Elder Sabine wants you first: the inn with the lit windows." });
    return;
  }
  const script = storyApi.npcScriptFor(npcId);
  if (!script) return;
  if (entity && player) { entity.facing = Math.atan2(player.y - entity.y, player.x - entity.x); if (entity.sprite) entity.anim = 'talk'; }
  try { G.audio?.play?.(NPC_BY_ID[npcId].voice); } catch { /* optional */ }
  void play(script, { npc: npcId, entity, player }).then(() => { if (entity && entity.anim === 'talk') entity.anim = 'idle'; });
}
async function readLore(textId: string): Promise<void> {
  let l = LORE_BY_ID[textId];
  if (!l) { const n = parseInt(textId.replace(/\D+/g, ''), 10); const pool = LORE.filter(x => !x.id.startsWith('chapel_')); if (n > 0 && pool.length) l = pool[(n - 1) % pool.length]; }
  if (!l || busy()) return;
  const first = !flag('lore:' + l.id);
  G.setFlag('lore:' + l.id, true);
  try { G.audio?.play?.('page'); } catch { /* optional */ }
  await G.ui.dialog({ speaker: l.title, text: l.text });
  if (first) { G.ui?.toast?.('Lore added to the journal: ' + l.title, { kind: 'lore' }); emit('loreRead', { id: l.id }); }
  if (l.id === 'chapel_plaque_odile' && !flag('beat:flame_plaque')) { G.setFlag('beat:flame_plaque', true); void play('flame_plaque'); }
}
function npcIdOf(e: Entity): string {
  const tag = String((e as any).tag || '');
  if (tag.startsWith('npc:')) return tag.slice(4);
  if (NPC_BY_ID[e.def]) return e.def;
  const d = e.def.replace(/^npc_/, '');
  if (NPC_BY_ID[d]) return d;
  return NPCS.find(n => n.sprite === e.sprite)?.id || '';
}
function onObjectUse(obj: Record<string, unknown> | null, entity: Entity | null, player: Entity | null): void {
  const type = String(obj?.type || '');
  if (type === 'npc') talk(String(obj!.npcId || ''), entity, player);
  else if (type === 'lore') void readLore(String(obj!.textId || obj!.id || ''));
  else if (type === 'noticeboard') void play('noticeboard', { player });
  else if (type === 'shrine_moth') {
    const k = 'shrine_seen:' + String(obj!.id || '');
    G.setFlag('shrine_fresh', !flag(k)); G.setFlag(k, true);
    void play('moth_shrine', { player });
  } else if (type === 'bell') {
    if (G.area?.id === 'chapel') { if (flag('choir') !== 'hostile' && flag('lead_flame') !== 2) void play('flame_choir_disturbed', { player }); }
    else if (testCond({ lead: 'fallow_rise', at: 'arrived' })) void play('dusk_bell', { player });
  } else if (type === 'barricade_spot') buildBarricade(String(obj!.id || ''), player);
  else if (type === 'kiln') { if (!activeEncounter('kiln_siege')) talk('marta', npcEnt('marta'), player); }
  else if (type === 'card_table') emit('storyOpen', { what: 'cards', opponent: 'sabine' });
  else if (type === 'trigger') onTrigger(String(obj!.triggerId || ''), player);
}

// ------------------------------------------------------------------------------------------------ objective
let lastObjective = '\u0000';
function objectiveText(): string {
  if (!X.sim?.started && !RT.fast) return '';
  if (activeEncounter('kiln_siege')) return 'Keep the kiln burning: hold the three lanes';
  const op = (flag('opening') as number) || 0;
  if (op < 3 && !testCond({ seen: 'hearth_done' })) {
    if (!flag('met_sabine')) return flag('beat:opening_waylamp') && !flag('opening_kindled') ? 'Kindle the roadside waylamp' : 'Follow the Tallow Road to Gloamwick';
    return 'Meet the elders at the Guttered Candle';
  }
  if (flag('endgame')) {
    const p = storyApi.pinned ? leads().find(l => l.id === storyApi.pinned && l.active && !MAIN_LEADS.includes(l.id as never)) : null;
    const u = undertowObjective();
    if (u.run) return u.text;
    return p && p.id !== 'undertow' ? p.objective : u.text;
  }
  const all = leads(), open = all.filter(l => l.main && l.active);
  const beacon = all.find(l => l.id === 'beacon' && l.active);
  let pinned = all.find(l => l.pinned && l.active) || beacon || open[0] || all.find(l => l.active);
  if (!pinned) return '';
  // the finale wins inside the tower, once the climb has reached it, and over a lead that was never started
  if (beacon && pinned.id !== 'beacon' && (G.area?.id === 'beacon' || beacon.stage >= 2 || (pinned.main && pinned.stage <= 0))) pinned = beacon;
  const others = open.filter(l => l.id !== pinned.id && l.id !== 'beacon').length;
  // never force an order: say so while more than one question is open
  return others > 0 && pinned.main ? `${pinned.objective}  \u00b7 +${others}` : pinned.objective;
}
export function refreshObjective(force = false): void {
  const t = objectiveText();
  if (!force && t === lastObjective) return;
  lastObjective = t;
  try { G.ui?.objective?.(t); } catch { /* headless */ }
}

// ------------------------------------------------------------------------------------------------ idle barks
let barkT = 0;
function idleBark(): void {
  const t = now();
  if (t < barkT || busy() || G.ui?.blocking || bossPending() || activeEncounter()) return;
  barkT = t + 14 + (G.rng?.range?.(0, 10) ?? 5);
  const p = lead();
  if (!p || !flag('met_sabine')) return;
  let best: string | null = null, bd = 6.5;
  for (const n of NPCS) {
    if (!n.speaks) continue;
    const e = npcEnt(n.id);
    if (!e || e.hidden) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bd) { bd = d; best = n.id; }
  }
  if (!best) return;
  const e = npcEnt(best)!;
  const line = (isNight() && storyApi.bark(best, 'night')) || storyApi.bark(best, 'idle');
  if (line) { try { if (G.ui?.speech) G.ui.speech(line, e.x, e.y, (e.height || 1.6) + 0.5, NPC_BY_ID[best]?.short || '', { ent: e }); else G.fx?.floatText?.(line, e.x, e.y, (e.height || 1.6) + 0.5, 0xefe6d2, { life: 4 }); } catch { /* optional */ } }
}

// ------------------------------------------------------------------------------------------------ lead-specific watches
function watchHart(): void {
  // the poachers' wave is lost with a reload: Brannoch is still owed his duel
  if (G.area?.id === 'vale' && !busy() && !bossPending() && !activeEncounter() && !flag('boss_due:brannoch') && !flag('boss_dead:brannoch')
    && testCond({ all: [{ lead: 'oil', at: 'stood' }, { flag: 'lead_oil', lt: 2 }] }) && players().some(p => !p.dead && Math.hypot(p.x - 188, p.y - 45) < 14)) {
    if (!passiveBoss('glimmerhart')) revealBoss('glimmerhart', true);
    void play('oil_duel_pre'); return;
  }
  if (!testCond({ all: [{ lead: 'oil', at: 'glade' }, { flag: 'lead_oil', lt: 2 }, { not: { lead: 'oil', at: 'stood' } }] }) || busy() || bossPending()) return;
  const hart = passiveBoss('glimmerhart');
  if (!hart) {
    // after a Continue, a wipe or a rest the hart must be back in its glade, undecided, or the Oil lead dead-ends
    if (G.area?.id === 'vale' && players().some(p => !p.dead && Math.hypot(p.x - 188, p.y - 45) < 16)) revealBoss('glimmerhart', true);
    return;
  }
  for (const p of players()) {
    if (p.dead) continue;
    const d = Math.hypot(p.x - hart.x, p.y - hart.y);
    if (d > 4.5) continue;
    // STAND: honeythistle offered with the lantern shuttered
    const thistle = itemCount('honeythistle');
    if (p.player && !p.player.lanternOn && (thistle === null || thistle > 0)) { void play('oil_calm', { player: p }); return; }
    // HUNT: a blow aimed at the hart (also caught by the 'hit' event when the sim lets neutral beasts be struck)
    let held = 0;
    try { held = G.input?.frame?.(p.player?.inputSlot ?? 0)?.held || 0; } catch { held = 0; }
    if (d < 3 && held & (Btn.Attack | Btn.Heavy)) { void play('oil_hunt_start', { player: p }); return; }
  }
}

// ------------------------------------------------------------------------------------------------ tick
let lastNow = 0, slowT = 0;
/** Advance the story runtime. Driven by a 100 ms timer in the browser (sim time), or called directly by tests. */
export function tickStory(dt: number): void {
  if (dt <= 0) return;
  runTimers();
  tickEncounters(dt);
  slowT += dt;
  if (slowT < 0.3) return;
  slowT = 0;
  if (!G.area) return;
  proximityBeats();
  watchHart();
  idleBark();
  refreshObjective();
}
function pump(): void {
  if (!X.sim?.started || !G.area) { lastNow = now(); return; }
  const t = now(), dt = Math.min(0.5, t - lastNow);
  lastNow = t;
  if (dt > 0) { try { tickStory(dt); } catch (e) { console.warn('[story] tick', e); } }
}

// ------------------------------------------------------------------------------------------------ init
function startOpening(): void {
  if (flag('opening') || flag('beat:opening_wake')) return;
  G.setFlag('beat:opening_wake', true);
  G.setFlag('npc_at:sabine', 'village_gate');
  reapplyWorld();
  void play('opening_wake', { player: lead() });
}
function onAreaChange(to: string): void {
  reapplyWorld();
  if (to === 'vale' && !flag('opening')) startOpening();
  if (to === 'chapel') onTrigger('flame_nave', lead());
  refreshObjective(true);
}

let inited = false;
export function initStoryRuntime(): void {
  initStory();
  if (inited) return;
  inited = true;
  registerHooks();
  onScriptEnd(() => refreshObjective(true));
  setObjectiveRefresher(() => refreshObjective(true));

  on('newGame', () => { resetStory(); resetEncounters(); clearTimers(); lastObjective = '\u0000'; lastTalk = -9; barkT = 0; for (const k in lastFired) delete lastFired[k]; });
  on('areaChange', (p: { to: string }) => onAreaChange(p?.to || G.area?.id || ''));
  on('areaLoaded', () => reapplyWorld());
  on('trigger', (p: { id: string; player: Entity }) => onTrigger(String(p?.id || '').replace(/^trigger:/, ''), p?.player));
  on('objectUse', (p: { obj: Record<string, unknown>; entity: Entity; player: Entity }) => onObjectUse(p?.obj || null, p?.entity || null, p?.player || null));
  // safety net: an NPC entity used through the sim's own interact path
  on('interact', (p: { player: Entity; target: Entity }) => { if (p?.target?.kind === 'npc') { const id = npcIdOf(p.target); if (id) talk(id, p.target, p.player); } });
  on('kindle', (p: { lampId: string; player: Entity }) => {
    if (((flag('opening') as number) || 0) < 2 && !flag('opening_kindled')) {
      G.setFlag('opening_kindled', true); G.setFlag('lamp:road_waylamp', true);
      void play('opening_kindled', { player: p?.player });
    }
    refreshObjective(true);
  });
  on('bossDead', (p: { bossId: string }) => { if (G.area?.id !== 'undertow') bossDown(String(p?.bossId || '')); });   // Undertow wardens are not the story's bosses
  on('kill', (p: { target: Entity }) => { if (p?.target) onKill(p.target); });
  on('hit', (p: { target: Entity; info: { src: Entity | null } }) => {
    const t = p?.target;
    if (t && t.def === 'boss_glimmerhart' && (t as any).passive && p.info?.src?.kind === 'player'
      && testCond({ all: [{ lead: 'oil', at: 'glade' }, { not: { lead: 'oil', at: 'stood' } }, { flag: 'lead_oil', lt: 2 }] })) void play('oil_hunt_start', { player: p.info.src });
  });
  on('partyWipe', () => failEncounters());
  on('respawn', () => { failEncounters(); if (flag('opening')) void play('gutter_wake'); });
  on('leadAdvanced', () => { refreshObjective(true); if (LEAD_BY_ID.glass && testCond({ lead: 'glass', at: 'siege' })) ensureSpots(); });
  on('flag', (p: { key: string }) => { if (p?.key === 'opening' || p?.key === 'met_sabine' || p?.key === 'endgame') refreshObjective(true); });
  on('storyComplete', (p: { ending: string }) => { void completeChapter(String(p?.ending || flag('ending') || 'unknown')).then(() => refreshObjective(true)); });

  try {
    registerInteraction('barricade_spot', {
      use: (player, target) => { buildBarricade(String((target as any).tag || ''), player); },
      prompt: (_p, target) => spotPrompt(target),
    });
  } catch { /* headless */ }

  // a loaded save: put everyone back where the story left them once the world exists
  on('playerJoin', () => { if (flag('opening')) { reapplyWorld(); refreshObjective(true); } });
  if (typeof window !== 'undefined' && typeof setInterval === 'function') setInterval(pump, 100);
  // also pump from the sim itself (every 0.1 s of GAME time): under agent step-lock the wall clock barely moves
  try {
    const sim = G.sim as unknown as { step(): void; __storyPump?: boolean };
    if (sim && !sim.__storyPump) { sim.__storyPump = true; const step = sim.step.bind(sim); let n = 0; sim.step = () => { step(); if (++n >= 12) { n = 0; pump(); } }; }
  } catch { /* headless */ }
  if (G.dev && typeof window !== 'undefined') {
    (window as any).__story = { play, RT, tick: tickStory, bossDown, moveNpc, bark: worldBark, fadeTo, trigger: onTrigger };
  }
}
