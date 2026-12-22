import { B, Btn } from "../sim/types";
import type { Actor } from "../sim/types";
import { WORKINGS } from "../sim/data";
import { clamp, dist, hyp, sat } from "../core/math";
import { ic } from "./icons";
import type { UI } from "./ui";

const mk = (cls: string, html = "") => { const e = document.createElement("div"); e.className = cls; e.innerHTML = html; return e; };
/** Icons the buttons wear, so words elsewhere can show the very thing to press. */
export const TICON: Record<string, string> = { strike: "t_slicebar", dash: "dash", heavy: "force", guard: "lid", coal: "coal", stoke: "warmth", use: "up", w1: "bellows", w2: "firedog", dog: "dog", lean: "lean" };
export const TLABEL: [string, string][] = [["strike", "Strike. Keep it held to keep swinging. Slide your thumb to aim"], ["heavy", "Heavy blow. Shatters what is cracked"], ["dash", "Dash"], ["guard", "Raise the lid"], ["coal", "Throw a coal. Slide your thumb to aim"], ["stoke", "Hold to breathe in a coal, or to hug a friend"], ["use", "Do whatever is on offer. Only there when something is"], ["w1", "First working"], ["w2", "Second working"], ["lean", "Watch which way the coals lean"], ["dog", "Suet, stay. Or Suet, come"]];
const LAY: { k: Btn; b: number; r: number; y: number; s: number; aim?: boolean; q?: number }[] = [
  { k: "strike", b: B.strike, r: 0.35, y: 0.35, s: 1.35, aim: true, q: 2 }, { k: "dash", b: B.dash, r: 1.85, y: 0.25, s: 1, q: 2 }, { k: "heavy", b: B.heavy, r: 0.3, y: 1.85, s: 1, aim: true }, { k: "guard", b: B.guard, r: 1.5, y: 1.4, s: 1 }, { k: "coal", b: B.coal, r: 3, y: 0.3, s: 0.92, aim: true },
  { k: "stoke", b: B.stoke, r: 2.62, y: 1.4, s: 1 }, { k: "use", b: B.use, r: 3.72, y: 1.22, s: 1.05 }, { k: "w1", b: B.w1, r: 1.42, y: 2.55, s: 0.92, aim: true }, { k: "w2", b: B.w2, r: 0.35, y: 3, s: 0.92, aim: true }, { k: "lean", b: B.lean, r: 0, y: 0, s: 0, q: 1.3 }, { k: "dog", b: B.dog, r: 0, y: 0, s: 0, q: 1.3 },
];

