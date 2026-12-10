// Procedural pixel art: item, skill and UI icons (16x16), exposed both as sprites and as data URLs for the DOM.
import { PC, P, sprite, darken, lighten } from './pixel.js';

const urlCache = new Map();
export function iconURL(S, name) {
  let u = urlCache.get(name);
  if (u) return u;
  const s = S.icon[name] || S.icon.bag;
  u = s.c.toDataURL();
  urlCache.set(name, u);
  return u;
}
export function spriteURL(s) {
  if (!s) return '';
  if (!s._url) s._url = s.c.toDataURL();
  return s._url;
}

export function buildIcons(S) {
  const I = {};
  const mk = (name, fn, w = 16, h = 16, outline = true) => { const pc = new PC(w, h); fn(pc); if (outline) pc.outline(); I[name] = sprite(pc, w / 2, h - 2); return I[name]; };
  mk('coin', (p) => { p.ball(4, 4, 3.2, 3.2, '#b8862e', P.gold, P.r7); p.px(4, 3, '#b8862e'); p.px(4, 5, '#b8862e'); }, 8, 8);
  mk('heartOrb', (p) => { p.ball(4.5, 5, 4, 4, P.r2, P.r3, '#ff8a80'); p.px(3, 3, P.w4); }, 9, 10);
  mk('bag', (p) => { p.ball(8, 10, 5.5, 5, P.wood2, P.wood3, P.wood5); p.rect(6, 3, 4, 3, P.wood3); p.hline(5, 6, 6, P.gold); });
  mk('card', (p) => { p.rect(4, 2, 9, 12, P.w3); p.rect(5, 3, 7, 10, '#3c2260'); p.rect(7, 5, 3, 4, P.gold); p.px(8, 6, P.r7); p.px(6, 11, P.gold); p.px(10, 11, P.gold); });
  mk('pack', (p) => { p.rect(3, 4, 9, 11, P.w2); p.rect(5, 2, 9, 11, P.w3); p.rect(6, 3, 7, 9, '#5d3491'); p.rect(8, 5, 3, 4, P.gold); p.px(9, 6, P.r7); });
  mk('pet', (p) => { p.ball(8, 9, 5, 4, P.r4, P.r5, P.r6); p.poly([[4, 6], [4, 2], [7, 5]], P.r5); p.poly([[9, 5], [12, 2], [12, 6]], P.r4); p.px(6, 8, P.ink); p.px(10, 8, P.ink); p.px(8, 10, P.ink); });
  // gear slots
  mk('helm', (p) => { p.poly([[3, 12], [3, 6], [6, 3], [10, 3], [13, 6], [13, 12], [10, 12], [10, 8], [6, 8], [6, 12]], P.stone3); p.hline(6, 3, 4, P.stone5); p.vline(3, 6, 6, P.stone4); p.vline(12, 6, 6, P.stone2); p.vline(8, 1, 3, P.r3); });
  mk('armor', (p) => { p.poly([[4, 3], [12, 3], [14, 6], [12, 8], [12, 14], [4, 14], [4, 8], [2, 6]], '#8a6a4a'); p.rect(6, 3, 4, 2, P.sk3); p.vline(8, 5, 9, darken('#8a6a4a', 0.3)); p.hline(4, 11, 8, P.wood1); p.px(8, 11, P.gold); p.vline(4, 8, 6, lighten('#8a6a4a', 0.25)); });
  mk('boots', (p) => { p.rect(4, 3, 4, 8, P.wood3); p.rect(4, 10, 8, 4, P.wood3); p.hline(4, 13, 9, P.wood1); p.vline(4, 3, 9, P.wood4); p.hline(4, 3, 4, P.wood5); p.px(7, 8, P.gold); });
  mk('ring', (p) => { p.ellipse(8, 9, 5, 5, P.gold); p.ellipse(8, 9, 3, 3, '#00000000'); for (let y = 6; y < 13; y++) for (let x = 5; x < 12; x++) { const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 9); if (d < 3) p.clearPx(x, y); } p.rect(6, 2, 4, 3, P.b4); p.px(7, 2, P.b6); });
  mk('charm', (p) => { p.line(4, 2, 8, 7, P.stone4); p.line(12, 2, 8, 7, P.stone4); p.ball(8, 10, 3.5, 3.5, P.p3, P.p4, P.p6); p.px(8, 10, P.w4); p.px(8, 6, P.gold); });
  // materials
  mk('herb', (p) => { p.line(8, 14, 8, 7, P.g3); p.poly([[8, 9], [3, 6], [5, 3], [8, 6]], P.teal3); p.poly([[8, 8], [13, 5], [11, 2], [8, 5]], P.teal4); p.px(5, 5, P.w4); p.px(11, 4, P.w4); });
  mk('ore', (p) => { p.poly([[3, 13], [2, 8], [6, 4], [11, 4], [14, 9], [13, 13]], P.stone2); p.poly([[6, 4], [11, 4], [14, 9], [9, 8]], P.stone3); p.rect(5, 8, 2, 2, P.r5); p.rect(9, 10, 2, 2, P.r5); p.px(11, 7, P.r6); });
  mk('stariron', (p) => { p.poly([[3, 13], [2, 8], [6, 4], [11, 4], [14, 9], [13, 13]], P.b2); p.poly([[6, 4], [11, 4], [14, 9], [9, 8]], P.b3); p.rect(5, 8, 2, 2, P.b6); p.rect(9, 10, 2, 2, P.b5); p.px(11, 6, P.w4); p.px(7, 6, P.w4); });
  mk('hide', (p) => { p.poly([[3, 3], [6, 4], [10, 4], [13, 3], [12, 7], [13, 12], [10, 11], [8, 13], [6, 11], [3, 12], [4, 7]], P.wood3); p.poly([[5, 5], [11, 5], [11, 10], [5, 10]], P.wood4); });
  mk('meat', (p) => { p.ball(7, 8, 4.5, 4, P.r2, P.r3, '#e88a80'); p.rect(10, 10, 4, 2, P.s4); p.rect(13, 9, 2, 4, P.w4); p.px(6, 7, P.s4); });
  mk('essence', (p) => { p.poly([[8, 2], [12, 8], [8, 14], [4, 8]], P.p4); p.poly([[8, 2], [12, 8], [8, 8]], P.p5); p.poly([[8, 8], [8, 14], [4, 8]], P.p3); p.px(7, 6, P.w4); });
  mk('shard', (p) => { p.poly([[6, 14], [4, 7], [8, 1], [11, 6], [10, 14]], P.p2); p.poly([[8, 1], [11, 6], [10, 14], [8, 14]], P.p1); p.vline(6, 6, 6, P.p5); p.px(8, 5, P.r6); p.px(9, 9, P.r5); });
  mk('silk', (p) => { p.ball(8, 8, 5, 5, P.stone4, P.w3, P.w4); p.line(4, 6, 12, 10, P.stone4); p.line(4, 10, 12, 6, P.stone4); });
  mk('shell', (p) => { p.ball(8, 9, 6, 4.5, '#8a3a2a', '#c45c3a', '#e58a5a'); p.hline(3, 11, 10, '#8a3a2a'); p.vline(6, 6, 5, '#8a3a2a'); p.vline(10, 6, 5, '#8a3a2a'); });
  mk('spore', (p) => { p.rect(7, 8, 3, 5, P.s4); p.ball(8.5, 6, 5.5, 3.5, P.r2, P.r3, P.r4); p.px(6, 5, P.w4); p.px(10, 6, P.w4); p.px(8, 4, P.w4); });
  const fish = (name, a, b, c) => mk(name, (p) => { p.ball(7, 8, 5, 3, a, b, c); p.poly([[11, 8], [15, 5], [15, 12]], a); p.px(4, 7, P.ink); p.line(7, 6, 9, 5, a); });
  fish('fish1', P.stone3, P.stone4, P.w4); fish('fish2', P.r3, P.r5, P.r6); fish('fish3', '#33594a', '#487a5c', '#9be0c8'); fish('fish4', P.b3, P.b5, P.w4); fish('fish5', '#b8862e', P.gold, P.r7);
  const bowl = (name, c1, c2) => mk(name, (p) => { p.poly([[2, 8], [14, 8], [12, 13], [4, 13]], P.wood3); p.hline(2, 8, 12, P.wood5); p.ellipse(8, 8, 5, 1.6, c1); p.px(6, 8, c2); p.px(10, 7, c2); p.px(7, 4, P.w3); p.px(9, 2, P.w2); p.px(8, 5, P.w3); });
  bowl('stew', '#a85a3a', P.r5); bowl('broth', '#487a5c', P.teal4); bowl('feast', P.gold, P.r3);
  mk('skewer', (p) => { p.line(2, 14, 14, 2, P.wood4); p.rect(5, 8, 3, 3, P.r3); p.rect(8, 5, 3, 3, '#a85a3a'); p.rect(11, 2, 3, 3, P.r3); p.px(6, 9, P.r5); });
  mk('tea', (p) => { p.rect(4, 7, 7, 6, P.w3); p.hline(4, 7, 7, P.teal3); p.rect(11, 8, 2, 3, P.w3); p.px(6, 4, P.w2); p.px(8, 3, P.w2); p.px(7, 5, P.w2); });
  mk('pie', (p) => { p.poly([[2, 11], [8, 4], [14, 11]], '#cf9d68'); p.hline(2, 11, 13, P.wood3); p.hline(3, 12, 11, P.wood2); p.px(8, 7, P.wood3); p.px(6, 9, P.wood3); p.px(10, 9, P.wood3); });
  mk('treat', (p) => { p.ball(8, 8, 4, 3, P.wood3, '#cf9d68', '#f0d0a0'); p.ball(4, 6, 2, 2, P.wood3, '#cf9d68', '#f0d0a0'); p.ball(4, 10, 2, 2, P.wood3, '#cf9d68', '#f0d0a0'); p.ball(12, 6, 2, 2, P.wood3, '#cf9d68', '#f0d0a0'); p.ball(12, 10, 2, 2, P.wood3, '#cf9d68', '#f0d0a0'); });
  mk('tablet', (p) => { p.poly([[4, 14], [4, 5], [6, 2], [10, 2], [12, 5], [12, 14]], P.stone3); p.vline(4, 5, 9, P.stone4); for (let y = 5; y < 13; y += 2) p.hline(6, y, 4, P.r6); });
  mk('flask', (p) => { p.rect(7, 2, 3, 3, P.stone4); p.ball(8.5, 10, 4.5, 4.5, P.r2, P.r3, '#ff8a80'); p.hline(6, 6, 5, P.stone5); p.px(6, 8, P.w4); p.px(8, 1, P.wood3); });
  mk('flaskEmpty', (p) => { p.rect(7, 2, 3, 3, P.stone3); p.ball(8.5, 10, 4.5, 4.5, P.stone1, P.stone2, P.stone3); p.hline(6, 6, 5, P.stone4); });
  mk('key', (p) => { p.ellipse(5, 6, 3, 3, P.gold); p.clearPx(5, 6); p.clearPx(4, 5); p.hline(7, 6, 7, P.gold); p.vline(12, 7, 2, P.gold); p.vline(10, 7, 2, P.gold); });
  mk('quest', (p) => { p.rect(7, 2, 3, 8, P.gold); p.rect(7, 12, 3, 3, P.gold); p.px(7, 2, P.r7); });
  mk('camp', (p) => { p.thickLine(3, 13, 12, 10, P.wood2, 2); p.thickLine(3, 10, 12, 13, P.wood3, 2); p.poly([[5, 10], [8, 2], [11, 10]], P.r5); p.poly([[6, 10], [8, 5], [10, 10]], P.r6); p.px(8, 8, P.r7); });
  mk('skull', (p) => { p.ball(8, 7, 5, 5, P.stone4, P.w3, P.w4); p.rect(6, 11, 5, 3, P.w3); p.rect(5, 6, 2, 3, P.ink); p.rect(9, 6, 2, 3, P.ink); p.px(8, 10, P.ink); p.vline(7, 12, 2, P.stone3); p.vline(9, 12, 2, P.stone3); });
  // weapons come from the character sheet
  for (const k of ['sword', 'greatsword', 'axe', 'dagger', 'spear', 'hammer', 'bow']) I[k] = { ...S.weapon[k], ax: S.weapon[k].w / 2, ay: S.weapon[k].h - 1 };
  I.staff_gloam = { ...S.weapon.staff, ax: 3.5, ay: 22 }; I.staff_fire = { ...S.weapon.staffFire, ax: 3.5, ay: 22 };
  const recol = (from, tri) => { const pc = new PC(7, 23); pc.vline(3, 5, 18, P.wood3); pc.vline(4, 6, 16, P.wood1); pc.ball(3.5, 3, 3, 3, tri[0], tri[1], tri[2]); pc.px(1, 5, P.gold); pc.px(5, 5, P.gold); pc.px(3, 6, P.gold); pc.outline(); return sprite(pc, 3.5, 22); };
  I.staff_frost = recol(null, [P.b3, P.b5, P.w4]); I.staff_storm = recol(null, ['#b8862e', P.gold, P.r7]);
  S.weapon.staffFrost = { ...I.staff_frost, ax: 3, ay: 16 }; S.weapon.staffStorm = { ...I.staff_storm, ax: 3, ay: 16 };
  // skill icons: bold glyph on a tree-coloured tile
  const sk = (name, bg, fn) => mk(name, (p) => { p.rect(0, 0, 16, 16, darken(bg, 0.55)); p.rect(1, 1, 14, 14, darken(bg, 0.3)); p.rect(1, 1, 14, 1, bg); fn(p); }, 16, 16, false);
  const RED = '#c4423a', PUR = '#8a52c4', GRN = '#4f9a48';
  sk('sk_whirl', RED, (p) => { for (let a = 0; a < 30; a++) { const t = a / 30 * Math.PI * 1.7; p.px(8 + Math.cos(t) * 5, 8 + Math.sin(t) * 5, P.w4); p.px(8 + Math.cos(t) * 4, 8 + Math.sin(t) * 4, a > 20 ? P.w4 : P.stone4); } p.rect(7, 7, 2, 2, P.gold); p.px(12, 5, P.w4); p.px(13, 6, P.w4); });
  sk('sk_lunge', RED, (p) => { p.line(2, 13, 12, 3, P.w4); p.line(3, 13, 13, 3, P.stone4); p.poly([[10, 2], [14, 2], [14, 6]], P.w4); p.hline(2, 9, 4, P.r6); p.hline(2, 11, 3, P.r6); });
  sk('sk_warcry', RED, (p) => { p.ball(6, 8, 3.5, 4, P.sk1, P.sk3, P.sk4); p.rect(5, 8, 3, 3, P.ink); for (let i = 0; i < 3; i++) { p.line(10 + i * 2, 5 - i, 10 + i * 2, 11 + i, i === 1 ? P.gold : P.r6); } });
  sk('sk_earth', RED, (p) => { p.poly([[2, 13], [5, 6], [7, 10], [9, 3], [11, 9], [13, 5], [14, 13]], P.wood4); p.poly([[5, 13], [7, 10], [9, 6], [10, 13]], P.r5); p.px(9, 8, P.r7); });
  sk('sk_fire', PUR, (p) => { p.ball(9, 7, 4, 4, P.r3, P.r5, P.r7); p.line(2, 13, 6, 9, P.r4); p.line(3, 11, 6, 8, P.r5); p.line(2, 10, 5, 7, P.r4); p.px(9, 7, P.w4); });
  sk('sk_frost', PUR, (p) => { for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; p.line(8, 8, 8 + Math.cos(t) * 6, 8 + Math.sin(t) * 6, P.b6); p.px(8 + Math.cos(t) * 4 + Math.cos(t + 1.5) * 1.5, 8 + Math.sin(t) * 4 + Math.sin(t + 1.5) * 1.5, P.b5); } p.rect(7, 7, 2, 2, P.w4); });
  sk('sk_spark', PUR, (p) => { p.poly([[9, 1], [4, 9], [8, 9], [6, 15], [12, 6], [8, 6]], P.gold); p.line(9, 2, 6, 8, P.r7); });
  sk('sk_meteor', PUR, (p) => { p.ball(6, 10, 3.5, 3.5, P.r2, P.r4, P.r6); p.line(8, 8, 14, 2, P.r5); p.line(9, 9, 14, 4, P.r4); p.line(7, 7, 12, 2, P.r6); p.px(5, 9, P.r7); });
  sk('sk_volley', GRN, (p) => { for (const [x, y] of [[3, 12], [6, 13], [9, 13]]) { p.line(x, y, x + 5, y - 9, P.s4); p.px(x + 5, y - 10, P.w4); p.px(x + 4, y - 10, P.w4); p.px(x + 6, y - 9, P.w4); } });
  sk('sk_step', GRN, (p) => { p.ball(5, 9, 3, 4, P.p1, P.p2, P.p3); p.ball(11, 7, 3, 4, P.p2, P.p4, P.p6); p.px(8, 8, P.p5); p.px(7, 10, P.p4); p.px(11, 6, P.w4); });
  sk('sk_trap', GRN, (p) => { p.ellipse(8, 10, 6, 3, P.stone2); p.ellipse(8, 10, 4, 1.6, P.ink); for (let x = 3; x < 14; x += 2) { p.vline(x, 6, 3, P.w4); } p.px(8, 10, P.r3); });
  sk('sk_bond', GRN, (p) => { p.ball(8, 9, 4.5, 4, P.stone3, P.stone4, P.w3); p.poly([[4, 6], [4, 2], [7, 5]], P.stone4); p.poly([[9, 5], [12, 2], [12, 6]], P.stone3); p.px(6, 8, P.r6); p.px(10, 8, P.r6); p.px(8, 11, P.ink); p.px(2, 12, P.pink); p.px(13, 12, P.pink); });
  const ps = (name, bg, fn) => mk(name, (p) => { p.ellipse(8, 8, 7.5, 7.5, darken(bg, 0.55)); p.ellipse(8, 8, 6.5, 6.5, darken(bg, 0.25)); fn(p); }, 16, 16, false);
  ps('ps_iron', RED, (p) => { p.poly([[4, 4], [12, 4], [12, 9], [8, 13], [4, 9]], P.stone4); p.poly([[8, 4], [12, 4], [12, 9], [8, 13]], P.stone2); });
  ps('ps_blood', RED, (p) => { p.poly([[8, 3], [11, 9], [8, 13], [5, 9]], '#ff8a80'); p.px(7, 8, P.w4); });
  ps('ps_heavy', RED, (p) => { p.rect(5, 5, 6, 6, P.sk3); p.rect(5, 5, 6, 2, P.sk4); p.vline(7, 7, 4, P.sk1); p.vline(9, 7, 4, P.sk1); });
  ps('ps_mind', PUR, (p) => { p.ball(8, 8, 4, 4, P.b3, P.b5, P.w4); p.px(8, 3, P.b6); p.px(3, 8, P.b6); p.px(13, 8, P.b6); p.px(8, 13, P.b6); });
  ps('ps_elem', PUR, (p) => { p.rect(5, 4, 3, 3, P.r5); p.rect(9, 4, 3, 3, P.b5); p.rect(7, 9, 3, 3, P.gold); });
  ps('ps_glow', PUR, (p) => { p.ball(8, 8, 3, 3, P.r5, P.r6, P.r7); for (let i = 0; i < 8; i++) { const t = i / 8 * 6.283; p.px(8 + Math.cos(t) * 5.5, 8 + Math.sin(t) * 5.5, P.r6); } });
  ps('ps_fleet', GRN, (p) => { p.rect(6, 5, 3, 6, P.wood4); p.rect(6, 10, 6, 2, P.wood4); p.hline(3, 6, 2, P.w4); p.hline(2, 8, 3, P.w4); p.hline(3, 10, 2, P.w4); });
  ps('ps_eye', GRN, (p) => { p.ellipse(8, 8, 5, 3, P.w4); p.ellipse(8, 8, 2, 2, P.g3); p.px(8, 8, P.ink); });
  ps('ps_beast', GRN, (p) => { p.ellipse(8, 10, 3, 2.5, P.s4); p.ellipse(4.5, 6.5, 1.5, 1.5, P.s4); p.ellipse(7, 4.5, 1.5, 1.5, P.s4); p.ellipse(10, 4.5, 1.5, 1.5, P.s4); p.ellipse(12, 7, 1.5, 1.5, P.s4); });
  S.icon = I;
  return I;
}
