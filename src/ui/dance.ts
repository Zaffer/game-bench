import type { UI } from "./ui";
import { beatAt, FULL, WINDOW } from "../sim/dance";
import type { Step } from "../sim/dance";
import { SLOT } from "../render/view";
import { clamp, sat } from "../core/math";

const hex = (n: number) => "#" + (n & 0xffffff).toString(16).padStart(6, "0");
// Nine by nine, so that they can be read from the other end of a room.
const ART: Record<string, string> = {
  in: "....#....|...###...|..#####..|.#######.|...###...|...###...|...###...|...###...|.........", out: ".........|...###...|...###...|...###...|...###...|.#######.|..#####..|...###...|....#....",
  left: ".........|...#.....|..##.....|.#######.|########.|.#######.|..##.....|...#.....|.........", right: ".........|.....#...|.....##..|.#######.|.########|.#######.|.....##..|.....#...|.........",
  clap: "#...#...#|.#..#..#.|....#....|..#...#..|.###.###.|.###.###.|.###.###.|..##.##..|...#.#...", "-": ".........|.........|.........|...###...|...###...|...###...|.........|.........|.........",
};
const glyph = (k: string) => { const c = document.createElement("canvas"); c.width = c.height = 9; const x = c.getContext("2d")!; x.fillStyle = "#fff"; (ART[k] ?? ART["-"]!).split("|").forEach((r, j) => [...r].forEach((q, i) => { if (q === "#") x.fillRect(i, j, 1, 1); })); return c.toDataURL(); };
const URLS: Record<string, string> = {}; const img = (k: string) => (URLS[k] ??= glyph(k));

