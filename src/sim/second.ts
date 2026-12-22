import { clamp } from "../core/math";
import type { Rng } from "../core/math";
import { DECK, RIVALS, Table } from "./cards";
/**
 * The second chair. Whoever came along and is not playing can point at a card, or lean over behind the other side
 * and have a look at what they have chosen. Not while they are looking up, though.
 */
export interface Second {
  by: number; name: string; on: boolean; /** How much of it has been seen. */ u: number;
  /** Eyes: down at the cards, about to come up, up. */ eye: 0 | 1 | 2; t: number; got: number; out: boolean; hint: number; hit: number; line: string;
}
export const LOOK = 1.15;
const SEEN: Record<string, string> = {
  bettany: "“You're dripping on my cards, love. Go and sit down.”", pip: "“HEY. That's cheating! …How did you do it so quiet?”", mags: "“I've got two eyes and a cane, and the cane's nearer.”", una: "“Behind me. Really. I sleep with a hammer.”",
  nessa: "“I can hear you breathing. I could hear you breathing from the door.”", dagny: "“Eleven years underground, and you think I don't know what's behind me?”", marrow: "“If you wished to see my hand, you had only to be better at this.”", vesper: "“He sees you, you know. So do I.”", tam: "“Everybody comes at me from the back. I grew up on it.”",
};
export const second = (by: number, name: string): Second => ({ by, name, on: false, u: 0, eye: 0, t: 1.6, got: 0, out: false, hint: -1, hit: 0, line: "" });
/** One step of it. Says what happened, if anything did. */
export function stepSecond(q: Second, T: Table, dt: number, r: Rng): "" | "seen" | "caught" | "stir" {
  const wary = RIVALS[T.rival]?.skill ?? 0.6; if (T.phase !== "pick") { q.on = false; q.u = 0; q.hint = -1; q.hit = 0; if (T.phase === "over") q.line = ""; return ""; }
  let ev: "" | "stir" = ""; if ((q.t -= dt) <= 0) { if (q.eye === 0) { q.eye = 1; q.t = 0.55 - wary * 0.13; ev = "stir"; } else if (q.eye === 1) { q.eye = 2; q.t = r.range(0.7, 1.35); } else { q.eye = 0; q.t = r.range(1.1, 2.9 - wary * 0.8); } }
  if (q.out || !q.on || !T.s[1].pick || q.got === T.b.turn) { q.hit = 0; if (!q.on && q.got !== T.b.turn) q.u = Math.max(0, q.u - dt * 0.25); return ev; }
  if (q.eye === 2) { q.hit += dt; if (q.hit > 0.24) { q.out = true; q.on = false; q.u = 0; q.line = SEEN[T.rival] ?? "“I can see you.”"; T.s[1].pick = null; T.t = 0; return "caught"; } return ev; }
  q.hit = 0; q.u = clamp(q.u + dt / LOOK, 0, 1); if (q.u >= 1) { q.got = T.b.turn; q.on = false; q.line = `“It's the ${DECK[T.s[1].hand[T.s[1].pick.c]!]!.name}.”`; return "seen"; } return ev;
}
