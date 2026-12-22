import { buildVale } from "../src/sim/map";
const t = performance.now(); const m = buildVale(); console.log("ms", performance.now() - t, "props", m.props.length);
const r = m.reach(m.start.x, m.start.z); for (const h of m.hearths) { let ok = false; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (r[((h.z + dz) | 0) * 256 + ((h.x + dx) | 0)]) ok = true; console.log(h.id, ok, m.bed(h.x, h.z).toFixed(2)); }
let out = ""; for (let z = 0; z < 256; z += 5) { for (let x = 0; x < 256; x += 3) { out += m.water[z * 256 + x] ? "~" : r[z * 256 + x] ? (m.splat[(z * 2 * m.hn + x * 2) * 4]! > 100 ? "=" : ".") : "#"; } out += "\n"; } console.log(out);
const c: Record<string, number> = {}; for (const p of m.props) c[p.t] = (c[p.t] ?? 0) + 1; console.log(c);