/** The figure as she calls it, and then the same four beats again, for you to put your feet on. */
export class DanceCard {
  el = document.createElement("div"); private key = ""; private rows: { p: number; t: HTMLElement[] }[] = []; private cur: HTMLElement | null = null; private seen = ""; private n = -1; private pad: HTMLElement | null = null;
  constructor(private ui: UI) { this.el.className = "dance"; ui.root.append(this.el); ui.root.classList.add("dancing"); if (ui.app.input.touch.on) this.pads(); }
  /** Thumbs want buttons, not a stick, for this. */
  private pads() { const T = this.ui.app.input.touch, w = (this.pad = document.createElement("div")); w.className = "dpads"; const lefty = !!this.ui.app.set.lefty; w.innerHTML = `<div class="dp ${lefty ? "r" : "l"}">${(["in", "left", "right", "out"] as Step[]).map((k) => `<b data-k="${k}" data-ui="1"><img src="${img(k)}"></b>`).join("")}</div><div class="dp ${lefty ? "l" : "r"} one"><b data-k="clap" data-ui="1"><img src="${img("clap")}"></b></div>`; const V: Record<string, [number, number]> = { in: [0, -1], out: [0, 1], left: [-1, 0], right: [1, 0] }; for (const b of w.querySelectorAll<HTMLElement>("b")) { const k = b.dataset.k!; b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add("on"); if (k === "clap") T.b |= 1; else { [T.lx, T.ly] = V[k]!; } }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { if (!b.classList.contains("on")) return; b.classList.remove("on"); if (k === "clap") T.b &= ~1; else if (T.lx === V[k]![0] && T.ly === V[k]![1]) T.lx = T.ly = 0; }; } this.ui.root.append(w); }
  close() { this.el.remove(); this.pad?.remove(); const T = this.ui.app.input.touch; T.lx = T.ly = 0; T.b = 0; this.ui.root.classList.remove("dancing"); }
  frame() {
    const app = this.ui.app, g = app.game!, d = g.story.ball.on; if (!d) return; const q = beatAt(d), F = d.figs[Math.max(0, q.f)]!, L = app.seats.filter((s) => d.R[s.p.id]), n = F.s[0].length, wait = q.f < 0 || q.k < -1 || d.t > d.end - 0.4; if (!this.pad && app.input.last.kind === "touch") this.pads();
    const key = wait ? "w" + (d.t > d.end - 0.4 ? "e" : q.f < 0 ? "0" : "") : q.f + ":" + L.length; if (key !== this.key) {
      this.key = key; this.rows = []; this.cur = null; this.seen = ""; this.n = -1; if (wait) { const kb = app.input.last; this.el.innerHTML = d.t > d.end - 0.4 ? `<div class="cnt"></div>` : `<div class="cnt"></div>${q.f <= 0 && d.n === 0 ? `<p>${kb.kind === "touch" ? "She calls four steps. Do them back on the next four beats." : `She calls four steps. Do them back on the next four beats: ${kb.kind === "pad" ? "stick or arrows" : ["up", "left", "down", "right"].map((k) => this.ui.key(kb, k)).join("")} to step, ${this.ui.key(kb, "strike")} to clap.`}</p>` : ""}`; }
      else { const two = F.pair && L.length > 1, R = two ? L : L.slice(0, 1); this.el.innerHTML = `<div class="grid"><div class="hd"><h3>${F.n}</h3><div class="cnt"></div></div>${R.map((s) => { const role = d.R[s.p.id]!.role; return `<div class="row" style="--c:${hex(SLOT[s.p.pl!.slot]!)}">${two ? `<i class="who">${s.p.pl!.name}</i>` : ""}<div class="tl">${F.s[role].map((k) => `<b class="${k === "-" ? "no" : ""}"><img src="${img(k)}"><u></u></b>`).join("")}</div></div>`; }).join("")}<div class="cur"></div></div>`; this.rows = R.map((s, i) => ({ p: s.p.id, t: [...this.el.querySelectorAll(".row")[i]!.querySelectorAll<HTMLElement>(".tl b")] })); this.cur = this.el.querySelector(".cur"); if (L.length > 1 && !two) this.el.classList.add("many"); else this.el.classList.remove("many"); }
    }
    if (d.count !== this.n) { this.n = d.count; const c = this.el.querySelector<HTMLElement>(".cnt")!; c.innerHTML = `<b>${d.count}</b> of ${FULL}`; c.classList.remove("up"); void c.offsetWidth; c.classList.add("up"); } if (!this.rows.length) return;
    // She says them one at a time, and then the light runs along underneath.
    const now = (d.t - F.t) / F.b, base = d.beats.findIndex((b) => b.f === q.f); this.el.classList.toggle("go", now > 3.5); for (const r of this.rows) r.t.forEach((e, i) => { e.classList.toggle("on", F.last || now >= i - 0.06); e.classList.toggle("hot", now >= 3.4 && Math.abs(now - 4 - i) < 0.32); });
    if (this.cur) { const A = this.rows[0]!.t, r = this.el.querySelector(".grid")!.getBoundingClientRect(), a = A[0]!.getBoundingClientRect(), b = A[n - 1]!.getBoundingClientRect(), x0 = a.left + a.width / 2 - r.left, x1 = b.left + b.width / 2 - r.left, u = (now - 4) / (n - 1), x = x0 + (x1 - x0) * u; this.cur.style.transform = `translateX(${clamp(x, x0 - a.width * 0.9, x1 + a.width * 0.7).toFixed(1)}px)`; this.cur.style.opacity = String(sat((now - 2.9) * 3) * sat((n + 3.7 - now) * 4)); }
    const res = L.map((s) => d.R[s.p.id]!.res.slice(base, base + n).join("")).join("|"); if (res !== this.seen) { this.seen = res; for (const r of this.rows) r.t.forEach((e, i) => { const who = F.pair || L.length < 2 ? [r.p] : L.map((s) => s.p.id), u = e.querySelector("u")!; u.innerHTML = who.map((id) => { const v = d.R[id]!.res[base + i]!, sl = g.get(id)?.pl?.slot ?? 0; return `<s class="r${v}" style="--c:${hex(SLOT[sl]!)}"></s>`; }).join(""); const v = Math.max(...who.map((id) => d.R[id]!.res[base + i]!)), lo = Math.min(...who.map((id) => d.R[id]!.res[base + i]!)); e.classList.toggle("yes", v > 1); e.classList.toggle("bad", v === 1 && lo === 1); e.classList.toggle("best", lo === 4); }); }
  }
}
void WINDOW;
