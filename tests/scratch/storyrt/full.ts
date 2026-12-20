// bun tests/scratch/storyrt/full.ts — plays the chapter three times (one per ending) through the story runtime with stubbed services.
import { G } from '../../../src/core/game';
import { initStoryRuntime, tickStory, RT, idle } from '../../../src/story/runtime/index';
import { story } from '../../../src/meta/story';
import { resetStory, storyApi } from '../../../src/story/index';

const X = G as any;
let picks: string[] = [], banners: string[] = [], objectives: string[] = [], completes = 0, nextId = 1, bar: any = null;
const errs: string[] = [];
const ok = (c: unknown, msg: string) => { if (!c) errs.push(msg); };
const warn = console.warn; console.warn = (...a: unknown[]) => { errs.push('WARN ' + a.map(String).join(' ')); warn(...a); };

const mkEnt = (kind: string, def: string, x: number, y: number): any => ({ id: nextId++, kind, def, x, y, z: 0, hp: 10, maxHp: 10, dead: false, remove: false, hidden: false, team: 2, height: 1, sprite: '', anim: 'idle',
  mob: kind === 'mob' ? { moveX: 0, moveY: 0, targetId: 0, mem: {}, def: { team: 2 } } : undefined });
X.ui = {
  dialog: async (l: any) => { if (!l.choices) return 0; const i = l.choices.findIndex((c: any) => !c.disabled && picks.includes(c.text)); return i >= 0 ? i : l.choices.findIndex((c: any) => !c.disabled); },
  toast() {}, banner: (t: string) => { banners.push(t); }, objective: (t: string) => { objectives.push(t); }, bossBar: (b: any) => { bar = b; },
  blocking: false, currentScreen: () => null,
};
const sections: Record<string, any> = {};
X.save = { register: (n: string, s: any) => { sections[n] = s; }, save() {} };
X.audio = { play() {}, music() {} };
X.fx = { floatText() {}, burst() {} };
X.sim = {
  started: true,
  spawn: (def: string, x: number, y: number, o: any) => { const e = mkEnt(/^(dimling|husk|snuffer|mourner|lurker|poacher_|boss_)/.test(def) ? 'mob' : 'prop', def, x, y); if (o?.id) e.tag = o.id; G.area.entities.push(e); return e; },
  setArea: (id: string, x: number, y: number) => { const from = G.area?.id || ''; G.area = X.areas[id]; for (const p of G.players) { p.x = x; p.y = y; if (!G.area.entities.includes(p)) G.area.entities.push(p); } if (from !== id) G.events.emit('areaChange', { from, to: id }); },
  damage() {}, walkable: () => true,
};
for (const id of ['vale', 'chapel', 'beacon']) X.areas[id] = { id, entities: [] };
G.events.on('storyComplete', () => { completes++; });
initStoryRuntime();
RT.fast = true;

const tick = async (s: number) => { for (let t = 0; t < s; t += 0.25) { G.time.now += 0.25; tickStory(0.25); } await idle(); };
const ev = async (n: string, p: any) => { G.time.now += 1; (G.events as any).emit(n, p); await idle(); };
const hero = () => G.players[0];
const trig = (id: string) => ev('trigger', { id, area: G.area.id, player: hero() });
const use = (npcId: string) => ev('objectUse', { obj: { type: 'npc', npcId, x: 0, y: 0 }, entity: null, player: hero() });
const run = async (id: string) => { await storyApi.run(id); await idle(); };
const boss = async (id: string) => { ok(G.area.entities.some((e: any) => e.def === 'boss_' + id), 'boss entity missing: ' + id); await ev('bossDead', { bossId: id, def: 'boss_' + id }); };
const killAll = () => { for (const e of G.area.entities as any[]) if (e.kind === 'mob' && !e.def.startsWith('boss_') && !e.dead) { e.dead = true; (G.events as any).emit('kill', { target: e, by: hero() }); } };
const lead = (id: string) => storyApi.leads().find(l => l.id === id)!;

