// Weapon DPS table: mash light attacks (and separately: charged heavies) into a training dummy for 20 s.
import { World } from '../../src/sim/world';
import { newChar, makeWeapon } from '../../src/sim/items';
import { emptyInput, BTN } from '../../src/sim/ent';
for (const wc of ['gaff', 'cutlass', 'maul', 'hatchet', 'gun'] as const) {
  const res: string[] = [];
  for (const mode of ['light', 'heavy', 'light∞', 'heavy∞']) {
    const w = new World(3); const p = w.addPlayer(0, newChar(0)); const c = p.pl!.char; c.gear.weapon = makeWeapon(wc, 3, 0); w.recalc(p); p.model = 'pl_' + wc; w.flags.god = 1;
    for (const e of w.ents) if (e.k === 2) e.remove = true;
    const d = w.spawnEnemy('hullback', p.x + 1.4, p.y, { lvl: 1 }); d.maxHp = d.hp = 1e6; d.ai!.st = 6 as any; d.stagT = 0; (d as any).team = 3; const inp = emptyInput(); inp.ax = 1; inp.ay = 0; inp.aiming = true;
    let t = 0, charge = 0; const hp0 = d.hp; let stamMin = 999;
    for (let i = 0; i < 60 * 20; i++) { d.x = p.x + 1.4; d.y = p.y; d.poise = d.maxPoise; d.stagT = 0; d.ai!.atkCd = 99; d.ai!.stT = 0; inp.pressed = 0; inp.held = 0;
      if (mode.endsWith('∞')) p.pl!.stam = 100;
      if (mode.startsWith('light')) { if (i % 4 === 0) inp.pressed = BTN.ATK; inp.held = BTN.ATK; }
      else { charge++; inp.held = BTN.HEAVY; if (charge === 1) inp.pressed = BTN.HEAVY; if (p.pl!.charge >= 1 || charge > 80) { inp.held = 0; charge = 0; } }
      w.step([inp]); w.events.length = 0; stamMin = Math.min(stamMin, p.pl!.stam); t += 1 / 60; }
    res.push(`${mode} ${((hp0 - d.hp) / t).toFixed(0)}`);
  }
  console.log(wc.padEnd(8), res.join('   '));
}
