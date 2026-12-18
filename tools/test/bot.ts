// Headless full-story playthrough with the autoplay brain. Usage: bun tools/test/bot.ts [maxMinutes] [--ending n] [--two] [--quiet]
import { World } from '../../src/sim/world';
import { newChar } from '../../src/sim/items';
import { emptyInput, K, PS } from '../../src/sim/ent';
import { Brain } from '../../src/bot';
const args = process.argv.slice(2); const maxMin = +(args.find((a) => /^\d+$/.test(a)) ?? 120);
const quiet = args.includes('--quiet'); const ending = args.includes('--ending') ? +args[args.indexOf('--ending') + 1] : 1; const seed = args.includes('--seed') ? +args[args.indexOf('--seed') + 1] : 4242;
const w = new World(seed); const p = w.addPlayer(0, newChar(0)); const b = new Brain(w, p); b.ending = ending; b.wantAll = !args.includes('--two'); if (args.includes('--skill')) b.skill = +args[args.indexOf('--skill') + 1];
const inp = emptyInput(); let stage = '', zone = '', deaths = 0, lastLvl = 1; const t0 = performance.now();
const stamp = () => { const s = Math.floor(w.time); return `${String(Math.floor(s / 60)).padStart(3)}:${String(s % 60).padStart(2, '0')}`; };
const log = (m: string) => { if (!quiet) console.log(`[${stamp()}] ${m}`); };
let minHp = 1, flasks = 3, bossT = 0; let stall = 0, lx = 0, ly = 0; const kills: Record<string, number> = {}; let dmgTaken = 0, hpPrev = p.hp;
for (let tick = 0; tick < maxMin * 3600; tick++) {
  b.think(inp); w.step([inp]);
  for (const ev of w.events) {
    if (ev.t === 'banner') log(`  « ${ev.s} » ${ev.s2 ?? ''}`);
    else if (ev.t === 'levelup') { lastLvl = ev.a!; log(`  level ${ev.a}`); }
    else if (ev.t === 'xp' && w.time < 40) log(`  xp +${ev.a}`);
    else if (ev.t === 'kill') { kills[ev.s!] = (kills[ev.s!] ?? 0) + 1; if (['captain', 'matron', 'oldglim', 'undertow', 'duelist'].includes(ev.s!)) log(`  ✔ boss down in ${(w.time - bossT).toFixed(0)}s, lowest hp ${(minHp * 100).toFixed(0)}%, flasks used ${flasks - p.pl!.flask}`); }
    else if (ev.t === 'down') { deaths++; log(`  ✖ DOWN at (${p.x.toFixed(0)},${p.y.toFixed(0)}) in ${w.zone.id}, near: ${w.near(p.x, p.y, 6).filter((e) => e.k === K.Enemy && e.alive).map((e) => e.def).join(',')}`); }
    else if (ev.t === 'swept') log('  ~ swept away by the tide');
    else if (ev.t === 'learn') log(`  + skill ${ev.s}`);
    else if (ev.t === 'loot' && (ev.a ?? 0) >= 2) log(`  + loot ${ev.s}`);
    else if (ev.t === 'boss') { log(`  !! boss ${ev.s}`); minHp = 1; flasks = p.pl!.flask; bossT = w.time; }
    else if (ev.t === 'kill' && (ev.b || ['captain', 'matron', 'oldglim', 'undertow', 'duelist'].includes(ev.s!))) log(`  ✔ boss down in ${(w.time - bossT).toFixed(0)}s, lowest hp ${(minHp * 100).toFixed(0)}%, flasks used ${flasks - p.pl!.flask}`);
    else if (ev.t === 'journal' && !quiet) log(`  ✎ ${ev.s}: ${ev.s2}`);
  }
  w.events.length = 0;
  if (p.hp < hpPrev) dmgTaken += hpPrev - p.hp; hpPrev = p.hp; minHp = Math.min(minHp, p.hp / p.maxHp);
  if (w.story.stage !== stage || w.zone.id !== zone) { stage = w.story.stage; zone = w.zone.id; log(`STAGE ${stage} / ${zone}  lvl ${p.pl!.char.level} hp ${Math.ceil(p.hp)}/${p.maxHp} dmg ${Math.round(p.pl!.stats.dmg * p.pl!.stats.dmgMul)} wpn ${p.pl!.char.gear.weapon.name} brass ${p.pl!.char.brass}`); }
  if (tick % 600 === 0) { if (Math.hypot(p.x - lx, p.y - ly) < 1.5 && p.pl!.ps !== PS.Washed) { stall++; if (stall >= 3 && stall % 3 === 0) { const g = b.goal(); log(`  … stalled ${stall * 10}s at (${p.x.toFixed(1)},${p.y.toFixed(1)}) ${w.zone.id} goal ${g ? `${g.zone}(${g.x.toFixed(1)},${g.y.toFixed(1)}) use=${g.use}` : 'none'} prompt="${p.pl!.prompt}" tide ${w.tide.toFixed(2)} ph ${w.phase().toFixed(2)} ps ${p.pl!.ps} hp ${Math.ceil(p.hp)} near=[${w.ents.filter((e) => e.k === K.Enemy && Math.hypot(e.x - p.x, e.y - p.y) < 14).map((e) => `${e.def}:${e.alive ? 'A' : 'D'}:st${e.ai!.st}:(${e.x.toFixed(0)},${e.y.toFixed(0)}):hp${e.hp}`).join(' ')}]`); } if (stall > 6) { const t = (b as any).target(); log(`ABORT: stalled; target=${t ? t.def + ' st' + t.ai.st : 'none'} inp mx=${inp.mx.toFixed(2)} my=${inp.my.toFixed(2)} pressed=${inp.pressed} held=${inp.held} lull=${(b as any).lull} mode=${b.mode} dodgeCd=${(b as any).dodgeCd} jitter=${(b as any).jitter} path=${(b as any).path ? (b as any).path.length : 'null'} glim=${JSON.stringify(w.ents.filter((e) => e.def === 'oldglim').map((e) => ({ d: e.data, hostile: w.hostile(p, e), team: e.team, dist: Math.hypot(e.x - p.x, e.y - p.y), near: w.near(p.x, p.y, 11).includes(e) })))} areas=[${w.ents.filter((e) => e.k === K.Area).map((e) => e.def + ':' + e.ttl.toFixed(1)).join(',')}]`); break; } if (stall > 60) { log('ABORT: stalled 10 min'); break; } } else stall = 0; lx = p.x; ly = p.y; }
  if (w.story.complete) { log(`=== STORY COMPLETE (ending ${w.story.ending}) at ${stamp()} — level ${p.pl!.char.level}, deaths ${deaths}, dmg taken ${Math.round(dmgTaken)}`); break; }
}
const c = p.pl!.char;
console.log(`RESULT complete=${w.story.complete} time=${stamp().trim()} stage=${w.story.stage} level=${c.level} deaths=${deaths} knacks=${c.knacks.length} skills=${c.skills.length} brass=${c.brass} kills=${JSON.stringify(kills)} real=${((performance.now() - t0) / 1000).toFixed(1)}s`);