async function opening() {
  for (const k in G.flags) delete G.flags[k];
  resetStory(); sections.story?.reset?.(); (G.events as any).emit('newGame', {});
  story.completed = false; story.ending = ''; completes = 0; banners = []; RT.log.length = 0; G.time.now += 100;
  for (const a of Object.values(X.areas) as any[]) a.entities.length = 0;
  G.players.length = 0; G.area = null as any;
  const p = mkEnt('player', 'hero', 182, 168); p.player = { wax: 0, lanternOn: true, inputSlot: 0, flame: 0, maxFlame: 3, flask: 0, maxFlask: 2 }; G.players.push(p);
  G.env.tod = 0.5;
  X.sim.setArea('vale', 182, 168); await idle();
  ok(G.flags.opening === 1, 'opening_wake did not run');
  await trig('intro_fog');
  await ev('kindle', { lampId: 'lamp:road', player: hero() });
  await tick(3); ok(G.area.entities.some((e: any) => e.def === 'dimling'), 'opening dimlings not spawned');
  killAll(); await tick(2); ok(RT.log.includes('opening_shutter'), 'opening_shutter not played');
  await trig('village_gate'); ok(G.flags.met_sabine === true, 'gate scene');
  ok(G.flags['npc_at:sabine'] === 'inn', 'sabine not moved to inn');
  await use('sabine'); ok(G.flags.opening === 3, 'hearth scene'); ok(lead('flame').active && lead('oil').active && lead('glass').active, 'three leads open');
  ok(/another lead/.test(objectives[objectives.length - 1] || ''), 'objective should not force an order: ' + objectives[objectives.length - 1]);
}
async function flame(choice: string) {
  picks = [choice, 'The chapel will not wait.'];
  await run('flame_odile_hearth'); ok(G.flags['npc_at:odile'] === 'marsh_edge', 'odile to marsh');
  await use('odile'); await use('fenwick'); await use('odile'); ok(lead('flame').stageId === 'chapel', 'flame stage chapel, got ' + lead('flame').stageId);
  X.sim.setArea('chapel', 5, 5); await idle(); ok(RT.log.includes('flame_nave'), 'nave');
  await trig('choirmaster_arena'); await boss('choirmaster');
  await trig('flame_altar'); ok(G.flags.lead_flame === 2, 'flame resolved');
  X.sim.setArea('vale', 80, 212); await idle();
}
async function oil(stand: boolean) {
  await run('oil_brannoch_ledger'); await use('wren');
  await trig('thorn_gate'); await trig('hart_glade'); ok(lead('oil').stageId === 'glade', 'oil glade');
  const hart = (G.area.entities as any[]).find(e => e.def === 'boss_glimmerhart'); ok(hart && hart.passive, 'hart revealed passive');
  if (stand) {
    hero().x = hart.x + 1; hero().y = hart.y; hero().player!.lanternOn = false; await tick(1); hero().player!.lanternOn = true;
    ok(lead('oil').stageId === 'stood', 'oil stood'); await tick(3); killAll(); await tick(2);
    ok(RT.log.includes('oil_duel_pre'), 'duel'); await boss('brannoch'); ok(G.flags.oil === 'glimmercap', 'glimmercap');
  } else {
    await ev('hit', { target: hart, info: { src: hero() } }); ok(!hart.passive, 'hart hostile'); await boss('glimmerhart'); ok(G.flags.oil === 'tallow', 'tallow');
  }
  ok(G.flags.lead_oil === 2, 'oil resolved');
}
async function glass(grind: string, failFirst: boolean) {
  picks = ['Light the kiln.', grind];
  await use('marta'); ok(G.flags.siege_active === 'kiln_siege', 'siege started'); ok(G.flags['unlock:build'] === true, 'build unlocked');
  ok((G.area.entities as any[]).filter(e => e.def === 'barricade_spot').length === 6, 'six barricade spots');
  await ev('objectUse', { obj: { type: 'barricade_spot', id: 'barricade:east_a' }, entity: null, player: hero() });
  ok((G.area.entities as any[]).some(e => e.def === 'barricade' && !e.remove), 'barricade built'); ok(G.flags['item:barricade_kit'] === 3, 'kit spent: ' + G.flags['item:barricade_kit']);
  if (failFirst) {
    await tick(12); for (const e of G.area.entities as any[]) if (e.kind === 'mob') { e.x = 60.5; e.y = 119.5; }
    await tick(40); ok(RT.log.includes('glass_siege_fail'), 'siege fail script'); ok(!G.flags.siege_active, 'siege cleared after fail'); ok(bar === null, 'kiln bar hidden');
    ok(G.flags['item:barricade_kit'] === 4, 'kits refunded');
    await use('marta'); ok(G.flags.siege_active === 'kiln_siege', 'siege restarted');
  }
  let waves = 0;
  for (let i = 0; i < 40 && G.flags.siege_active; i++) { await tick(8); if ((G.area.entities as any[]).some(e => e.kind === 'mob' && !e.dead && !e.def.startsWith('boss_'))) waves++; killAll(); }
  ok(waves >= 3, 'three waves, saw ' + waves); ok(lead('glass').stageId === 'mine', 'siege won → mine, got ' + lead('glass').stageId);
  await trig('hollow'); await boss('hollow_maw'); ok(lead('glass').stageId === 'return', 'maw dead');
  await use('marta'); ok(G.flags.lead_glass === 2, 'glass resolved');
}
async function finale(ending: string, choice: string) {
  ok(G.flags.lead_beacon === 1, 'beacon unlocked after two leads');
  picks = [choice, 'Come down to the village.'];
  await use('sabine'); ok(lead('beacon').stageId === 'climb', 'climb');
  await trig('rise_foot');
  await trig('beacon_door'); ok(RT.log.includes('beacon_tower_locked'), 'tower locked by day');
  G.env.tod = 0.9; G.time.now += 60; await trig('beacon_door'); ok(lead('beacon').stageId === 'tower', 'tower by night, got ' + lead('beacon').stageId);
  X.sim.setArea('beacon', 5, 5); await idle();
  await trig('lamp_room'); await boss('maren'); await boss('undertow');
  await tick(2);
  ok(completes === 1, 'storyComplete fired ' + completes + 'x'); ok(story.completed && story.ending === ending, `story.completed ${story.completed} ending ${story.ending} != ${ending}`);
  ok(G.flags.ending === ending, 'flag ending'); ok(G.flags.endgame === 1, 'flag endgame'); ok(G.area.id === 'vale', 'back in the village');
  ok(RT.banner.startsWith('Chapter Complete') && banners.includes(RT.banner), 'chapter banner: ' + RT.banner);
  ok(G.flags.lead_beacon === 2, 'beacon lead resolved'); ok(!G.flags.ending_pending, 'ending_pending cleared');
  ok(/Undertow/.test(objectives[objectives.length - 1] || ''), 'endgame objective: ' + objectives[objectives.length - 1]);
  console.log(`  ${ending}: ${RT.banner} | scripts ${RT.log.length}`);
}

await opening(); await oil(false); await glass('The old grind.', true); await finale('long_burn', 'Relight the Beacon.');
await opening(); await flame('Take the First Flame.'); await glass("Marta's grind.", false); await finale('quiet_tide', 'Leave it dark.');
await opening(); await glass("Marta's grind.", false); await flame('Take only an ember.'); await oil(true); await finale('vigil', 'Tend it as a hearth.');
console.log(errs.length ? 'FAIL\n' + errs.join('\n') : 'OK: opening + 2-3 leads + finale, three endings');
process.exit(errs.length ? 1 : 0);
