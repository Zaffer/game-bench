// Headless checks for the optional character threads: burying Odd, walking the Net-Mender home.
import { World } from '../../src/sim/world';
import { newChar } from '../../src/sim/items';
import { emptyInput, K } from '../../src/sim/ent';
import { Brain } from '../../src/bot';
const w = new World(11); const p = w.addPlayer(0, newChar(0)); const b = new Brain(w, p); b.skill = 0.6; const inp = emptyInput();
const scenes: string[] = [];
const run = (secs: number, until: () => boolean, f: () => void = () => b.think(inp)) => { for (let i = 0; i < secs * 60; i++) { f(); w.step([inp]); for (const ev of w.events) if (ev.t === 'scene') scenes.push(ev.s!); w.events.length = 0; if (until()) return true; } return false; };
console.log('reach leads:', run(15 * 60, () => w.story.stage === 'leads'), (w.time / 60).toFixed(1));
w.flags.god = 1;
const goto = (x: number, y: number, secs: number, until: () => boolean) => { b.mode = 'goto'; b.manualGoal = { x, y, zone: 'overworld', r: 1.6 }; return run(secs, until); };
// Odd
const m = w.zone.markers; console.log('walk to Odd:', goto(m.cook.x - 1, m.cook.y + 0.6, 120, () => Math.hypot(p.x - m.cook.x, p.y - m.cook.y) < 2));
const odd = w.ents.find((e) => e.k === K.Npc && e.def === 'cook'); console.log('prompt:', odd && w.story.npcPrompt(odd, p)); if (odd) w.story.talk(odd, p);
console.log('buried:', !!w.flags.odd_buried, 'grave:', w.ents.some((e) => e.model === 'grave1'), 'scenes', scenes.join(','));
// the Net-Mender
const me = w.ents.find((e) => e.data?.mender)!; console.log('mender at', me?.x.toFixed(0), me?.y.toFixed(0));
console.log('walk to mender:', goto(me.x - 2, me.y + 1, 240, () => !!w.flags.mender_met), 'met', w.flags.mender_met);
const t0 = w.time; let minD = 99, maxD = 0;
b.mode = 'goto'; b.manualGoal = { x: m.gate.x + 3, y: m.gate.y, zone: 'overworld', r: 1.6 };
const ok = run(600, () => !!w.flags.mender_done, () => { b.think(inp); const d = Math.hypot(me.x - p.x, me.y - p.y); maxD = Math.max(maxD, d); if (d > 6) { inp.mx = 0; inp.my = 0; inp.held = 0; inp.pressed = 0; } });
console.log('home:', ok, 'took', (w.time - t0).toFixed(0) + 's', 'maxD', maxD.toFixed(1), 'player', p.x.toFixed(0), p.y.toFixed(0), 'mender', me.x.toFixed(0), me.y.toFixed(0), 'scenes', scenes.join(','));
console.log(ok && w.flags.odd_buried ? 'SIDE OK' : 'SIDE FAIL');
