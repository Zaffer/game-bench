import type { UI } from "./ui";
import { HERO_LOOK as LOOKS } from "../render/looks";
import { SLOT } from "../render/view";
import { clamp } from "../core/math";
import type { Wrestle } from "../sim/story";

const hex = (n: number) => "#" + (n & 0xffffff).toString(16).padStart(6, "0"), dark = (n: number, k: number) => hex((((n >> 16) & 255) * k) << 16 | (((n >> 8) & 255) * k) << 8 | ((n & 255) * k));
/** Two forearms on a table. Everything is drawn a pixel at a time, at the size it is seen. */
export class ArmTable {
  el = document.createElement("div"); private c: HTMLCanvasElement; private v = 0; private key = ""; private jolt = 0; private busts: HTMLCanvasElement[]; private heroes: string[]; private msg: HTMLElement; private lane: HTMLCanvasElement; private cols: string[];
  constructor(private ui: UI) {
    const g = ui.app.game!, w = g.story.wrestle!, P = [g.get(w.a)!, g.get(w.b)!]; this.heroes = P.map((p) => p.pl!.hero); this.el.className = "arms slab"; const want = (k: number) => g.story.node()?.c?.[k]?.t ?? "";
    this.el.innerHTML = `<h2>You cannot agree</h2><div class="at">${P.map((p, i) => `<div class="aw" style="--c:${hex(SLOT[p.pl!.slot]!)}"><div class="bust"><canvas width="72" height="72"></canvas></div><b>${p.pl!.name}</b><p>${want(i ? w.kb : w.ka)}</p></div>`).join("<canvas class='ac' width='150' height='84'></canvas>")}</div><canvas class="ar" width="260" height="26"></canvas><div class="an"></div>`;
    this.busts = [...this.el.querySelectorAll<HTMLCanvasElement>(".bust canvas")]; this.busts.forEach((b, i) => ui.app.busts.draw(this.heroes[i]!, b)); this.c = this.el.querySelector(".ac")!; this.msg = this.el.querySelector(".an")!; this.lane = this.el.querySelector(".ar")!; this.cols = P.map((p) => hex(SLOT[p.pl!.slot]!)); ui.root.append(this.el);
  }
  shove(k: number) { this.jolt = Math.max(this.jolt, k > 1 ? 1 : 0.35); }
  frame(dt: number) {
    const g = this.ui.app.game!, w = g.story.wrestle; if (!w) return; this.jolt *= Math.exp(-9 * dt); this.v += (w.v - this.v) * Math.min(1, dt * 16); const x = this.c.getContext("2d")!, W = 150, H = 84, L = [g.get(w.a), g.get(w.b)].map((p) => LOOKS[p?.pl?.hero ?? "maren"]!); x.clearRect(0, 0, W, H);
    x.fillStyle = "#3b2620"; x.fillRect(0, 68, W, 16); x.fillStyle = "#5a3d28"; x.fillRect(0, 66, W, 9); x.fillStyle = "#7a5638"; x.fillRect(0, 66, W, 2); x.fillStyle = "#4a3122"; for (let i = 0; i < 6; i++) x.fillRect((i * 29 + 8) % W, 70 + (i % 2) * 3, 17, 1);
    // The hands go over towards whoever is losing.
    const vv = Math.sign(this.v) * Math.pow(Math.abs(this.v), 0.75), s = clamp(-vv, -1.15, 1.15), a = s * 1.12, tr = w.t > 1.5 && !w.over ? Math.sin(w.t * 60 + performance.now() * 0.05) * (0.6 + this.jolt * 1.6) : 0, hx = 75 + Math.sin(a) * 36 + tr, hy = 66 - Math.cos(a) * 40 + Math.abs(tr) * 0.4;
    const limb = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, c: string) => { x.fillStyle = c; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) { const k = i / n, r = r0 + (r1 - r0) * k, px = x0 + (x1 - x0) * k, py = y0 + (y1 - y0) * k; for (let yy = -Math.round(r); yy <= Math.round(r); yy++) { const q = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy))); x.fillRect(Math.round(px) - q, Math.round(py) + yy, q * 2 + 1, 1); } } };
    for (const i of [1, 0]) { const K = L[i]!, ex = i ? 118 : 32, ey = 61, big = K.w && K.w > 1.1 ? 1.2 : 1, mx = ex + (hx - ex) * 0.62, my = ey + (hy - ey) * 0.62; limb(i ? 158 : -8, 56, ex, ey, 11 * big, 9 * big, "#14101c"); limb(ex, ey, hx, hy, 9.5 * big, 7.5, "#14101c"); limb(i ? 158 : -8, 56, ex, ey, 9.5 * big, 7.5 * big, dark(K.coat, i ? 0.8 : 1)); limb(ex, ey, mx, my, 7.8 * big, 6.4 * big, dark(K.coat, i ? 0.85 : 1.1)); limb(mx, my, mx + (hx - mx) * 0.12, my + (hy - my) * 0.12, 6.9 * big, 6.9 * big, hex(K.trim ?? 0xd9b36a)); limb(mx + (hx - mx) * 0.2, my + (hy - my) * 0.2, hx, hy, 5.2 * big, 5.8, hex(K.skin)); }
    limb(hx - 3, hy - 1, hx + 4, hy, 7.6, 7.6, "#14101c"); limb(hx - 2, hy, hx + 1, hy, 6, 6, hex(L[0]!.skin)); x.fillStyle = dark(L[1]!.skin, 0.92); for (let i = 0; i < 4; i++) x.fillRect(Math.round(hx) - 5, Math.round(hy) - 5 + i * 3, 8, 2); x.fillStyle = dark(L[0]!.skin, 0.72); x.fillRect(Math.round(hx) + 3, Math.round(hy) - 5, 1, 11);
    if (this.jolt > 0.5) { x.fillStyle = "#ffdf9e"; for (let i = 0; i < 7; i++) { const q = i * 0.9 + w.t, r = 12 + (1 - this.jolt) * 26; x.fillRect(Math.round(hx + Math.cos(q) * r), Math.round(hy - 4 + Math.sin(q) * r * 0.7), 2, 2); } }
    this.busts.forEach((b, i) => this.ui.app.busts.live(this.heroes[i]!, b, !w.over && w.t > 1.5, dt)); this.beats(w); this.el.classList.toggle("now", false); this.el.style.transform = `translate(-50%,-50%) translate(${(Math.sin(performance.now() * 0.09) * this.jolt * 3).toFixed(1)}px,0)`;
    const d = this.ui.app.input.last, k = w.over ? "w" + w.w : w.t < 1.5 ? "r" : "m"; if (k !== this.key) { this.key = k; this.msg.innerHTML = w.over ? `${g.get(w.w)?.pl?.name ?? "Somebody"} wins.` : k === "r" ? "Elbows on the table." : `${d.kind === "touch" ? "Tap" : this.ui.key(d, "strike")} when the marks meet. Leave the red ones alone.`; }
  }
  /** The beat, coming in from both sides to the middle of the table. */
  private beats(w: Wrestle) {
    const x = this.lane.getContext("2d")!, W = 260, H = 26, C = W / 2; x.clearRect(0, 0, W, H); x.fillStyle = "#17121f"; x.fillRect(0, 6, W, 14); x.fillStyle = "#2f2638"; x.fillRect(0, 12, W, 2); const last = w.beats.find((b) => Math.abs(b.t - w.t) < 0.09); x.fillStyle = last ? (last.hold ? "#ff4a3a" : "#ffdf9e") : "#6b5c5c"; x.fillRect(C - 9, 4, 2, 18); x.fillRect(C + 7, 4, 2, 18); x.fillRect(C - 9, 4, 18, 2); x.fillRect(C - 9, 20, 18, 2);
    if (!w.over) for (const b of w.beats) { const q = b.t - w.t; if (q > 2.1 || q < -0.12) continue; const o = Math.round(Math.max(0, q) * 58); for (const i of [0, 1]) { const px = i ? C + o : C - o; x.fillStyle = "#0b0911"; x.fillRect(px - 5, 7, 10, 12); x.fillStyle = b.hold ? "#ff4a3a" : this.cols[i]!; if (b.hold) { for (let k = 0; k < 8; k++) { x.fillRect(px - 4 + k, 9 + k, 2, 1); x.fillRect(px + 3 - k, 9 + k, 2, 1); } } else x.fillRect(px - 3, 8, 6, 10); } }
    x.textBaseline = "top"; const T = ["", "Too early", "Slipped", "Nearly", "Good", "On it"], K = ["", "#9a8d86", "#ff6a5a", "#9a8d86", "#e8d3ae", "#ffdf9e"]; const e = this.el.querySelectorAll<HTMLElement>(".aw p"); for (const i of [0, 1]) { const f = w.t - w.at[i]! < 0.6 && !w.over, r = w.say[i]!; const p = e[i]!; if (!p.dataset.w) p.dataset.w = p.textContent!; const t = f ? T[r]! : p.dataset.w!; if (p.textContent !== t) p.textContent = t; p.style.color = f ? K[r]! : ""; }
  }
}
