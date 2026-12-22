// Where does the Mere-mother fight's time go? usage: bun tools/mother.ts [players] [skill] [seed]
import { Game } from "../src/sim/game"; import { buildVale } from "../src/sim/map"; import { Auto } from "../src/sim/autoplay"; import { dist } from "../src/core/math";
const [np = "1", skill = "0.7", seed = "3"] = process.argv.slice(2); const g = new Game(buildVale(), +seed); ["maren", "odd", "ines", "cob"].slice(0, +np).forEach((h, i) => g.addPlayer(h, i)); g.story.begin(); const dt = 1 / 60, F = g.flags, auto = new Auto(g, "kill" as never, +skill);
const act: Record<string, number> = {}, pact: Record<string, number> = {}, dmg: Record<string, number> = {}, ph: string[] = []; let t0 = 0, last = 0, lp = 0, near = 0, n = 0, pl = 0, br = 0;
while (!F.ended && g.time < 3600) {
  auto.step(dt); g.step(dt); const m = g.actors.find((a) => a.kind === "mother"); if (!m?.boss?.active || m.dead) { last = 0; if (m && !m.dead && t0) { console.log("reset at", ((g.time - t0) / 60).toFixed(1)); t0 = 0; } g.events.length = 0; continue; } if (!t0) { t0 = g.time; last = m.hp; lp = 0; }
  n++; const k = m.crack > 0 ? "CRACK" : m.act === "wind" || m.act === "hit" || m.act === "rec" ? "attack" : m.act; act[k] = (act[k] ?? 0) + dt; const p = g.players[0]!; pact[p.act] = (pact[p.act] ?? 0) + dt; if (dist(p.x, p.z, m.x, m.z) < 5) near += dt; if (m.hp < last) dmg[k] = (dmg[k] ?? 0) + last - m.hp; else if (m.hp > last) dmg.heal = (dmg.heal ?? 0) + m.hp - last; last = m.hp; if (m.boss.phase !== lp) { lp = m.boss.phase; ph.push(lp + "@" + ((g.time - t0) / 60).toFixed(1)); }
  for (const e of g.events) { if (e.k === "plunge" && g.players.some((q) => dist(q.x, q.z, e.x, e.z) < 3 && q.inv > 0.7)) pl++; if (e.k === "breach") br++; } g.events.length = 0;
}
const r = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => k + "=" + v.toFixed(0)).join(" ");
console.log(`p${np} s${skill} #${seed} ended ${F.ended} fight ${((g.time - t0) / 60).toFixed(1)} min, near ${near.toFixed(0)}s, breaches ${br}, plunges ${pl}, phases ${ph.join(" ")}\n  her: ${r(act)}\n  dmg while: ${r(dmg)}\n  p1: ${r(pact)}`);
