// bun tests/scratch/story/walk.ts — static validation + a playthrough of all 8 lead/choice combos per ending.
import { G } from '../../../src/core/game';
import { SCRIPTS, LEADS, LEAD_BY_ID, NPCS, NPC_BY_ID, SPEAKERS, ENDINGS, LORE, BESTIARY, BARKS, TIPS, initStory, resetStory, runScript } from '../../../src/story/index';
import type { Step, Cond } from '../../../src/story/index';

const errs: string[] = []; const hooks = new Map<string, Set<string>>(); const flagsW = new Set<string>(); const flagsR = new Set<string>();
let words = 0, lines = 0; const MAX = 95;
const txt = (t: string, where: string) => { lines++; words += t.split(/\s+/).length; if (t.length > MAX) errs.push(`LONG(${t.length}) ${where}: ${t}`); };
const spk = (w: string, where: string) => { if (w && !NPC_BY_ID[w] && !SPEAKERS[w]) errs.push(`speaker ${w} @${where}`); if (w === 'pip') errs.push('Pip speaks @' + where); };
function cond(c: Cond | undefined, where: string) {
  if (c === undefined || typeof c === 'boolean') return;
  if ('all' in c) c.all.forEach(x => cond(x, where)); else if ('any' in c) c.any.forEach(x => cond(x, where)); else if ('not' in c) cond(c.not, where);
  else if ('lead' in c) { const l = LEAD_BY_ID[c.lead]; if (!l || (c.at && !l.stages.some(s => s.id === c.at))) errs.push(`cond lead ${c.lead}:${c.at} @${where}`); }
  else if ('flag' in c) flagsR.add(c.flag.startsWith('lamp:') ? 'lamp:*' : c.flag);
}
function walk(steps: Step[], id: string) {
  for (const s of steps) switch (s.op) {
    case 'say': case 'bark': spk(s.who, id); txt(s.text, id); break;
    case 'toast': txt(s.text, id); break;
    case 'banner': txt(s.title, id); if (s.sub) txt(s.sub, id); break;
    case 'choice': if (s.who) spk(s.who, id); if (s.text) txt(s.text, id);
      if (!s.options.length) errs.push('empty choice @' + id);
      if (s.loop && !s.options.some(o => o.exit)) errs.push('menu without exit @' + id);
      for (const o of s.options) { txt(o.text, id); if (o.hint) txt(o.hint, id); if (o.req) txt(o.req, id); cond(o.if, id); if (s.major && !o.hint) errs.push(`major option without cost @${id}: ${o.text}`); walk(o.then, id); } break;
    case 'if': cond(s.cond, id); walk(s.then, id); if (s.else) walk(s.else, id); break;
    case 'set': flagsW.add(s.flag); break;
    case 'lead': if (!LEAD_BY_ID[s.id]?.stages.some(x => x.id === s.stage)) errs.push(`lead ${s.id}:${s.stage} @${id}`); break;
    case 'call': if (!SCRIPTS[s.script]) errs.push(`call ${s.script} @${id}`); break;
    case 'hook': { const a = hooks.get(s.name) || new Set(); a.add(Object.keys(s.args || {}).join(',')); hooks.set(s.name, a); const t = s.args?.then ?? s.args?.fail; for (const k of ['then', 'fail']) { const v = s.args?.[k]; if (typeof v === 'string' && !SCRIPTS[v]) errs.push(`hook then ${v} @${id}`); } void t; break; }
    case 'emote': if (!NPC_BY_ID[s.who]) errs.push(`emote who ${s.who} @${id}`); break;
    case 'remind': spk(s.who, id); break;
    case 'complete': flagsW.add('ending'); break;
  }
}
for (const [id, sc] of Object.entries(SCRIPTS)) walk(sc, id);
for (const n of NPCS) { for (const s of [n.talk, ...(n.talkRules || []).map(r => r.script)]) if (!SCRIPTS[s]) errs.push(`npc ${n.id} script ${s}`); (n.talkRules || []).forEach(r => cond(r.if, 'npc ' + n.id)); }
for (const l of LEADS) for (const s of l.stages) { if (s.quote) { spk(s.quote.who, 'lead ' + l.id); s.quote.lines.forEach(t => txt(t, 'lead ' + l.id)); } }
for (const e of ENDINGS) { cond(e.requires, e.id); for (const l of e.npcLines) { spk(l.who, e.id); cond(l.if, e.id); } for (const [w, t] of Object.entries(e.post)) { spk(w, e.id); txt(t, e.id + ' post'); } }
for (const l of LORE) txt(l.text, 'lore ' + l.id); TIPS.forEach(t => txt(t, 'tip'));
for (const b of BESTIARY) { b.lines.forEach(t => txt(t, 'best ' + b.id)); txt(b.weakness, 'best ' + b.id); }
for (const [n, set] of Object.entries(BARKS)) { if (!NPC_BY_ID[n]) errs.push('bark npc ' + n); if (set.idle.length < 5) errs.push('few idle barks ' + n);
  for (const b of [...set.idle, ...set.night, ...Object.values(set.events).flat()]) { txt(typeof b === 'string' ? b : b.text, 'bark ' + n); if (typeof b !== 'string') cond(b.if, 'bark ' + n); } }
if (LORE.length !== 12 || TIPS.length !== 10) errs.push('lore/tips count');

