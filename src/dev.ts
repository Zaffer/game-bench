import type { App } from "./main";
import { KINDS } from "./sim/data";
import { makeBoss } from "./sim/boss";
import { Bot } from "./sim/bot";
import { Auto } from "./sim/autoplay";
import { spawnSquad } from "./sim/ai";
import { promote } from "./sim/named";
/** Handles for the screenshot and test tools. Not in the shipped build. */
export function installDev(a: App) {
  const w = window as any; w.__cb = a; const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  w.D = {
    async start(h: string[] = ["maren"], devs = ["kb", "pad8", "pad9", "pad10"]) { a.set.seen = Object.fromEntries(["move", "strike", "light", "dash", "crack", "stoke", "coal", "guard", "working", "revive", "map", "sneak", "ice"].map((k) => [k, 1])); a.newGame(h, devs, false); await wait(900); a.game!.story.dlg = null; },
    go(x: number, z: number) { const g = a.game!; g.players.forEach((p, i) => { p.x = x + i * 1.3; p.z = z; p.y = g.map.height(x, z); }); a.view.cam.snap = true; },
    p() { return a.game!.players[0]!; },
    zoo(kinds: string[], act = "", dx = 1.7) { const g = a.game!, p = g.players[0]!; kinds.forEach((k, i) => { const x = p.x - ((kinds.length - 1) / 2) * dx + i * dx, z = p.z - 2.5; const b = k === "abbot" || k === "tam" || k === "mother" || k === "dagny" ? makeBoss(g, k, x, z, { x, z, r: 14 }) : g.spawn(k, x, z); b.face = 0; b.sleep = false; b.ai = undefined; (b as any).zoo = 1; if (act) g.setAct(b, act, 1); }); g.paused = true; for (const q of g.actors) if ((q as any).zoo) q.y = g.map.height(q.x, q.z); return Object.keys(KINDS).join(); },
    /** Hand the seats to bots. */
    bot(goal: { x: number; z: number } | null | (() => any) = null, skill = 0.8) { const g = a.game!; w.G = goal; const bots = a.seats.map((q) => new Bot(g, q.p, skill)); (a as any).feed = () => { for (const b of bots) b.step(1 / 60, typeof w.G === "function" ? w.G() : w.G, { use: false } as any); }; },
    /** Play the whole thing by itself, at a multiple of real time. */
    auto(speed = 1, ending: "home" | "kill" = "home", skill = 0.8) { const au = new Auto(a.game!, ending, skill); a.speed = speed; a.set.hints = false; (a as any).feed = () => au.step(speed / 60); },
    foes(kinds: string[], r = 6) { const g = a.game!, p = g.players[0]!; kinds.forEach((k, i) => { const t = (i / kinds.length) * 6.28; g.story.addFoe(k, p.x + Math.sin(t) * r, p.z + Math.cos(t) * r); }); },
    /** One of the ones who remember, and their company, in front of you. */
    tale(id: string, zoo = false) { const g = a.game!, p = g.players[0]!; g.noSpawn = true; for (const q of g.actors) if (q.ai && !q.npc && !q.pl && !q.boss) q.gone = true; g.flags.met_nessa = 1; const q = spawnSquad(g, { squad: "t", kind: "hollow*3+picker+warden", x: p.x, z: p.z - 5, r: 3, lvl: 0 } as any); for (const m of q.members) { g.setAct(m, "idle"); m.sleep = false; } promote(g, q, id); if (zoo) { q.members.forEach((m) => { if (m.look < 5000) m.gone = true; else { m.x = p.x + (m.name === "Wil Aske" ? 1.5 : 0); m.z = p.z - 2; m.face = 0; m.ai = undefined; g.ev("named", m.x, m.z, { id: m.id, s: id }); } }); } else q.state = "fight", q.members.forEach((m) => { m.ai!.target = p.id; }); },
    boss(k: string) { const g = a.game!; const b = g.actors.find((q) => q.kind === k && !q.gone)!; g.story.wake(b); },
    warm(v = 0.5) { const g = a.game!; for (const h of g.map.hearths) h.lit = true; g.heat.rebase(); void v; },
    keys(k: string, ms = 60) { window.dispatchEvent(new KeyboardEvent("keydown", { code: k })); setTimeout(() => window.dispatchEvent(new KeyboardEvent("keyup", { code: k })), ms); },
  };
}
