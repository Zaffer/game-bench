// The last round, start to end, without a screen. bun tools/round.ts
import { Game } from "../src/sim/game"; import { buildVale } from "../src/sim/map"; import { TINS, PLATES, DRIFT, tins } from "../src/sim/round"; import { B } from "../src/sim/types";
let bad = 0; const ok = (n: string, c: boolean, s = "") => { console.log(c ? "ok  " : "BAD ", n, s); if (!c) bad++; };
for (const order of [[0, 1, 2, 3, 4, 9], [9, 4, 2, 0, 3, 1]]) for (const peace of [0, 1]) {
  const g = new Game(buildVale(), 7), p = g.addPlayer("maren", 0), st = g.story, F = g.flags; st.begin(); Object.assign(F, { begun: 1, joss: 1, joss_peace: peace, met_marrow: 1, leads: 1 }); g.map.hearths.find((h) => h.id === "pass")!.lit = true; g.heat.rebase(); g.noSpawn = true; g.squads.length = 0; for (const a of g.actors) if (a.team === 1 || a.team === 3) a.gone = true; const said: string[] = [];
  const run = (s: number) => { for (let i = 0; i < s * 60; i++) { p.hp = p.max; p.pl!.combatT = 9; if (st.dlg) { const l = st.line(); if (l && said.at(-1) !== l.text) said.push(l.text); if (i % 20 === 0) st.dlg.choices.length ? st.ui(p, "choose", String(st.dlg.choices[0]!.k)) : st.ui(p, "advance"); } g.step(1 / 60); g.events.length = 0; } };
  const go = (x: number, z: number) => { p.x = x; p.z = z; p.vx = p.vz = 0; p.y = g.map.height(x, z); run(0.3); }, use = () => { const u = st.usable(p); if (u) st.use(p, u); return u?.id; };
  for (const i of order) {
    if (i === 9) { go(DRIFT.x, DRIFT.z + 1.8); use(); run(3); for (let k = 0; k < 14 && !F.corrie; k++) { use(); run(0.3); } run(16); ok("corrie is out", F.corrie === 2, `tins ${tins(g)}`); continue; }
    const q = TINS[i]!; if (i === 0) { go(q.x, q.z + 1.4); const u0 = st.usable(p)?.id; for (let k = 0; k < 8 && !(F.rtice! >= 100); k++) { g.heat.add(q.x, q.z, 1.5, 0.8); run(1); } ok("ice was in the way, and melted", u0 !== "rd:0" && F.rtice! >= 100, u0); }
    if (i === 1) { go(q.x, q.z + 1.2); go(...PLATES[0]!); run(2); const one = F.rtlock; g.heat.add(...PLATES[1]!, 1.4, 1.5); run(0.8); go(q.x, q.z + 1.2); ok("one plate is not enough, two are", !one && !!F.rtlock); }
    if (i === 2) { p.pl!.coals = 5; go(q.x + 1, q.z + 1); run(3); const broke = g.heat.hole(q.x + 1, q.z + 1) || p.act !== "idle" || g.map.isWater(p.x, p.z) === false || F.dunks! > 0; p.pl!.coals = 1; run(3); g.heat.reset(); go(q.x + 0.8, q.z + 0.8); run(2.5); ok("breaks under a full pot, holds under one coal", broke && !g.heat.hole(p.x, p.z), `act ${p.act}`); }
    if (i === 3) { go(q.x + 5, q.z); const l = st.leanTo(p), a = Math.atan2(q.x - p.x, q.z - p.z); ok("coals lean at it", Math.abs(l.a - a) < 0.05); go(q.x, q.z + 1); }
    if (i === 4) { go(q.x + 1.3, q.z + 1.1); }
    const u = use(); if (i === 4) for (let k = 0; k < 60 * 40 && p.pl!.fish; k++) { p.pl!.cmd.b = p.pl!.fish.ten < 0.6 ? B.strike : 0; p.pl!.combatT = 9; g.step(1 / 60); g.events.length = 0; } run(9); ok(`tin ${i}`, !!F["rt" + i], `${u}, now ${tins(g)}`);
  }
  go(127, 200); run(2); go(127, 232.4); if (!F.rd_done) { use(); run(12); } ok("done", !!F.rd_done && p.pl!.tempers.includes("k_joss") && p.pl!.maxCoals === 6, `coals ${p.pl!.maxCoals}, corrie at ${g.actors.filter((a) => a.npc === "corrie").map((a) => a.x.toFixed(0) + "," + a.z.toFixed(0))}, lead ${JSON.stringify(st.leads().find((l) => l.id === "round")?.text)}`);
  if (order[0] === 0 && peace) console.log(said.map((s) => "   " + s).join("\n"));
}
console.log(bad ? bad + " bad" : "all good");