const NAMES: Record<string, string> = { strike: "Strike", dash: "Dash", heavy: "Heavy", guard: "Lid", coal: "Coal", stoke: "Warm up", w1: "Working", w2: "Working", dog: "Suet", lean: "Coals" };
/** A stick wherever the thumb lands, and buttons that say what they will do next. */
export class TouchPad {
  el = mk(""); btn = new Map<string, HTMLElement>(); private id = -1; private st = mk("stick", "<i></i>"); private key = ""; private off = false; want: string[] = []; private known = new Set<string>(); private born = performance.now(); private grown = performance.now(); private names = new Map<string, HTMLElement>(); private used = new Map<string, number>(); private nth = 0;
  constructor(private ui: UI) {
    const T = ui.app.input.touch, w = this.el, left = !!ui.app.set.lefty, side = left ? "left" : "right", inset = left ? "--sl" : "--sr"; w.style.cssText = "position:absolute;inset:0"; const zone = mk(""), st = this.st, nub = st.firstElementChild as HTMLElement; zone.dataset.ui = "1"; zone.style.cssText = `position:absolute;${left ? "right" : "left"}:0;top:18%;bottom:0;width:46%;pointer-events:auto;touch-action:none`; st.style.display = "none"; w.append(zone, st);
    const R = () => clamp(Math.min(innerWidth, innerHeight) * 0.13, 40, 70); let ox = 0, oy = 0;
    const mv = (x: number, y: number) => { const r = R(), dx = x - ox, dy = y - oy, l = hyp(dx, dy) || 1, k = Math.min(1, l / r); if (l > r * 1.35) { ox += (dx / l) * (l - r * 1.35); oy += (dy / l) * (l - r * 1.35); st.style.left = ox - r + "px"; st.style.top = oy - r + "px"; } const q = k < 0.18 ? 0 : k; T.lx = (dx / l) * q; T.ly = (dy / l) * q; nub.style.transform = `translate(${(dx / l) * k * r * 0.7}px,${(dy / l) * k * r * 0.7}px)`; };
    zone.onpointerdown = (e) => { if (this.id >= 0) return; this.id = e.pointerId; zone.setPointerCapture(e.pointerId); ox = e.clientX; oy = e.clientY; const r = R(); st.style.cssText = `position:absolute;width:${r * 2}px;height:${r * 2}px;left:${ox - r}px;top:${oy - r}px;`; mv(ox, oy); }; zone.onpointermove = (e) => { if (e.pointerId === this.id) mv(e.clientX, e.clientY); };
    zone.onpointerup = zone.onpointercancel = zone.onlostpointercapture = (e) => { if (e.pointerId === this.id) this.drop(); };
    for (const L of LAY) {
      const q = mk("tc t-" + L.k + (L.s ? "" : " mini")); q.dataset.ui = "1"; if (L.s) q.style.cssText = `${side}:calc(${L.r}*var(--t) + var(${inset}));bottom:calc(${L.y}*var(--t) + var(--sb));width:calc(var(--t)*${L.s});height:calc(var(--t)*${L.s})`; let px = 0, py = 0, slid = false;
      q.onpointerdown = (e) => { q.setPointerCapture(e.pointerId); T.b |= L.b; T.latch |= L.b; q.classList.add("on"); px = e.clientX; py = e.clientY; T.aim = null; slid = false; q.classList.remove("nix"); }; q.onpointermove = (e) => { if (L.aim && T.b & L.b) { const dx = e.clientX - px, dy = e.clientY - py; const l = hyp(dx, dy); T.aim = l > 16 ? { x: dx / 70, z: dy / 70 } : null; if (l > 34) slid = true; if (L.k === "coal") q.classList.toggle("nix", slid && l <= 16); } };
      q.onpointerup = q.onpointercancel = q.onlostpointercapture = () => { if (!q.classList.contains("on")) return; T.b &= ~L.b; if (q.classList.contains("nix")) T.latch |= B.guard; q.classList.remove("on", "nix"); setTimeout(() => (T.aim = null), 60); }; w.append(q); this.btn.set(L.k, q);
    }
    const top = (html: string, cls: string, f: () => void) => { const m = mk("tc top " + cls, html); m.dataset.ui = "1"; m.onclick = f; w.append(m); }; top("≡", "a", () => ui.pause("touch")); top("Map", "b", () => ui.book(0));
  }
  /** A button with somebody standing under it lets you see them. */
  private clear(p: Actor) {
    if (this.nth++ % 5) return; const g = this.ui.app.game!, r = this.ui.app.view.r, S: [number, number][] = []; for (const e of g.actors) { if (e.dead || e.gone || e.pl || dist(e.x, e.z, p.x, p.z) > 14 || !(g.hostile(p, e) || e.npc)) continue; S.push(r.project(e.x, e.y + 0.8, e.z)); } for (const h of g.map.hearths) if (!h.lit && dist(h.x, h.z, p.x, p.z) < 14) S.push(r.project(h.x, g.map.height(h.x, h.z) + 0.6, h.z)); const u = p.pl!.use; if (u) S.push(r.project(u.x, g.map.height(u.x, u.z) + 0.6, u.z));
    for (const q of this.btn.values()) { const R = q.getBoundingClientRect(), hit = R.width > 0 && S.some(([x, y]) => x > R.left - 10 && x < R.right + 10 && y > R.top - 14 && y < R.bottom + 14); q.classList.toggle("thin", hit); }
  }
  private drop() { const T = this.ui.app.input.touch; this.id = -1; T.lx = T.ly = 0; this.st.style.display = "none"; }
  frame(p: Actor, hide: boolean) {
    if (hide !== this.off) { this.off = hide; this.el.style.display = hide ? "none" : ""; if (hide) { const T = this.ui.app.input.touch; this.drop(); T.b = 0; T.aim = null; for (const q of this.btn.values()) q.classList.remove("on"); } } if (hide) return;
    const pl = p.pl!, u = pl.use, k = [pl.tool, pl.w[0], pl.w[1], pl.mods.oldtrade ?? 0].join(); if (k !== this.key) { this.key = k; for (const L of LAY) this.btn.get(L.k)!.innerHTML = ic(L.k === "strike" ? "t_" + pl.tool : L.k === "w1" ? pl.w[0] : L.k === "w2" ? pl.w[1] : TICON[L.k]!, L.q ?? 1.6) + (L.k === "w1" || L.k === "w2" ? `<small>${Math.max(1, WORKINGS[pl.w[L.k === "w1" ? 0 : 1]]!.cost - (pl.mods.oldtrade ? 1 : 0))}</small>` : ""); }
    if (this.known.size < LAY.length) { const g = this.ui.app.game!, T0 = performance.now(), old = !!g.flags.ended || pl.kills > 24, slow = !!g.flags.leads && pl.combatT > 6 && T0 - this.grown > 14000, K = pl.kills; let one = false; for (const L of LAY) if (!this.known.has(L.k)) { const k = L.k, must = old || k === "strike" || k === "dash" || k === "stoke" || k === "use" || this.want.includes(k) || (k === "coal" && !!g.flags.joss), may = !one && (slow || (T0 - this.grown > 9000 && ((k === "coal" && K > 0) || (k === "heavy" && K > 0) || (k === "guard" && K > 1) || (k === "w1" && K > 2) || (k === "w2" && K > 4) || (k === "dog" && !!g.story.dog && K > 5)))), yes = must || may, q = this.btn.get(k)!; q.style.visibility = yes ? "" : "hidden"; if (yes) { this.known.add(k); if (T0 - this.born > 1500 && k !== "use") { if (!must) { one = true; this.grown = T0; } q.classList.add("fresh"); setTimeout(() => q.classList.remove("fresh"), 1800); } if (!old && k !== "use") { const e = mk("tn", NAMES[k] ?? k); q.append(e); this.names.set(k, e); } } } }
    for (const [k, e] of this.names) if (e.parentElement !== this.btn.get(k)) this.btn.get(k)!.append(e); const T1 = this.ui.app.input.touch; for (const [k, e] of this.names) if (T1.b & LAY.find((L) => L.k === k)!.b) { this.used.set(k, (this.used.get(k) ?? 0) + 1); if (this.used.get(k)! > 24) { e.remove(); this.names.delete(k); } }
    { const f = pl.fish, D = p.act === "down"; for (const k of ["heavy", "guard", "w1", "w2", "stoke", "dash", "coal"]) { const q = this.btn.get(k)!, no = f ? k !== "dash" && !(k === "coal" && f.ph !== "haul") : D ? k !== "guard" : false; q.classList.toggle("away", no); } } this.clear(p);
    const go = u && !(u.kind === "line" && u.label.startsWith("Wait")) ? (u.key ?? "use") : "", busy = pl.combatT < 3.5; for (const [n, q] of this.btn) { const lit = n === go && n !== "use", ask = this.want.includes(n) && (n !== "use" || !!go); if (n === "use") { const h = go !== "use"; if (q.classList.contains("away") !== h) q.classList.toggle("away", h); } if (q.classList.contains("go") !== lit) q.classList.toggle("go", lit); if (q.classList.contains("ask") !== ask) q.classList.toggle("ask", ask); }
    for (const n of ["dog", "lean"]) this.btn.get(n)!.style.opacity = busy ? "0" : ""; [0, 1].forEach((j) => { const W = WORKINGS[pl.w[j]!]!, q = this.btn.get(j ? "w2" : "w1")!, poor = pl.coals < Math.max(1, W.cost - (pl.mods.oldtrade ? 1 : 0)); q.style.setProperty("--cd", sat(pl.cd[j]! / W.cd).toFixed(3)); q.classList.toggle("poor", poor); });
  }
}
