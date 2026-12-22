// Old Hunger against the bots. usage: bun tools/wolf.ts [players] [skill] [runs] [fire: 1 throws coals]
import { Game } from "../src/sim/game"; import { buildVale, DEN } from "../src/sim/map"; import { Bot } from "../src/sim/bot";
const [np = "1", skill = "0.7", runs = "8"] = process.argv.slice(2); const map = buildVale(); let win = 0; const T: number[] = [], act: Record<string, number> = {}; let hits = 0;
for (let s = 0; s < +runs; s++) {
  const g = new Game(map, s + 1); ["maren", "odd", "ines", "cob"].slice(0, +np).forEach((h, i) => g.addPlayer(h, i)); g.story.begin(); g.story.dlg = null; g.players.forEach((p, i) => { p.x = DEN.x + i * 1.4; p.z = DEN.z + 4; }); const bots = g.players.map((p) => new Bot(g, p, +skill)); const w0 = g.flags.wipes ?? 0, dt = 1 / 60; let done = 0;
  while (g.time < 400 && !done) { for (const b of bots) b.step(dt, { x: DEN.x, z: DEN.z }, { use: false } as never); g.step(dt); const h = g.actors.find((a) => a.kind === "hunger"); if (h) act[h.crack > 0 ? "CRACK" : h.act] = (act[h.crack > 0 ? "CRACK" : h.act] ?? 0) + dt; for (const e of g.events) if (e.k === "ouch") hits++; g.events.length = 0; if (h?.boss!.data.low) done = 1; if ((g.flags.wipes ?? 0) > w0) done = 2; }
  if (done === 1) { win++; T.push(+g.time.toFixed(0)); }
}
console.log(`p${np} s${skill}: ${win}/${runs} beaten, times ${T.join(" ")}, blows taken ${(hits / +runs).toFixed(1)}  ${Object.entries(act).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => k + "=" + (v / +runs).toFixed(0)).join(" ")}`);
