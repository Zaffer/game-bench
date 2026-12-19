// Does attack-only play pay? A level-11 sailor against a mixed pack: (a) mash strike, never defend; (b) the built-in brain, which rolls on tells.
import { World } from '../../src/sim/world';
import { newChar, makeWeapon, rollItem } from '../../src/sim/items';
import { emptyInput, BTN, K } from '../../src/sim/ent';
import { Brain } from '../../src/bot';
const PACK = process.argv[2] === 'small' ? ['w_deck', 'w_deck', 'w_harp', 'scuttler'] : process.argv[2] === 'judge' ? ['w_brute', 'w_lamp', 'w_deck', 'w_deck', 'w_deck'] : ['w_deck', 'w_deck', 'w_deck', 'w_harp', 'w_harp', 'w_brute', 'w_lamp', 'scuttler', 'scuttler', 'scuttler'];
function run(mode: 'mash' | 'brain', seed: number, level: number, wc: 'cutlass' | 'gaff' | 'maul' | 'hatchet' | 'gun') {
  const w = new World(seed); w.headless = true; const c = newChar(0); const p = w.addPlayer(0, c);
  while (c.level < level) { c.xp = 1e9; w.giveXp(1); c.xp = 0; if (c.level > level) c.level = level; }
  c.pendingKnacks = 0; const tier = 1 + Math.floor(level / 2); c.gear.weapon = makeWeapon(wc, tier, 1); c.gear.coat = rollItem(w.rng, tier, { slot: 'coat', minRar: 1 }); c.gear.hat = rollItem(w.rng, tier, { slot: 'hat', minRar: 1 }); w.recalc(p); p.hp = p.maxHp; p.model = 'pl_' + wc;
  w.story.stage = 'leads'; w.flags.surge1 = 1; w.dayT = 0.2 * 840; w.tide = 0.12; p.x = p.px = 120; p.y = p.py = 150;
  for (const e of w.ents) if (e.k === K.Enemy) e.remove = true; w.step([emptyInput()]);
  PACK.forEach((d, i) => { const an = i / PACK.length * 6.283; const e = w.spawnEnemy(d, p.x + Math.cos(an) * 5, p.y + Math.sin(an) * 5, {}); e.ai!.alert = 1; e.ai!.tgt = p.id; });
  const b = new Brain(w, p); b.skill = 0.7; const inp = emptyInput(); const hp0 = p.hp; let t = 0, died = false, flask0 = p.pl!.flask;
  for (let i = 0; i < 60 * 90; i++) {
    const foes = w.ents.filter((e) => e.k === K.Enemy && e.alive && e.team !== 0 && Math.hypot(e.x - p.x, e.y - p.y) < 30); if (!foes.length) break;
    if (mode === 'brain') { b.mode = 'fight'; b.manualGoal = { x: p.x, y: p.y, zone: w.zone.id, r: 30 }; b.think(inp); }
    else { const f = foes.sort((a, q) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(q.x - p.x, q.y - p.y))[0]; const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) || 1; inp.ax = dx / d; inp.ay = dy / d; inp.aiming = true; inp.mx = d > 1.5 ? dx / d : 0; inp.my = d > 1.5 ? dy / d : 0; inp.held = BTN.ATK; inp.pressed = i % 6 === 0 ? BTN.ATK : 0; }
    w.step([inp]); w.events.length = 0; t += 1 / 60; if (p.pl!.ps === 6 || p.pl!.ps === 10 || p.hp <= 0) { died = true; break; }
  }
  const left = w.ents.filter((e) => e.k === K.Enemy && e.alive && e.team !== 0 && Math.hypot(e.x - p.x, e.y - p.y) < 30).length;
  return { t: +t.toFixed(0), lost: Math.round(hp0 - p.hp), hp0: Math.round(hp0), died, left, flasks: flask0 - p.pl!.flask, elvl: 0 };
}
if (process.argv[2] === 'judge') {
  for (const level of [6, 14]) for (const wc of ['maul', 'hatchet', 'cutlass', 'gaff', 'gun'] as const) for (const mode of ['mash', 'brain'] as const) {
    const rs = [1, 2, 3, 4, 5, 6].map((s) => run(mode, s, level, wc));
    const avg = (f: (r: any) => number) => Math.round(rs.reduce((a, r) => a + f(r), 0) / rs.length);
    console.log(`L${level} ${wc.padEnd(8)} ${mode.padEnd(5)} died ${rs.filter((r) => r.died).length}/6  t ${avg((r) => r.t)}s  lost ${avg((r) => r.lost)}/${rs[0].hp0}  flasks ${avg((r) => r.flasks * 10) / 10}`);
  }
} else
for (const level of [5, 8, 11]) for (const mode of ['mash', 'brain'] as const) {
  const rs = [1, 2, 3, 4].map((s) => run(mode, s, level, s % 2 ? 'cutlass' : 'gaff'));
  console.log(`L${level} ${mode.padEnd(5)}`, rs.map((r) => `${r.died ? 'DIED' : 'won '} ${r.t}s lost ${r.lost}/${r.hp0}${r.flasks ? ' +' + r.flasks + ' flask' : ''} left ${r.left}`).join(' | '));
}
