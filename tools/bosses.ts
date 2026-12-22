// Each boss of the vale, alone, a few times over. usage: bun tools/bosses.ts [players] [skill]
import { Game } from "../src/sim/game"; import { buildVale } from "../src/sim/map"; import { Bot } from "../src/sim/bot"; import { dist } from "../src/core/math";
const [np = "1", sk = "0.6"] = process.argv.slice(2), dt = 1 / 60;
for (const kind of ["tam", "dagny", "abbot", "bell"]) for (const seed of [1, 2, 3]) {
  const g = new Game(buildVale(), seed); ["maren", "odd", "ines", "cob"].slice(0, +np).forEach((h, i) => g.addPlayer(h, i)); g.story.begin(); const F = g.flags; Object.assign(F, { begun: 1, joss: 1, met_marrow: 1, met_bettany: 1, leads: 1 }); for (const h of g.map.hearths) if (["pass", "great", "orchard", "seam", "marsh"].includes(h.id)) h.lit = true; g.heat.reset(); for (const p of g.players) p.pl!.tempers.length = 0;
  const S = g.story, at: Record<string, [number, number, string]> = { tam: [206, 116, "orchard"], dagny: [45, 113, "seam"], abbot: [62, 220, "marsh"], bell: [60, 218, "marsh"] }, [X, Z, H] = at[kind]!, k = kind === "bell" ? "abbot" : kind, bots = g.players.map((p) => new Bot(g, p, +sk)); const go = () => g.players.forEach((p, i) => { p.x = X + i; p.z = Z; }); go(); let t = 0, wipes = 0, tries = 1, first = 0; const hist: string[] = [];
  while (t < 900) {
    t += dt; if (S.dlg) { S.dlg.t > 0.5 && (S.dlg.choices.length ? S.ui(g.players[0]!, "choose", String(S.dlg.choices[0]!.k)) : S.ui(g.players[0]!, "advance")); }
    if (k === "dagny" && !S.boss && !F.dagny_done && !S.dlg) S.startDagny(true); if (F[k + "_done"]) break; if ((F.wipes ?? 0) > wipes) { hist.push(`${(t - first).toFixed(0)}s`); wipes = F.wipes!; tries++; first = t; for (const p of g.players) { p.hp = p.max; p.pl!.coals = p.pl!.maxCoals; } go(); }
    if (S.boss && !first) first = t; bots.forEach((b, i) => { b.step(dt, null); if (kind === "bell" && i === 0 && S.boss) { const p = b.p; p.pl!.cmd.b = 0; const d = dist(p.x, p.z, 59.6, 218); if (d > 1.6) { p.pl!.cmd.mx = (59.6 - p.x) / d; p.pl!.cmd.mz = (218 - p.z) / d; } else if (p.pl!.use?.kind === "bell") p.pl!.cmd.b = Math.floor(t * 4) % 2 ? 32 : 0; } }); if (kind === "bell" && S.boss && g.players[0]!.pl!.use?.kind === "bell" && Math.floor(t * 3) !== Math.floor((t - dt) * 3)) S.use(g.players[0]!, g.players[0]!.pl!.use!); g.step(dt); g.events.length = 0; void H;
  }
  console.log(`${kind} #${seed} p${np} s${sk}: ${F[k + "_done"] ? "done" : "NOT DONE"} ${(t - first).toFixed(0)} s on try ${tries}${hist.length ? ` (lost at ${hist.join(", ")})` : ""} ${F.tam_home ? "thawed" : F.abbot_peace ? "peace" : ""}`);
}
