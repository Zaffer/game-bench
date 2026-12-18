import { World } from '../../src/sim/world';
import { newChar } from '../../src/sim/items';
import { emptyInput, BTN, K } from '../../src/sim/ent';
const t0 = performance.now();
const w = new World();
console.log('gen ms', (performance.now() - t0).toFixed(0), 'props', w.zone.props.length, 'ents', w.ents.length);
const p = w.addPlayer(0, newChar(0));
const inp = emptyInput();
const t1 = performance.now();
for (let i = 0; i < 3600; i++) {
  inp.mx = -0.7; inp.my = 0.1; inp.pressed = i % 40 === 0 ? BTN.ATK : i % 97 === 0 ? BTN.DODGE : 0; inp.held = 0;
  w.step([inp]); w.events.length = 0;
}
console.log('3600 ticks ms', (performance.now() - t1).toFixed(0), 'pos', p.x.toFixed(1), p.y.toFixed(1), 'hp', p.hp, 'lvl', p.pl!.char.level, 'stage', w.story.stage, 'enemies', w.ents.filter((e) => e.k === K.Enemy).length);
