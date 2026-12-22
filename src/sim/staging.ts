import type { Game } from "./game";
import type { Story } from "./story";
import { angOf } from "../core/math";
import { Team } from "./types";

/** Where the camera goes for each line of the ending: from x, z to x, z, and how close. */
export const SHOTS: Record<string, number[]> = {
  p_mere: [120, 77, 131, 66, 0.72], p_hob: [128, 151, 128, 145.5, 0.9], p_road: [196, 130, 199, 127, 0.8], p_pass: [131, 247, 128, 240, 1],
  nest: [128, 51, 128, 49.5, 0.92], sing: [128, 51.3, 128, 50.4, 1.02], thaw: [128, 112, 128, 97, 0.8], hob: [137, 153, 128, 147, 0.85], shore: [130, 101, 128, 97, 1.15], hum: [128, 98.5, 128, 95.2, 0.9],
  death: [128, 71, 128, 67, 1], street: [134, 153, 128.5, 148.5, 0.95], square: [123, 150, 125.5, 148, 1.3], ash: [128, 145, 128, 140, 1.15], fed: [127, 233, 125, 229, 1.1],
};
/** One for each line of the opening. */
export const PROLOGUE = ["p_mere", "p_hob", "p_road", "p_pass"];
/** The endings are played by the people in them, on the ground where they happened. */
export class Stage {
  /** Where the Mere-mother has been asked to be, and which way to look. */
  mother: { x: number; z: number; f: number } | null = null; at = ""; dawn = 10;
  constructor(private st: Story, private g: Game) {}
  private put(k: number, x: number, z: number, tx: number, tz: number) { const p = this.g.players[k]; if (!p) return; p.x = x; p.z = z; p.vx = p.vz = p.kx = p.kz = 0; p.face = angOf(tx - x, tz - z); p.alt = 0; this.g.setAct(p, "idle"); const l = p.pl!; l.safeX = l.fx = x; l.safeZ = l.fz = z; l.cmd.mx = l.cmd.mz = 0; }
  /** Two stand together; one stands in the middle; four make a row of it. */
  private row(x: number, z: number, tx: number, tz: number, gap = 1.5) { const n = this.g.players.length; for (let i = 0; i < n; i++) this.put(i, x + (i - (n - 1) / 2) * gap, z, tx, tz); this.dog(x + ((n - 1) / 2) * gap + 1.3, z + 0.5, tx, tz); }
  private dog(x: number, z: number, tx: number, tz: number) { const d = this.st.dog; if (d) { d.x = x; d.z = z; d.vx = d.vz = 0; d.face = angOf(tx - x, tz - z); this.g.setAct(d, "sit", 9); } }
  private her(x: number, z: number, f: number, bend = 0) { const m = this.g.actors.find((a) => a.kind === "mother"); if (!m) return; m.gone = m.dead = false; m.team = Team.Players; m.x = x; m.z = z; m.face = f; m.boss!.active = false; this.g.setAct(m, "idle", 1e9); this.mother = { x, z, f }; m.boss!.nodes!.forEach((q, i) => { const a = f + Math.PI + bend * i * 0.1; q.x = i ? m.boss!.nodes![i - 1]!.x + Math.sin(a) * 0.95 : x; q.z = i ? m.boss!.nodes![i - 1]!.z + Math.cos(a) * 0.95 : z; }); for (const s of this.g.actors) if (s.kind === "mseg") s.gone = true; }
  private folk(l: [string, number, number][], tx: number, tz: number) { for (const [k, x, z] of l) { const a = this.g.actors.find((q) => q.npc === k && !q.gone); if (!a) continue; a.x = x; a.z = z; a.vx = a.vz = 0; a.face = angOf(tx - x, tz - z); if (a.ai) a.ai.home = { x, z }; } }
  /** The thaw keeps pace with whoever is reading, not with a clock. */
  private thaw(k: number, s: number) { const to = this.st.thawTo * k, g = this.g; this.st.hurry(Math.max(0.01, (to - g.heat.thaw) / s), to); }
  set(at: string) {
    const g = this.g; if (g.client || g.mapId !== "vale" || at === this.at || (at !== "done" && !at.startsWith("p_") && !this.st.card)) return; /* a page that is closing must not put anybody back on the shore */ this.at = at; const great = g.map.hearths.find((h) => h.great)!, solo = g.players.length < 2;
    switch (at) {
      // The opening: the ice and what is under it; a fire with everybody round it; a hearth somebody else lit; and them.
      case "p_mere": g.clock = 17.6; break;
      case "p_hob": g.clock = 20.8; this.folk([["marrow", 124.6, 144.4], ["pip", 126, 146], ["bettany", 131.4, 144.6], ["mags", 123.6, 141.6], ["una", 132.6, 142.2]], 128, 141); break;
      case "p_road": g.clock = 8.6; { const h = g.map.hearths.find((q) => q.id === "orchard"); if (h) { h.lit = true; g.heat.rebase(); g.heat.add(h.x, h.z, 5, 1); g.ev("hearth", h.x, h.z, { s: "", p: h.r }); } } break;
      case "p_pass": g.clock = this.dawn; for (const h of g.map.hearths) if (!h.great) h.lit = false; g.heat.reset(); this.st.people(); this.row(g.map.start.x, g.map.start.z, g.map.start.x, 200); break;
      case "p_done": g.clock = this.dawn; break;
      case "nest": this.her(128, 42.6, 0, 0.5); if (solo) this.put(0, 125.9, 54.6, 128, 52); else this.row(128, 55.6, 128, 51, 3.4); this.dog(131.4, 54.2, 128, 52); this.thaw(0.12, 6); break;
      case "sing": this.her(128, 44.2, 0, 0.5); g.ev("croon", 128, 45); this.thaw(0.34, 4); break;
      case "thaw": g.clock = 9; this.mother = { x: 128, z: 40, f: 0 }; this.thaw(0.94, 5); break;
      case "hob": g.clock = 12; this.thaw(0.97, 3); break;
      case "shore": g.clock = 17.5; this.thaw(1, 2); this.row(128, 99.6, 128, 90); break;
      case "hum": this.thaw(1, 1); g.clock = 19.3; this.row(128, 99.6, 128, 88); this.folk([["marrow", 124.4, 100.6], ["pip", 125.2, 99.4], ["bettany", 132.8, 100.4], ["joss", 134.2, 99.8], ["tam", 122.8, 100], ["vesper", 121.8, 101.2]], 128, 88); this.her(126.6, 90.6, 0.2, 0.7); g.ev("bell", 0, 0); break;
      case "death": this.her(128, 66, 0, 0.7); { const m = g.actors.find((a) => a.kind === "mother"); if (m) m.crack = 1e6; } this.row(124, 71, 128, 66); g.clock = 20.5; break;
      case "street": for (const a of g.actors) if (a.kind === "mother") a.gone = true; this.mother = null; g.clock = 18; this.row(127.6, 149, 126, 144); this.thaw(0.96, 1); break;
      case "square": g.clock = 20.6; this.row(127.6, 149, 126, 144); this.folk([["marrow", 122.6, 147.8]], 128, 149); break;
      case "ash": g.clock = 6.2; great.lit = false; this.row(128, 146.2, 128, 141); this.thaw(1, 2); break;
      case "fed": g.clock = 21; this.row(125, 231.4, 125, 229); break;
      default: great.lit = true; this.mother = null; g.clock = 7; this.st.people(); if (this.st.ending === "home") this.row(128, 56.4, 128, 52); else this.row(127.6, 149, 126, 144);
    }
  }
}