// ---- playthroughs with a fake G
const g = G as any; let pick: (choices: { text: string; disabled?: boolean }[]) => number = () => 0; let completes: string[] = [];
g.ui = { dialog: async (l: any) => (l.choices ? pick(l.choices) : 0), say: async () => 0, toast() {}, banner() {}, objective() {} };
g.events = { emit: (n: string, p: any) => { if (n === 'storyComplete') completes.push(p.ending); }, on() {} };
g.players = [{ player: { wax: 0 } }]; g.dev = false; g.save = undefined;
const story = initStory(); story.registerHook('wait', () => {});
const want = (...subs: string[]) => (cs: { text: string; disabled?: boolean }[]) => { for (const s of subs) { const i = cs.findIndex(c => c.text.includes(s)); if (i >= 0) { if (cs[i].disabled) throw new Error('disabled: ' + s); return i; } } const i = cs.findIndex(c => /Leave|Later|Good evening|Not |Off you|Rest|Keep it/.test(c.text)); return i >= 0 ? i : cs.length - 1; };
const reached = new Set<string>(); let runs = 0;
async function play(flame: string | null, oil: string | null, lens: string | null, ending: string, wax = 0): Promise<string> {
  for (const k of Object.keys(g.flags)) delete g.flags[k]; resetStory(); completes = []; g.players[0].player.wax = wax; runs++;
  const p = want('Take the First Flame', 'Take only an ember', 'old grind', "Marta's grind", 'Light the kiln', 'Stand the night', 'Come down', ENDINGS.find(e => e.id === ending)!.choice);
  const run = async (id: string, sub?: string) => { pick = sub ? want(sub, 'Stand the night', 'Light the kiln', 'Come down', ENDINGS.find(e => e.id === ending)!.choice) : p; if (!SCRIPTS[id]) throw new Error('no script ' + id); await runScript(id); };
  for (const s of ['opening_wake', 'opening_waylamp', 'opening_kindled', 'opening_shutter', 'opening_cart', 'opening_gate', 'hearth_scene', 'fallow_rise_arrive']) await run(s);
  if (flame) { for (const s of ['flame_odile_hearth', 'flame_odile_marsh', 'flame_fenwick', 'flame_fenwick_dawn', 'flame_chapel_door', 'flame_nave', 'flame_plaque', 'flame_choirmaster_pre', 'flame_choirmaster_dead']) await run(s); await run('flame_altar', flame === 'taken' ? 'Take the First Flame' : 'Take only an ember'); await run(story.npcScriptFor('odile')); }
  if (oil) { for (const s of ['oil_brannoch_ledger', 'oil_wren_plea', 'oil_spoor', 'oil_glade']) await run(s); for (const s of oil === 'tallow' ? ['oil_hunt_start', 'oil_hart_dead'] : ['oil_calm', 'oil_duel_pre', 'oil_brannoch_down']) await run(s); await run(story.npcScriptFor('brannoch')); await run(story.npcScriptFor('wren')); }
  if (lens) { if (story.npcScriptFor('marta') !== 'glass_marta_kiln') throw new Error('marta rule'); for (const s of ['glass_marta_kiln', 'glass_siege_dawn', 'glass_hollow', 'glass_maw_dead']) await run(s); if (story.npcScriptFor('marta') !== 'glass_lens_truth') throw new Error('marta rule 2'); await run('glass_lens_truth', lens === 'burning' ? 'old grind' : "Marta's grind"); }
  if (!story.canFinale()) throw new Error('finale locked');
  if (story.npcScriptFor('sabine') !== 'beacon_sabine') throw new Error('sabine rule: ' + story.npcScriptFor('sabine'));
  for (const s of ['beacon_sabine', 'beacon_causeway', 'beacon_tower', 'beacon_stair', 'beacon_maren_pre', 'beacon_maren_down', 'beacon_undertow_dead']) await run(s);
  if (completes.length !== 1) throw new Error('storyComplete x' + completes.length);
  if (!story.journal().find(j => j.leadId === 'beacon')?.done) throw new Error('beacon lead not done');
  for (const n of NPCS) await run(story.npcScriptFor(n.id)); // post-game hub lines
  reached.add(completes[0]); return g.flags.ending;
}
const opts = <T,>(a: T[]) => a;
for (const fl of opts<string | null>(['taken', 'ember', null])) for (const oi of opts<string | null>(['tallow', 'glimmercap', null])) for (const le of opts<string | null>(['burning', 'hearth', null])) {
  if ([fl, oi, le].filter(Boolean).length < 2) continue;
  for (const e of ENDINGS) {
    const can = e.id === 'quiet_tide' || (e.id === 'long_burn' ? !!oi : le === 'hearth' && (fl === 'ember' || oi === 'glimmercap'));
    try { const got = await play(fl, oi, le, e.id); if (!can) errs.push(`ending ${e.id} reachable but should be gated: ${fl}/${oi}/${le}`); else if (got !== e.id) errs.push(`wanted ${e.id} got ${got}`); }
    catch (x) { if (can || !String(x).includes('disabled')) errs.push(`play ${fl}/${oi}/${le}/${e.id}: ${x}`); }
  }
}
try { if (await play('ember', null, 'burning', 'long_burn', 450) !== 'long_burn' || g.players[0].player.wax !== 50) errs.push('wax relight'); } catch (x) { errs.push('wax relight: ' + x); }
for (const e of ENDINGS) if (!reached.has(e.id)) errs.push('ending unreachable: ' + e.id);
for (const k of ['flame', 'oil', 'lens', 'fenwick_saved', 'tam_petted_pip', 'maren_fate', 'ending']) { if (!flagsW.has(k)) errs.push('flag never written: ' + k); if (!flagsR.has(k)) errs.push('flag never read: ' + k); }
console.log(`scripts ${Object.keys(SCRIPTS).length}  lines ${lines}  words ${words}  playthroughs ${runs}`);
console.log('flags written:', [...flagsW].sort().join(' ')); console.log('flags read:', [...flagsR].sort().join(' '));
console.log('hooks:', [...hooks].map(([n, a]) => `${n}(${[...a].filter(Boolean).join(' | ')})`).join('; '));
console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'OK');
