// AI observatory: run the average bot through the story and measure what enemies actually do near the player.
import { World } from '../../src/sim/world';
import { newChar } from '../../src/sim/items';
import { emptyInput, K, AS } from '../../src/sim/ent';
import { Brain } from '../../src/bot';
const w = new World(31); const p = w.addPlayer(0, newChar(0)); const b = new Brain(w, p); b.skill = 0.5; const inp = emptyInput();
const NAMES = ['idle', 'wander', 'suspect', 'chase', 'circle', 'windup', 'strike', 'recover', 'flee', 'stagger', 'hidden', 'special', 'return', 'dead', 'stunned'];
const stateTime: Record<string, number> = {}; const ev: Record<string, number> = {}; const prev = new Map<number, number>(); let simultaneous = 0, samples = 0, maxAtk = 0, hitsTaken = 0, lastHit = 0; const gaps: number[] = [];
for (let tick = 0; tick < 60 * 60 * 40 && !w.story.complete; tick++) {
  b.think(inp); w.step([inp]);
  for (const e of w.events) { if (e.t === 'steal') ev.gullThefts = (ev.gullThefts ?? 0) + 1; if (e.t === 'clank') ev.armourDeflects = (ev.armourDeflects ?? 0) + 1; if (e.t === 'stagger') ev.staggers = (ev.staggers ?? 0) + 1; if (e.t === 'alert') ev.alerts = (ev.alerts ?? 0) + 1; if (e.t === 'suspect') ev.suspicions = (ev.suspicions ?? 0) + 1; if (e.t === 'parry') ev.parries = (ev.parries ?? 0) + 1; if (e.t === 'dodged') ev.perfectDodges = (ev.perfectDodges ?? 0) + 1; if (e.t === 'hurt') { hitsTaken++; if (lastHit) gaps.push(w.time - lastHit); lastHit = w.time; } if (e.t === 'kill' && !w.nearestPlayer(e.x!, e.y!, 6)) ev.killsFarFromPlayer = (ev.killsFarFromPlayer ?? 0) + 1; }
  w.events.length = 0;
  if (tick % 6 === 0) {
    let atk = 0, engaged = 0;
    for (const e of w.near(p.x, p.y, 12)) { if (e.k !== K.Enemy || !e.alive || !e.ai) continue; const st = e.ai.st; const was = prev.get(e.id); if (was !== st) { prev.set(e.id, st); const k = `→${NAMES[st]}`; ev[k] = (ev[k] ?? 0) + 1; if (was === AS.Hidden) ev.ambushesSprung = (ev.ambushesSprung ?? 0) + 1; } if (st >= AS.Chase && st !== AS.Hidden && st !== AS.Return && st !== AS.Dead) { engaged++; stateTime[NAMES[st]] = (stateTime[NAMES[st]] ?? 0) + 1; } if (st === AS.Windup || st === AS.Strike) atk++; }
    if (engaged) { samples++; if (atk >= 2) simultaneous++; maxAtk = Math.max(maxAtk, atk); }
  }
}
const tot = Object.values(stateTime).reduce((a, c) => a + c, 0);
console.log('story complete:', w.story.complete, 'time', (w.time / 60).toFixed(1), 'min');
console.log('time share of engaged enemies:', Object.entries(stateTime).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${(v / tot * 100).toFixed(0)}%`).join(', '));
console.log('transitions/events:', JSON.stringify(ev));
gaps.sort((a, c) => a - c);
console.log(`combat samples ${samples}; ≥2 enemies attacking at once in ${(simultaneous / samples * 100).toFixed(1)}% (max ${maxAtk}); hits taken ${hitsTaken}; median gap between hits ${gaps[gaps.length >> 1]?.toFixed(1)}s`);
