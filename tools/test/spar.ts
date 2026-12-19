// Headless check of Pip's scrap ring: each pet type against each stray, with a coach who whistles into the wind-up (or never).
import { World } from '../../src/sim/world';
import { newChar } from '../../src/sim/items';
import { emptyInput, K, BTN } from '../../src/sim/ent';
import * as A from '../../src/sim/actions';
const rows: string[] = [];
for (const type of ['otter', 'puffin', 'crablet']) for (const coach of [true, false]) {
  let line = `${type.padEnd(8)} ${coach ? 'coached ' : 'no coach'}`;
  for (let tier = 0; tier < 4; tier++) for (const lvl of [[1, 3, 6, 9][tier], [1, 3, 6, 9][tier] + 2]) {
    const w = new World(5 + tier); const p = w.addPlayer(0, newChar(0)); const inp = emptyInput(); w.flags.god = 1; w.story.stage = 'leads'; w.flags.town_intro = 1;
    const m = w.zone.markers.pip; p.x = p.px = m.x + 2; p.y = p.py = m.y + 4; A.pickPet(w, p, type); p.pl!.char.pet!.lvl = lvl; (p.pl!.char as any).spar = tier;
    if (!A.petSpar(w, p)) { line += ' ERR'; continue; }
    let res = '?', t = 0; const banners: string[] = [];
    for (let i = 0; i < 60 * 120; i++) { const s = w.ents.find((o) => o.def === 'stray' && o.alive); inp.pressed = 0; if (coach && s && s.data.wind > 0 && s.data.wind < 0.6 && p.pl!.petCd <= 0) inp.pressed = BTN.PET; else if (coach && s && s.data.hunk > 0 && s.data.hunk < 1.6) inp.pressed = BTN.ATK; w.step([inp]); for (const ev of w.events) if (ev.t === 'banner') banners.push(ev.s!); w.events.length = 0; t = i / 60; if (banners.includes('SCRAP WON')) { res = 'W'; break; } if (banners.includes('SCRAP LOST')) { res = 'L'; break; } }
    line += `  t${tier}@L${lvl}:${res}${t.toFixed(0).padStart(3)}s`;
  }
  rows.push(line);
}
console.log(rows.join('\n'));
