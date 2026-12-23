// Pictures of the parts, cut from one sheet (tools/parts). Sizes are in --u so they scale with everything else.
import A from './atlas.json';
const at = A.at as unknown as Record<string, [number, number, number, number]>; const AL: Record<string, string> = { u_iron: 't_drum', u_stamp: 'k_split', u_heart: 'r_pile', u_barnacle: 'h_mender', u_notice: 'g_cutter', u_relief: 'd_gyro' }; for (const k in AL) at[k] = at[AL[k]!]!;
/** c is the size of one cell: a number of --u, or any css length */
export const pic = (id: string, c: number | string, turn = 0) => { const q = at[id]; if (!q) return ''; const [x, y, w, h] = q; const u = typeof c === 'number' ? `calc(var(--u)*${c})` : c; const t = turn & 3; const i = `<i class="pic${id[1] === '_' && id[0] === 'u' ? ' uq' : ''}" style="--x:${x};--y:${y};--w:${w};--h:${h};--c:${u}${t ? `;transform:rotate(${t * 90}deg)` : ''}"></i>`; return i; };
/** the same picture made to fit a box of so many --u */
export const picIn = (id: string, w: number, h: number) => { const q = at[id]; return q ? pic(id, +Math.min(w / q[2], h / q[3]).toFixed(2)) : ''; };
export const picSize = (id: string) => at[id] ?? [0, 0, 1, 1];
