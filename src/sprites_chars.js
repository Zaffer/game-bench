// Procedural pixel art: humanoids (player, NPCs, husks), monsters, bosses, weapons.
import { PC, P, sprite, flipSprite, darken, lighten, mix } from './pixel.js';

// ---- humanoid -----------------------------------------------------------------------------
// canvas 20x28, anchor (10,26). facing 'f' (toward camera, looking right) or 'b' (away, looking right)
function drawHumanoid(o, facing, pose = {}) {
  const pc = new PC(20, 28);
  const oy = 2, bob = pose.bob | 0, X = pose.lean | 0;
  const skin = o.skin || P.sk3, skinD = darken(skin, 0.22);
  const tunic = o.tunic || P.r3, tunicD = darken(tunic, 0.28), tunicL = lighten(tunic, 0.2);
  const pants = o.pants || P.wood2, boots = o.boots || P.wood1;
  const hair = o.hair || P.wood2, hairL = lighten(hair, 0.22);
  const front = facing === 'f';
  // --- legs / robe
  if (o.robe) {
    const robe = o.robe === true ? tunic : o.robe, robeD = darken(robe, 0.28);
    pc.poly([[7, 18 + oy], [13, 18 + oy], [14, 24 + oy], [6, 24 + oy]], robe);
    pc.vline(12, 18 + oy, 6, robeD); pc.vline(13, 20 + oy, 4, robeD);
    pc.hline(6, 23 + oy, 8, robeD);
    if (pose.ll) pc.clearPx(6, 23 + oy); if (pose.lr) pc.clearPx(13, 23 + oy);
    pc.px(8 + (pose.ll ? 0 : 1), 23 + oy, boots); pc.px(11 - (pose.lr ? 0 : 1), 23 + oy, boots);
  } else {
    const L = pose.ll | 0, R = pose.lr | 0;
    pc.rect(7, 18 + oy, 3, 3 - L, pants); pc.rect(7, 21 + oy - L, 3, 2, boots);
    pc.rect(10, 18 + oy, 3, 3 - R, darken(pants, 0.15)); pc.rect(10, 21 + oy - R, 3, 2, darken(boots, 0.15));
    if (front) { pc.px(9, 22 + oy - L, lighten(boots, 0.15)); }
  }
  // --- cape behind (front view shows edges)
  if (o.cape && front) { pc.vline(6 + X, 12 + oy + bob, 8, o.cape); pc.vline(13 + X, 12 + oy + bob, 8, darken(o.cape, 0.2)); }
  // --- torso
  pc.rect(7 + X, 11 + oy + bob, 6, 7, tunic);
  pc.vline(12 + X, 11 + oy + bob, 7, tunicD); pc.vline(7 + X, 12 + oy + bob, 5, tunicL);
  if (o.trim && front) { pc.px(9 + X, 11 + oy + bob, o.trim); pc.px(10 + X, 11 + oy + bob, o.trim); pc.px(9 + X, 12 + oy + bob, o.trim); }
  if (o.apron && front) pc.rect(8 + X, 13 + oy + bob, 4, 5, o.apron);
  if (!o.robe || o.belt) pc.hline(7 + X, 16 + oy + bob, 6, o.belt || P.wood1);
  if (front && (!o.robe || o.belt)) pc.px(9 + X, 16 + oy + bob, P.gold);
  if (o.armor) { // pauldrons + chest highlight
    pc.rect(5 + X, 10 + oy + bob, 3, 2, o.armor); pc.rect(12 + X, 10 + oy + bob, 3, 2, darken(o.armor, 0.2));
    pc.px(5 + X, 10 + oy + bob, lighten(o.armor, 0.3));
  }
  // --- arms
  const sleeve = o.sleeve || tunic, sleeveD = darken(sleeve, 0.25);
  const arm = (x, st, dark) => {
    const c = dark ? sleeveD : sleeve;
    const ay = 11 + oy + bob;
    if (st === 2) { // extended toward facing (right)
      pc.rect(x + X, ay + 1, 4, 2, c); pc.rect(x + X + 4, ay + 1, 1, 2, skin);
    } else if (st === 3) { // raised
      pc.rect(x + X, ay - 3, 2, 4, c); pc.rect(x + X, ay - 4, 2, 1, skin);
    } else {
      const s = st | 0;
      pc.rect(x + X, ay + s, 2, 4, c); pc.rect(x + X, ay + 4 + s, 2, 1, skin);
    }
  };
  arm(5, pose.al, false); arm(13, pose.ar, true);
  // --- cape (back view covers torso)
  if (o.cape && !front) {
    pc.poly([[6 + X, 11 + oy + bob], [14 + X, 11 + oy + bob], [14 + X + (pose.ll ? 1 : 0), 21 + oy], [6 + X - (pose.lr ? 1 : 0), 21 + oy]], o.cape);
    pc.vline(12 + X, 12 + oy + bob, 8, darken(o.cape, 0.2)); pc.vline(9 + X, 14 + oy + bob, 6, darken(o.cape, 0.12));
  }
  // --- head
  const hx = 6 + X, hy = 3 + oy + bob;
  pc.rect(hx, hy, 8, 8, skin);
  pc.clearPx(hx, hy); pc.clearPx(hx + 7, hy); pc.clearPx(hx, hy + 7); pc.clearPx(hx + 7, hy + 7);
  pc.vline(hx + 7, hy + 1, 6, skinD); pc.hline(hx + 1, hy + 7, 6, skinD);
  if (front) {
    const eye = o.eyes || P.ink;
    pc.px(hx + 3, hy + 4, eye); pc.px(hx + 3, hy + 5, eye); pc.px(hx + 6, hy + 4, eye); pc.px(hx + 6, hy + 5, eye);
    if (o.eyes) { pc.px(hx + 3, hy + 4, lighten(o.eyes, 0.5)); pc.px(hx + 6, hy + 4, lighten(o.eyes, 0.5)); }
    if (o.beard) { pc.rect(hx + 1, hy + 6, 7, 2, o.beard); pc.rect(hx + 2, hy + 8, 5, o.beard === P.w3 ? 3 : 1, o.beard); }
    if (o.blush) { pc.px(hx + 2, hy + 6, P.pink); pc.px(hx + 7, hy + 6, P.pink); }
  }
  // --- hair
  const hs = o.hairStyle || 'short';
  if (hs !== 'bald') {
    if (front) {
      pc.rect(hx + 1, hy - 1, 6, 1, hair); pc.rect(hx, hy, 8, 3, hair); pc.clearPx(hx, hy - 0); pc.px(hx, hy + 1, hair);
      pc.px(hx, hy + 3, hair); pc.px(hx, hy + 4, hair); pc.px(hx + 1, hy + 3, hair); pc.px(hx + 7, hy + 3, hair);
      pc.px(hx + 2, hy, hairL); pc.px(hx + 3, hy, hairL);
      if (hs === 'long') { pc.vline(hx, hy + 3, 6, hair); pc.vline(hx + 7, hy + 3, 6, darken(hair, 0.15)); pc.px(hx - 1, hy + 7, hair); }
      if (hs === 'spiky') { pc.px(hx + 1, hy - 2, hair); pc.px(hx + 3, hy - 2, hair); pc.px(hx + 5, hy - 2, hair); pc.px(hx + 7, hy - 1, hair); }
      if (hs === 'bun') { pc.rect(hx + 3, hy - 3, 3, 2, hair); }
    } else {
      pc.rect(hx + 1, hy - 1, 6, 1, hair); pc.rect(hx, hy, 8, 6, hair); pc.clearPx(hx, hy); pc.clearPx(hx + 7, hy);
      pc.hline(hx + 1, hy + 6, 6, darken(hair, 0.15)); pc.px(hx + 2, hy, hairL); pc.px(hx + 3, hy + 1, hairL);
      if (hs === 'long') { pc.rect(hx, hy + 5, 8, 5, hair); pc.vline(hx + 6, hy + 5, 5, darken(hair, 0.15)); }
      if (hs === 'spiky') { pc.px(hx + 1, hy - 2, hair); pc.px(hx + 3, hy - 2, hair); pc.px(hx + 5, hy - 2, hair); }
      if (hs === 'bun') { pc.rect(hx + 3, hy - 3, 3, 2, hair); }
    }
  }
  // --- hats
  const hat = o.hat;
  if (hat === 'hood') {
    const c = o.hatCol || o.cape || tunic, cd = darken(c, 0.25), cl = lighten(c, 0.2);
    if (front) {
      pc.rect(hx, hy - 1, 8, 3, c); pc.rect(hx + 1, hy - 2, 6, 1, c); pc.vline(hx - 1, hy, 8, c); pc.vline(hx, hy + 1, 7, c); pc.vline(hx + 7, hy + 1, 7, cd); pc.vline(hx + 8, hy, 8, cd);
      pc.px(hx + 2, hy - 1, cl); pc.px(hx + 3, hy - 2, cl); pc.hline(hx + 1, hy + 2, 6, cd);
    } else {
      pc.rect(hx - 1, hy - 1, 10, 9, c); pc.rect(hx + 1, hy - 2, 6, 1, c); pc.clearPx(hx - 1, hy - 1); pc.clearPx(hx + 8, hy - 1);
      pc.vline(hx + 7, hy, 8, cd); pc.vline(hx + 8, hy, 8, cd); pc.px(hx + 2, hy, cl); pc.px(hx + 3, hy - 1, cl); pc.px(hx + 4, hy + 8, c);
    }
  } else if (hat === 'helm') {
    const c = o.hatCol || P.stone3, cd = darken(c, 0.3), cl = lighten(c, 0.35);
    pc.rect(hx, hy - 1, 8, front ? 4 : 7, c); pc.rect(hx + 1, hy - 2, 6, 1, c); pc.clearPx(hx, hy - 1); pc.clearPx(hx + 7, hy - 1);
    pc.vline(hx + 7, hy, front ? 3 : 6, cd); pc.px(hx + 2, hy - 1, cl); pc.px(hx + 2, hy, cl); pc.px(hx + 3, hy - 2, cl);
    if (front) { pc.vline(hx + 5, hy + 3, 2, c); pc.px(hx, hy + 3, c); pc.px(hx + 7, hy + 3, cd); pc.px(hx, hy + 4, c); pc.px(hx + 7, hy + 4, cd); }
    if (o.plume) { pc.rect(hx + 3, hy - 4, 2, 2, o.plume); pc.px(hx + 5, hy - 3, o.plume); pc.px(hx + 2, hy - 2, o.plume); }
  } else if (hat === 'wizard') {
    const c = o.hatCol || P.p3, cd = darken(c, 0.25);
    pc.hline(hx - 2, hy + 1, 12, cd); pc.hline(hx - 1, hy, 10, c);
    pc.poly([[hx, hy], [hx + 8, hy], [hx + 5, hy - 6], [hx + 6, hy - 7]], c); pc.px(hx + 6, hy - 6, c); pc.px(hx + 7, hy - 6, cd);
    pc.hline(hx + 1, hy - 1, 6, P.gold);
  } else if (hat === 'straw') {
    pc.hline(hx - 3, hy + 1, 14, '#c9a850'); pc.hline(hx - 2, hy, 12, '#e3c66a'); pc.rect(hx + 1, hy - 2, 6, 2, '#e3c66a'); pc.hline(hx + 1, hy - 1, 6, P.r3);
  } else if (hat === 'chef') {
    pc.rect(hx + 1, hy - 4, 6, 4, P.w4); pc.rect(hx, hy - 4, 8, 2, P.w4); pc.hline(hx + 1, hy - 1, 6, P.w2); pc.px(hx + 7, hy - 3, P.w2);
  } else if (hat === 'crown') {
    pc.hline(hx + 1, hy - 1, 6, P.gold); pc.px(hx + 1, hy - 2, P.gold); pc.px(hx + 3, hy - 2, P.gold); pc.px(hx + 6, hy - 2, P.gold); pc.px(hx + 4, hy - 2, P.r3);
  } else if (hat === 'band') {
    pc.hline(hx, hy + 2, 8, o.hatCol || P.r3); if (!front) pc.px(hx + 8, hy + 3, o.hatCol || P.r3);
  } else if (hat === 'horns') {
    pc.px(hx, hy - 1, P.s4); pc.px(hx - 1, hy - 2, P.s4); pc.px(hx + 7, hy - 1, P.s3); pc.px(hx + 8, hy - 2, P.s3);
  }
  // --- lantern at the hip (the Wickbearer's mark)
  if (o.lantern) {
    const lx = (front ? 13 : 5) + X, ly = 16 + oy + bob;
    pc.px(lx, ly, P.stone1); pc.rect(lx, ly + 1, 2, 2, o.lantern); pc.px(lx, ly + 1, P.r7); pc.px(lx + 1, ly, P.stone1);
  }
  if (o.pack && !front) { pc.rect(8 + X, 12 + oy + bob, 4, 5, P.wood3); pc.hline(8 + X, 12 + oy + bob, 4, P.wood4); }
  if (o.shield && front) { pc.rect(3 + X, 13 + oy + bob, 4, 6, o.shield); pc.vline(3 + X, 13 + oy + bob, 6, lighten(o.shield, 0.3)); pc.px(5 + X, 15 + oy + bob, P.gold); }
  pc.outline();
  return pc;
}

export function humanoidSet(o) {
  const mk = (facing, pose) => sprite(drawHumanoid(o, facing, pose), 10, 26);
  const set = {};
  for (const f of ['f', 'b']) {
    const g = {
      idle: [mk(f, {}), mk(f, { bob: 1 })],
      walk: [mk(f, { ll: 1, al: 1, ar: -1 }), mk(f, { bob: 1 }), mk(f, { lr: 1, al: -1, ar: 1 }), mk(f, { bob: 1 })],
      atk: [mk(f, { lean: -1, ar: -1, al: 1 }), mk(f, { lean: 1, ar: 2, ll: 1 })],
      cast: [mk(f, { ar: 3, al: 3 })],
    };
    set[f + 'r'] = g;
    const fl = {};
    for (const k in g) fl[k] = g[k].map(flipSprite);
    set[f + 'l'] = fl;
  }
  set.humanoid = true;
  return set;
}

// ---- monsters (drawn facing right; flipped copies generated) -----------------------------------
function monSet(frames, ax, ay, extra = {}) {
  const r = frames.map((pc) => sprite(pc, ax, ay));
  const set = { r: { move: r }, l: { move: r.map(flipSprite) } };
  if (extra.atk) { const a = extra.atk.map((pc) => sprite(pc, ax, ay)); set.r.atk = a; set.l.atk = a.map(flipSprite); }
  Object.assign(set, extra.meta || {});
  return set;
}

function slime(pal, o = {}) {
  const sz = o.size || 1;
  const W = Math.round(20 * sz), H = Math.round(18 * sz);
  const fr = [];
  for (const s of [0, 1, 0, -1]) {
    const pc = new PC(W, H);
    const cx = W / 2, rx = (6.5 + s) * sz, ry = (5 - s * 0.8) * sz, cy = H - 3 - ry;
    pc.ball(cx, cy, rx, ry, pal[0], pal[1], pal[2]);
    pc.rect(Math.round(cx - rx), Math.round(cy), Math.round(rx * 2), Math.round(ry), pal[1]);
    pc.ball(cx, cy, rx, ry, pal[0], pal[1], pal[2]);
    pc.hline(Math.round(cx - rx + 1), H - 3, Math.round(rx * 2 - 2), pal[0]);
    pc.px(cx - rx * 0.45, cy - ry * 0.55, P.w4); pc.px(cx - rx * 0.45 + 1, cy - ry * 0.55, P.w4);
    const ey = Math.round(cy + (s > 0 ? 1 : 0));
    pc.rect(Math.round(cx - 1 * sz), ey, 1, 2, P.ink); pc.rect(Math.round(cx + 3 * sz), ey, 1, 2, P.ink);
    if (o.core) { pc.px(cx, cy + 2, o.core); pc.px(cx + 1, cy + 3, o.core); }
    if (o.fin) { pc.poly([[cx - 2, cy - ry], [cx, cy - ry - 3], [cx + 2, cy - ry]], o.fin); }
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, W / 2, H - 3);
}

function gloamling(pal, o = {}) {
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(18, 22);
    const hop = f % 2;
    const by = hop ? -1 : 0;
    // legs
    pc.vline(7, 16 + by, 3 - by, pal[0]); pc.vline(10, 16 + by, 3 - by, pal[0]);
    pc.px(f === 0 ? 6 : 7, 19, pal[0]); pc.px(f === 2 ? 11 : 10, 19, pal[0]);
    // body
    pc.rect(6, 11 + by, 6, 6, pal[1]); pc.vline(11, 11 + by, 6, pal[0]); pc.px(7, 12 + by, pal[2]);
    // arms w/ claws
    pc.vline(5, 12 + by, 4 + (f === 1 ? 1 : 0), pal[1]); pc.vline(12, 12 + by, 4 + (f === 3 ? 1 : 0), pal[0]);
    pc.px(4, 16 + by, o.claw || P.w3); pc.px(13, 16 + by, o.claw || P.w3);
    // head
    pc.ball(9, 6.5 + by, 5, 4.5, pal[0], pal[1], pal[2]);
    pc.poly([[4, 5 + by], [1, 1 + by], [6, 3 + by]], pal[1]); pc.poly([[13, 5 + by], [17, 1 + by], [12, 3 + by]], pal[0]);
    const eye = o.eye || P.r6;
    pc.rect(7, 6 + by, 2, 2, eye); pc.rect(11, 6 + by, 2, 2, eye); pc.px(7, 6 + by, P.r7); pc.px(11, 6 + by, P.r7);
    pc.hline(8, 9 + by, 4, P.ink); pc.px(9, 9 + by, P.w4);
    if (o.shaman) { pc.vline(15, 3 + by, 15, P.wood3); pc.rect(14, 1 + by, 3, 3, P.s4); pc.px(15, 2 + by, P.ink); pc.px(8, 1 + by, P.r3); pc.px(10, 0 + by, P.r5); pc.px(12, 1 + by, P.r3); }
    if (o.dart) { pc.hline(13, 13 + by, 4, P.s4); pc.px(17, 13 + by, P.stone5); pc.line(6, 11 + by, 11, 16 + by, P.wood3); }
    if (o.brute) { pc.rect(4, 10 + by, 3, 2, P.stone2); pc.rect(11, 10 + by, 3, 2, P.stone1); }
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 9, 20);
}

function quadruped(pal, o = {}) {
  const fr = [];
  const bry = o.bulk || 4, legL = o.leg || 5;
  for (let f = 0; f < 4; f++) {
    const pc = new PC(30, 22);
    const gy = 19; // ground
    const bodyY = gy - legL - bry + 1 + (f % 2 ? 1 : 0);
    // tail
    if (o.tail === 'bushy') { pc.thickLine(7, bodyY, 3, bodyY - 4 + (f % 2), pal[1], 2); pc.px(2, bodyY - 5 + (f % 2), o.tailTip || pal[2]); pc.px(3, bodyY - 5 + (f % 2), o.tailTip || pal[2]); }
    else if (o.tail === 'curl') { pc.px(6, bodyY - 1, pal[1]); pc.px(5, bodyY - 2, pal[1]); pc.px(6, bodyY - 3, pal[1]); }
    else if (o.tail === 'flame') { pc.thickLine(7, bodyY, 4, bodyY - 3, pal[1], 2); pc.rect(2, bodyY - 6 - (f % 2), 3, 3, P.r5); pc.px(3, bodyY - 7 - (f % 2), P.r6); pc.px(3, bodyY - 5 - (f % 2), P.r7); }
    // legs: phase offsets
    const ph = [[0, 0], [2, -1], [0, 0], [-2, -1]][f];
    const ph2 = [[0, 0], [-2, -1], [0, 0], [2, -1]][f];
    const leg = (x, p, c) => { pc.rect(x + p[0], bodyY + bry - 1, 2, legL + p[1], c); pc.px(x + p[0] + (p[0] > 0 ? 1 : 0), gy + p[1], o.paw || pal[0]); };
    leg(9, ph2, pal[0]); leg(18, ph, pal[0]); leg(11, ph, pal[1]); leg(20, ph2, pal[1]);
    // body
    pc.ball(14, bodyY, 8, bry, pal[0], pal[1], pal[2]);
    if (o.mane) pc.hline(8, bodyY - bry, 12, o.mane);
    if (o.mane) for (let x = 9; x < 20; x += 2) pc.px(x, bodyY - bry - 1, o.mane);
    if (o.stripes) for (let x = 10; x < 19; x += 3) pc.vline(x, bodyY - bry + 1, 3, o.stripes);
    if (o.belly) pc.hline(10, bodyY + bry - 1, 8, o.belly);
    // head
    const hx = 22, hy = bodyY - 2 + (f === 1 ? 1 : 0);
    pc.ball(hx, hy, 4, 3.5, pal[0], pal[1], pal[2]);
    pc.rect(hx + 2, hy, 4, 3, o.snout || pal[1]); pc.px(hx + 5, hy, P.ink);
    pc.poly([[hx - 3, hy - 2], [hx - 2, hy - 6], [hx, hy - 3]], pal[1]); pc.poly([[hx, hy - 3], [hx + 2, hy - 6], [hx + 3, hy - 2]], pal[0]);
    pc.px(hx + 1, hy - 1, o.eye || P.r6);
    if (o.tusk) { pc.px(hx + 4, hy + 3, P.w4); pc.px(hx + 5, hy + 2, P.w4); pc.px(hx + 5, hy + 1, P.w4); }
    if (o.fang) { pc.px(hx + 3, hy + 3, P.w4); pc.px(hx + 5, hy + 3, P.w4); }
    if (o.embers) { pc.px(11, bodyY, P.r5); pc.px(15, bodyY - 2, P.r6); pc.px(17, bodyY + 1, P.r5); pc.px(13, bodyY + 2, P.r4); }
    if (o.frost) { pc.px(10, bodyY - bry, P.w4); pc.px(14, bodyY - bry - 1, P.w4); pc.px(18, bodyY - bry, P.w4); pc.px(12, bodyY - bry - 1, P.b6); }
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 15, 20);
}

function bat(pal, o = {}) {
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(24, 18);
    const wy = [-5, -1, 4, -1][f];
    const by = 8 + (f === 2 ? -1 : 0);
    pc.poly([[12, by], [5, by + wy - 1], [1, by + wy + 2], [4, by + wy + 3], [6, by + wy + 2], [8, by + wy + 4], [10, by + 2]], pal[1]);
    pc.poly([[12, by], [19, by + wy - 1], [23, by + wy + 2], [20, by + wy + 3], [18, by + wy + 2], [16, by + wy + 4], [14, by + 2]], pal[0]);
    pc.ball(12, by, 3.2, 3.2, pal[0], pal[1], pal[2]);
    pc.px(9, by - 4, pal[1]); pc.px(10, by - 3, pal[1]); pc.px(14, by - 4, pal[0]); pc.px(13, by - 3, pal[0]);
    pc.px(11, by - 1, o.eye || P.r5); pc.px(13, by - 1, o.eye || P.r5); pc.px(12, by + 2, P.w4);
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 12, 16, { meta: { fly: 9 } });
}

function spider(pal, o = {}) {
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(26, 18);
    const k = f % 2;
    const legs = [[-4, -2], [-2, -6], [3, -6], [6, -3]];
    legs.forEach(([dx, kn], i) => {
      const fx = 12 + dx * 2.2 + ((i + k) % 2 ? 1 : -1), ky = 9 + kn + ((i + k) % 2 ? -1 : 0);
      pc.line(12, 10, 12 + dx * 1.4, ky, pal[0]); pc.line(12 + dx * 1.4, ky, fx, 15, pal[0]);
    });
    pc.ball(9, 9, 5.5, 4.5, pal[0], pal[1], pal[2]);
    if (o.mark) { pc.px(8, 8, o.mark); pc.px(9, 9, o.mark); pc.px(8, 10, o.mark); pc.px(10, 8, o.mark); }
    pc.ball(16, 10, 3.2, 2.8, pal[0], pal[1], pal[2]);
    pc.px(17, 9, o.eye || P.r4); pc.px(18, 10, o.eye || P.r4); pc.px(16, 9, o.eye || P.r4);
    pc.px(19, 12, P.w3); pc.px(17, 13, P.w3);
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 12, 15);
}

function shroom(pal, o = {}) {
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(20, 22);
    const b = f % 2;
    const stem = o.stem || P.s4;
    pc.rect(7, 11 + b, 6, 7 - b, stem); pc.vline(12, 11 + b, 7 - b, darken(stem, 0.2));
    pc.rect(f === 0 ? 6 : 7, 18, 2, 2, darken(stem, 0.3)); pc.rect(f === 2 ? 12 : 11, 18, 2, 2, darken(stem, 0.35));
    pc.px(8, 13 + b, P.ink); pc.px(8, 14 + b, P.ink); pc.px(11, 13 + b, P.ink); pc.px(11, 14 + b, P.ink); pc.hline(9, 16 + b, 2, darken(stem, 0.4));
    // cap
    for (let y = 0; y <= 8; y++) { const w = Math.round(9 * Math.sin(Math.PI * 0.5 * (y + 1) / 9)); for (let x = -w; x <= w; x++) pc.px(10 + x, 2 + y + b, x < -w * 0.4 && y < 6 ? pal[2] : x > w * 0.5 || y === 8 ? pal[0] : pal[1]); }
    for (const [x, y] of [[6, 5], [11, 4], [14, 7], [8, 8], [4, 8]]) { pc.px(x, y + b, o.spot || P.w4); if (x % 2) pc.px(x + 1, y + b, o.spot || P.w4); }
    if (o.sprout) { pc.vline(10, 0 + b, 2, P.g4); pc.px(11, 0 + b, P.g5); pc.px(9, 1 + b, P.g5); }
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 10, 20);
}

function crab(pal, o = {}) {
  const sz = o.size || 1;
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const W = Math.round(28 * sz), H = Math.round(20 * sz);
    const pc = new PC(W, H);
    const S = (v) => v * sz;
    const k = f % 2;
    for (let i = 0; i < 3; i++) {
      const ly = S(11 + i * 1.5);
      pc.line(S(8), ly, S(3 - i * 0.5) + ((i + k) % 2), S(16), pal[0]); pc.line(S(20), ly, S(25 + i * 0.5) - ((i + k) % 2), S(16), pal[0]);
      if (sz > 1.5) { pc.line(S(8) + 1, ly, S(3 - i * 0.5) + ((i + k) % 2) + 1, S(16), pal[1]); pc.line(S(20) - 1, ly, S(25 + i * 0.5) - ((i + k) % 2) - 1, S(16), pal[1]); }
    }
    pc.ball(S(14), S(11), S(8), S(5), pal[0], pal[1], pal[2]);
    pc.hline(S(7), S(13), S(14), pal[0]);
    // eyes
    pc.vline(S(11), S(4), S(3), pal[1]); pc.vline(S(17), S(4), S(3), pal[1]);
    pc.rect(S(11) - (sz > 1.5 ? 1 : 0), S(3), Math.max(1, S(1)), Math.max(1, S(1)), o.eye || P.ink); pc.rect(S(17), S(3), Math.max(1, S(1)), Math.max(1, S(1)), o.eye || P.ink);
    // claws
    const cy = S(8 - (f === 1 ? 2 : 0)), cy2 = S(8 - (f === 3 ? 2 : 0));
    pc.ball(S(4), cy, S(3.3), S(3), pal[0], pal[1], pal[2]); pc.ball(S(24), cy2, S(3.3), S(3), pal[0], pal[1], pal[2]);
    pc.line(S(2), cy - S(1), S(5), cy - S(3), P.ink); pc.line(S(26), cy2 - S(1), S(23), cy2 - S(3), P.ink);
    if (o.barnacle) for (const [x, y] of [[10, 9], [15, 8], [18, 11], [12, 12]]) { pc.rect(S(x), S(y), 2, 2, o.barnacle); pc.px(S(x), S(y), lighten(o.barnacle, 0.4)); }
    if (o.spikes) for (let x = 9; x <= 19; x += 2.5) { pc.vline(S(x), S(4.5), S(2), o.spikes); }
    if (o.lure) { pc.line(S(14), S(6), S(14), S(1), pal[1]); pc.rect(S(13.4), S(0), S(1.2), S(1.2), o.lure); }
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, Math.round(14 * sz), Math.round(17 * sz));
}

function wisp(pal) {
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(14, 20);
    const cy = 12;
    for (let y = 0; y < 9; y++) { const w = Math.max(0, 3 - y * 0.35); const off = Math.sin(f * 1.6 + y * 0.8) * (y * 0.25); for (let x = -w; x <= w; x++) pc.px(7 + x + off, cy - 3 - y, y > 5 ? pal[0] : pal[1]); }
    pc.ball(7, cy, 4.2, 4.2, pal[0], pal[1], pal[2]);
    pc.ball(7, cy, 2.2, 2.2, pal[2], P.w4, P.w4);
    pc.px(6, cy, P.ink); pc.px(9, cy, P.ink);
    pc.outline(darken(pal[0], 0.45));
    fr.push(pc);
  }
  return monSet(fr, 7, 18, { meta: { fly: 5, glow: pal[1] } });
}

function golem(pal, o = {}) {
  const fr = [];
  const acc = o.accent || P.r6;
  for (let f = 0; f < 4; f++) {
    const pc = new PC(32, 34);
    const b = f % 2, sw = [0, 1, 0, -1][f];
    // legs
    pc.rect(9, 24, 5, 6 - (f === 1 ? 1 : 0), pal[0]); pc.rect(18, 24, 5, 6 - (f === 3 ? 1 : 0), pal[0]);
    pc.hline(9, 29 - (f === 1 ? 1 : 0), 5, pal[1]); pc.hline(18, 29 - (f === 3 ? 1 : 0), 5, pal[1]);
    // arms
    pc.rect(2, 10 + b + sw, 6, 13, pal[1]); pc.rect(2, 10 + b + sw, 2, 13, pal[2]); pc.rect(2, 21 + b + sw, 6, 4, pal[0]);
    pc.rect(24, 10 + b - sw, 6, 13, pal[0]); pc.rect(24, 21 + b - sw, 6, 4, darken(pal[0], 0.2));
    // torso
    pc.poly([[7, 8 + b], [25, 8 + b], [23, 25], [9, 25]], pal[1]);
    pc.poly([[7, 8 + b], [12, 8 + b], [12, 25], [9, 25]], pal[2]); pc.poly([[20, 8 + b], [25, 8 + b], [23, 25], [20, 25]], pal[0]);
    pc.rect(14, 13 + b, 4, 5, darken(pal[0], 0.4)); pc.rect(15, 14 + b, 2, 3, acc); pc.px(15, 14 + b, lighten(acc, 0.5));
    pc.line(9, 20, 13, 22, pal[0]); pc.line(19, 10 + b, 22, 14 + b, darken(pal[0], 0.2));
    // head
    pc.rect(12, 2 + b, 8, 6, pal[1]); pc.rect(12, 2 + b, 2, 6, pal[2]); pc.rect(18, 2 + b, 2, 6, pal[0]);
    pc.hline(14, 5 + b, 5, P.ink); pc.px(15, 5 + b, acc); pc.px(17, 5 + b, acc);
    if (o.moss) { pc.px(8, 8 + b, o.moss); pc.px(9, 9 + b, o.moss); pc.px(13, 2 + b, o.moss); pc.px(24, 9 + b, o.moss); pc.px(3, 10 + b + sw, o.moss); pc.px(4, 11 + b + sw, o.moss); }
    if (o.spikes) { for (const [x, y] of [[5, 9], [8, 6], [23, 6], [27, 9]]) pc.poly([[x - 1, y + b + 1], [x, y + b - 4], [x + 2, y + b + 1]], o.spikes); }
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 16, 31);
}

function wraith(pal, o = {}) {
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(22, 28);
    const b = [0, 1, 0, -1][f];
    // cloak
    for (let y = 9; y <= 24; y++) {
      const t = (y - 9) / 15; const w = 4 + t * 3.5;
      for (let x = -w; x <= w; x++) {
        if (y > 20 && ((Math.round(x + 20) + f + (y - 21)) % 3 === 0)) continue;
        pc.px(11 + x + Math.sin(f * 1.57 + y * 0.4) * t, y + b, x > w * 0.4 ? pal[0] : x < -w * 0.5 ? pal[2] : pal[1]);
      }
    }
    // arms
    pc.line(15, 13 + b, 19, 15 + b + (f % 2), pal[1]); pc.px(20, 15 + b + (f % 2), o.claw || P.w2); pc.px(20, 16 + b + (f % 2), o.claw || P.w2);
    pc.line(7, 13 + b, 4, 16 + b - (f % 2), pal[2]); pc.px(3, 17 + b - (f % 2), o.claw || P.w2);
    // hood
    pc.ball(11, 6 + b, 5.2, 5.2, pal[0], pal[1], pal[2]);
    pc.ellipse(12, 7 + b, 3, 3.2, P.black);
    pc.px(11, 6 + b, o.eye || P.b6); pc.px(14, 6 + b, o.eye || P.b6);
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 11, 26, { meta: { fly: 2 } });
}

function tick(pal, o = {}) {
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(14, 12);
    const k = f % 2;
    for (let i = 0; i < 3; i++) { pc.px(3 + i * 3 + ((i + k) % 2), 9, pal[0]); pc.px(3 + i * 3, 8, pal[0]); }
    pc.ball(7, 5.5, 5, 3.5, pal[0], pal[1], pal[2]);
    const g = o.glow || [P.r4, P.r6, P.r7];
    pc.ball(5, 5.5, 2.6, 2.2, g[0], g[f % 2 ? 1 : 0], g[f % 2 ? 2 : 1]);
    pc.px(10, 5, P.r7); pc.px(11, 6, P.ink);
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 7, 10);
}

function treant(pal, leaf, o = {}) {
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(32, 40);
    const sw = [0, 1, 0, -1][f];
    // roots
    pc.rect(10, 31, 3, 5 - (f === 1 ? 1 : 0), pal[0]); pc.rect(15, 32, 3, 4, pal[0]); pc.rect(20, 31, 3, 5 - (f === 3 ? 1 : 0), pal[0]);
    pc.px(8, 35, pal[0]); pc.px(9, 35, pal[0]); pc.px(23, 35, pal[0]); pc.px(24, 35, pal[0]);
    // trunk
    pc.poly([[10, 14], [22, 14], [23, 33], [9, 33]], pal[1]); pc.poly([[10, 14], [13, 14], [12, 33], [9, 33]], pal[2]); pc.poly([[19, 14], [22, 14], [23, 33], [20, 33]], pal[0]);
    for (const [x, y, l] of [[14, 26, 4], [17, 28, 3], [15, 16, 2]]) pc.vline(x, y, l, pal[0]);
    // arms
    pc.thickLine(10, 18, 4, 22 + sw, pal[1], 2); pc.thickLine(4, 22 + sw, 2, 28 + sw, pal[1], 2); pc.px(1, 29 + sw, pal[2]); pc.px(4, 30 + sw, pal[2]);
    pc.thickLine(22, 18, 27, 21 - sw, pal[0], 2); pc.thickLine(27, 21 - sw, 29, 27 - sw, pal[0], 2); pc.px(30, 29 - sw, pal[1]); pc.px(28, 30 - sw, pal[1]);
    // face
    const eye = o.eye || P.r6;
    pc.rect(12, 19, 2, 2, eye); pc.rect(18, 19, 2, 2, eye); pc.px(12, 19, P.r7); pc.px(18, 19, P.r7);
    pc.hline(13, 24, 6, P.ink); pc.px(14, 25, P.ink); pc.px(17, 25, P.ink); pc.px(13, 23, P.ink); pc.px(18, 23, P.ink);
    // crown
    pc.ball(16 + sw * 0.5, 8, 11, 7, leaf[0], leaf[1], leaf[2]); pc.ball(9, 11, 5, 4, leaf[0], leaf[1], leaf[2]); pc.ball(23, 11, 5, 4, leaf[0], leaf[1], leaf[2]);
    for (const [x, y] of [[10, 5], [15, 3], [21, 6], [13, 9], [24, 10], [7, 11]]) pc.px(x, y, leaf[3] || leaf[2]);
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 16, 37);
}

// ---- bosses ------------------------------------------------------------------------------------
function thornmother() {
  const fr = [];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(72, 70);
    const sw = [0, 1, 0, -1][f], open = [0, 1, 2, 1][f];
    const leaf = ['#1f4a2c', '#2f6e3a', '#4f9a48'];
    // ground leaves
    for (const [x, y, rx, ry] of [[14, 58, 12, 5], [58, 58, 12, 5], [36, 62, 16, 5], [24, 54, 10, 5], [48, 54, 10, 5]]) pc.ball(x, y, rx, ry, leaf[0], leaf[1], leaf[2]);
    // vines
    for (const side of [-1, 1]) {
      let x = 36 + side * 16, y = 54;
      for (let i = 0; i < 26; i++) {
        y -= 1.5; x += side * Math.sin(i * 0.28 + f * 0.6) * 1.6 + side * 0.45;
        pc.rect(x - 1, y, 3, 2, i % 6 === 0 ? leaf[0] : leaf[1]);
        if (i % 5 === 2) { pc.px(x + side * 3, y - 1, P.r3); pc.px(x + side * 2, y, P.r2); }
      }
      pc.ball(x, y - 2, 4, 4, P.r1, P.r3, P.r5); pc.px(x, y - 2, P.r7);
    }
    // bulb
    pc.ball(36 + sw, 38, 18, 16, '#5c1d3a', '#a02c52', '#d85a7a');
    for (let i = -2; i <= 2; i++) pc.line(36 + sw + i * 6, 23, 36 + sw + i * 8, 52, '#7a2444');
    // maw
    const mh = 4 + open * 2;
    pc.ellipse(36 + sw, 40, 9, mh, P.black);
    pc.ellipse(36 + sw, 40, 5, Math.max(1, mh - 2), '#f8c96a55');
    for (let x = -8; x <= 8; x += 3) { pc.px(36 + sw + x, 40 - mh + 1 + Math.abs(x) / 4, P.w4); pc.px(36 + sw + x + 1, 40 + mh - 1 - Math.abs(x) / 4, P.w4); pc.px(36 + sw + x, 40 - mh + 2 + Math.abs(x) / 4, P.s4); }
    // eyes
    for (const [x, y] of [[26, 30], [46, 30], [30, 26], [42, 26], [36, 24]]) { pc.rect(x + sw, y, 2, 2, P.r6); pc.px(x + sw, y, P.r7); }
    // crown petals
    for (const [x, tip] of [[22, 12], [29, 7], [36, 4], [43, 7], [50, 12]]) pc.poly([[x + sw - 3, 24], [x + sw + sw, tip], [x + sw + 3, 24]], x === 36 ? '#e56b8f' : '#c4427a');
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 36, 62);
}

function warden() {
  const fr = [];
  const pal = [P.b3, P.b4, P.b6];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(60, 70);
    const b = f % 2, sw = [0, 2, 0, -2][f];
    // legs
    pc.rect(17, 50, 10, 14 - (f === 1 ? 2 : 0), pal[0]); pc.rect(33, 50, 10, 14 - (f === 3 ? 2 : 0), darken(pal[0], 0.15));
    pc.rect(17, 60 - (f === 1 ? 2 : 0), 10, 4, P.b2); pc.rect(33, 60 - (f === 3 ? 2 : 0), 10, 4, P.b1);
    // arms
    pc.rect(3, 20 + b + sw, 11, 26, pal[1]); pc.rect(3, 20 + b + sw, 4, 26, pal[2]); pc.rect(2, 42 + b + sw, 13, 9, pal[0]); pc.rect(2, 42 + b + sw, 4, 9, pal[1]);
    pc.rect(46, 20 + b - sw, 11, 26, pal[0]); pc.rect(45, 42 + b - sw, 13, 9, P.b2);
    // torso
    pc.poly([[13, 16 + b], [47, 16 + b], [43, 52], [17, 52]], pal[1]);
    pc.poly([[13, 16 + b], [22, 16 + b], [22, 52], [17, 52]], pal[2]); pc.poly([[38, 16 + b], [47, 16 + b], [43, 52], [38, 52]], pal[0]);
    // core
    pc.ellipse(30, 32 + b, 6, 7, P.b1); pc.ball(30, 32 + b, 4, 5, P.b4, P.b6, P.w4); pc.px(29, 30 + b, P.w4);
    pc.line(18, 44, 26, 48, pal[0]); pc.line(36, 20 + b, 42, 28 + b, P.b2); pc.line(20, 22 + b, 16, 30 + b, P.b6);
    // shoulder crystals
    for (const [x, y, h] of [[6, 20, 10], [12, 17, 13], [48, 17, 13], [54, 20, 10]]) { pc.poly([[x - 3, y + b + (x < 30 ? sw : -sw)], [x, y - h + b + (x < 30 ? sw : -sw)], [x + 3, y + b + (x < 30 ? sw : -sw)]], P.b5); pc.vline(x - 1, y - h + 4 + b + (x < 30 ? sw : -sw), h - 5, P.w4); }
    // head + crown
    pc.rect(23, 5 + b, 14, 12, pal[1]); pc.rect(23, 5 + b, 4, 12, pal[2]); pc.rect(33, 5 + b, 4, 12, pal[0]);
    pc.rect(26, 10 + b, 9, 3, P.black); pc.rect(27, 11 + b, 2, 1, P.w4); pc.rect(32, 11 + b, 2, 1, P.w4);
    for (const [x, h] of [[24, 5], [28, 8], [32, 6], [36, 4]]) pc.poly([[x - 2, 5 + b], [x, 5 - h + b], [x + 2, 5 + b]], P.b6);
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 30, 64);
}

function lanternKing(phase2) {
  const fr = [];
  const robe = phase2 ? [P.p1, '#32184e', P.p3] : ['#1c1626', '#2e2438', '#463a56'];
  const flame = phase2 ? [P.p4, P.p6, P.w4] : [P.r5, P.r6, P.r7];
  for (let f = 0; f < 4; f++) {
    const pc = new PC(48, 66);
    const b = [0, 1, 0, -1][f];
    // robe
    for (let y = 22; y <= 60; y++) {
      const t = (y - 22) / 38; const w = 8 + t * 9;
      for (let x = -w; x <= w; x++) {
        if (y > 55 && ((Math.round(x + 40) + f * 2 + (y - 56)) % 4 === 0)) continue;
        pc.px(24 + x + Math.sin(f * 1.57 + y * 0.3) * t * 1.5, y + b, x > w * 0.45 ? robe[0] : x < -w * 0.55 ? robe[2] : robe[1]);
      }
    }
    pc.vline(24, 24 + b, 32, P.gold); pc.vline(23, 26 + b, 28, darken(P.gold, 0.4));
    for (let y = 30; y < 54; y += 6) pc.px(25, y + b, P.gold);
    // pauldrons
    pc.ball(13, 22 + b, 6, 4, P.stone1, P.stone2, P.stone4); pc.ball(35, 22 + b, 6, 4, P.black, P.stone1, P.stone3);
    pc.poly([[9, 20 + b], [10, 14 + b], [13, 19 + b]], P.stone3); pc.poly([[35, 19 + b], [38, 14 + b], [39, 20 + b]], P.stone2);
    // arm w/ greatblade (left side of sprite)
    pc.rect(8, 24 + b, 4, 12, robe[2]); pc.rect(7, 35 + b, 4, 3, P.stone4);
    pc.rect(8, 4 + b, 3, 32, P.stone4); pc.vline(8, 4 + b, 32, P.w4); pc.vline(10, 6 + b, 30, P.stone2); pc.px(9, 2 + b, P.stone4); pc.px(9, 3 + b, P.stone4);
    pc.rect(5, 36 + b, 9, 2, P.gold); pc.rect(8, 38 + b, 3, 5, P.wood2);
    // other arm raised w/ orb
    pc.rect(36, 24 + b, 4, 8, robe[0]); pc.rect(38, 18 + b - (f % 2), 4, 8, robe[1]); pc.rect(39, 15 + b - (f % 2), 3, 3, P.stone3);
    pc.ball(41, 10 + b - (f % 2), 3.5, 3.5, flame[0], flame[1], flame[2]);
    // lantern-cage head
    pc.rect(18, 6 + b, 12, 14, P.stone1); pc.rect(19, 7 + b, 10, 12, P.black);
    for (let y = 0; y < 9; y++) { const w = 3.5 * Math.sin(Math.PI * (0.2 + 0.8 * (1 - y / 9))) * (0.85 + 0.15 * Math.sin(f * 2 + y)); for (let x = -w; x <= w; x++) pc.px(24 + x + Math.sin(f * 2.1 + y * 0.5) * (y / 9), 17 - y + b, Math.abs(x) / w > 0.6 ? flame[0] : y < 4 ? flame[2] : flame[1]); }
    pc.vline(21, 7 + b, 12, P.stone2); pc.vline(24, 7 + b, 3, P.stone2); pc.vline(27, 7 + b, 12, P.stone1);
    pc.hline(18, 12 + b, 12, P.stone2);
    pc.rect(17, 19 + b, 14, 2, P.stone3); pc.rect(17, 5 + b, 14, 2, P.stone3);
    // crown
    for (const [x, h] of [[18, 4], [22, 6], [26, 6], [30, 4]]) pc.poly([[x - 1, 5 + b], [x, 5 - h + b], [x + 2, 5 + b]], P.gold);
    pc.px(24, 1 + b, P.r3);
    pc.outline();
    fr.push(pc);
  }
  return monSet(fr, 24, 62, { meta: { fly: 2 } });
}

// ---- weapons (drawn pointing up; pivot at the grip) -------------------------------------------
function weaponSprites() {
  const W = {};
  const mk = (w, h, px, py, fn) => { const pc = new PC(w, h); fn(pc); pc.outline(); return sprite(pc, px, py); };
  W.sword = mk(7, 17, 3, 14, (pc) => { pc.rect(2, 1, 3, 11, P.stone4); pc.vline(2, 1, 11, P.w4); pc.vline(4, 2, 10, P.stone3); pc.px(3, 0, P.stone4); pc.rect(1, 12, 5, 1, P.gold); pc.vline(3, 13, 3, P.wood2); pc.px(3, 16, P.gold); });
  W.axe = mk(11, 17, 4, 14, (pc) => { pc.vline(4, 1, 15, P.wood3); pc.vline(5, 1, 15, P.wood2); pc.poly([[5, 1], [10, 0], [11, 5], [10, 9], [5, 7]], P.stone4); pc.vline(10, 1, 8, P.w4); pc.poly([[4, 2], [1, 1], [1, 6], [4, 6]], P.stone3); });
  W.greatsword = mk(9, 22, 4, 18, (pc) => { pc.rect(2, 2, 5, 14, P.stone4); pc.vline(2, 2, 14, P.w4); pc.vline(6, 3, 13, P.stone2); pc.vline(4, 3, 12, P.stone3); pc.rect(3, 0, 3, 2, P.stone4); pc.rect(0, 16, 9, 1, P.gold); pc.vline(4, 17, 4, P.wood1); pc.px(4, 21, P.r3); });
  W.dagger = mk(5, 11, 2, 9, (pc) => { pc.rect(1, 1, 3, 6, P.stone5); pc.vline(1, 1, 6, P.w4); pc.px(2, 0, P.stone5); pc.hline(0, 7, 5, P.stone2); pc.vline(2, 8, 3, P.wood1); });
  W.bow = mk(9, 19, 2, 10, (pc) => { for (let y = 0; y < 19; y++) { const x = 2 + Math.round(Math.sin((y / 18) * Math.PI) * 5); pc.px(x, y, P.wood4); pc.px(x + 1, y, P.wood2); } pc.vline(2, 0, 19, P.s4 + 'aa'); });
  W.staff = mk(7, 23, 3, 16, (pc) => { pc.vline(3, 5, 18, P.wood3); pc.vline(4, 6, 16, P.wood1); pc.ball(3.5, 3, 3, 3, P.p3, P.p5, P.p6); pc.px(1, 5, P.gold); pc.px(5, 5, P.gold); pc.px(3, 6, P.gold); });
  W.staffFire = mk(7, 23, 3, 16, (pc) => { pc.vline(3, 5, 18, P.wood2); pc.vline(4, 6, 16, P.wood1); pc.ball(3.5, 3, 3, 3, P.r3, P.r5, P.r7); pc.px(1, 5, P.gold); pc.px(5, 5, P.gold); pc.px(3, 6, P.gold); });
  W.spear = mk(5, 25, 2, 16, (pc) => { pc.vline(2, 5, 20, P.wood3); pc.poly([[2, 0], [5, 5], [2, 7], [0, 5]], P.stone4); pc.px(2, 1, P.w4); pc.px(1, 7, P.r3); pc.px(3, 7, P.r3); });
  W.hammer = mk(11, 19, 5, 15, (pc) => { pc.vline(5, 5, 14, P.wood3); pc.rect(1, 0, 9, 6, P.stone3); pc.rect(1, 0, 9, 1, P.stone5); pc.rect(1, 5, 9, 1, P.stone1); pc.vline(1, 0, 6, P.stone4); });
  W.wand = mk(5, 13, 2, 10, (pc) => { pc.vline(2, 3, 10, P.wood4); pc.rect(1, 0, 3, 3, P.b5); pc.px(2, 1, P.w4); });
  W.club = mk(7, 15, 3, 12, (pc) => { pc.vline(3, 7, 8, P.wood2); pc.ball(3.5, 4, 3, 4, P.wood1, P.wood3, P.wood4); pc.px(1, 3, P.stone4); pc.px(5, 5, P.stone4); });
  return W;
}

export function buildCharSprites() {
  const S = {};
  const H = S.human = {};
  // player origins
  H.player_blade = humanoidSet({ tunic: '#b8443c', trim: P.gold, pants: '#4a3a34', boots: P.wood1, hair: '#5a3a2a', cape: '#7a2a30', lantern: P.r6, hat: 'band', hatCol: P.gold });
  H.player_ember = humanoidSet({ tunic: '#6a3fa0', trim: P.gold, robe: '#5a3491', hair: '#e0d0b0', hat: 'hood', hatCol: '#4a2a80', cape: '#4a2a80', lantern: P.r6, belt: P.gold });
  H.player_hunt = humanoidSet({ tunic: '#4f8a4a', trim: P.s4, pants: '#5a4a34', boots: P.wood2, hair: '#3a2a20', hat: 'hood', hatCol: '#2f6a3a', cape: '#2f6a3a', lantern: P.r6 });
  // NPCs
  H.elder = humanoidSet({ tunic: '#7a5aa0', robe: '#6a4a90', hair: P.w3, hairStyle: 'long', beard: P.w3, trim: P.gold, belt: P.gold, skin: P.sk3 });
  H.smith = humanoidSet({ tunic: '#6a5a50', apron: '#4a3a30', pants: '#3a3230', hair: '#2a2220', hairStyle: 'bald', beard: '#8a4a2a', skin: P.sk2, sleeve: P.sk2 });
  H.cook = humanoidSet({ tunic: P.w3, apron: '#c9a873', pants: '#5a4a44', hair: '#a8744a', hat: 'chef', skin: P.sk4, blush: true });
  H.keeper = humanoidSet({ tunic: '#5a8a4a', pants: '#5a4a34', hair: '#c45c32', hairStyle: 'spiky', hat: 'band', hatCol: P.g5, skin: P.sk2, trim: P.s4 });
  H.merchant = humanoidSet({ tunic: '#3a7a8a', robe: '#2f6a7a', hair: '#2a2220', hat: 'wizard', hatCol: '#c4423a', skin: P.sk1, belt: P.gold, trim: P.gold });
  H.fisher = humanoidSet({ tunic: '#4f7fb0', pants: '#6a5a44', hair: P.stone4, hat: 'straw', skin: P.sk2, beard: P.stone4 });
  H.rook = humanoidSet({ tunic: '#8a6a3a', pants: '#3a3230', hair: '#3a2a20', hairStyle: 'spiky', skin: P.sk3, trim: P.r3 });
  H.vex = humanoidSet({ tunic: '#2a2438', pants: '#1c1626', hair: P.r3, hairStyle: 'long', skin: P.sk4, trim: P.gold, cape: '#8f2b33' });
  H.kid = humanoidSet({ tunic: '#e0a03c', pants: '#5a6a8a', hair: '#e0c060', hairStyle: 'spiky', skin: P.sk4, blush: true });
  H.villagerA = humanoidSet({ tunic: '#8a9a5a', pants: '#5a4a34', hair: '#5a3a2a', hairStyle: 'bun', skin: P.sk3 });
  H.villagerB = humanoidSet({ tunic: '#a05a6a', robe: '#8a4a5a', hair: '#2a2220', hairStyle: 'long', skin: P.sk2 });
  H.guard = humanoidSet({ tunic: '#5a6a8a', pants: '#3a3a4a', hat: 'helm', armor: P.stone3, skin: P.sk3, plume: P.r3, shield: '#3a5a9a' });
  H.hermit = humanoidSet({ tunic: '#5e5240', robe: '#4a4032', hair: P.stone3, hairStyle: 'long', beard: P.stone3, hat: 'hood', hatCol: '#3a3528', skin: P.sk2 });
  H.witch = humanoidSet({ tunic: '#33594a', robe: '#2a4a40', hair: '#9be0c8', hairStyle: 'long', hat: 'wizard', hatCol: '#1d4a4a', skin: '#b8d0b0' });
  H.ghost = humanoidSet({ tunic: '#9ac0e0', robe: '#86b0d8', hair: '#c2e6f5', hairStyle: 'long', skin: '#d0e8f5', eyes: '#3470b0' });
  H.scout = humanoidSet({ tunic: '#7a5a3a', pants: '#4a4032', hair: '#8a4a2a', hat: 'hood', hatCol: '#5a4a34', cape: '#5a4a34', skin: P.sk3, pack: true });
  // husks: hollowed lantern-knights
  H.husk = humanoidSet({ tunic: '#3a3448', pants: '#2a2434', boots: '#1c1626', skin: '#5a5468', eyes: P.r6, hat: 'helm', hatCol: '#4a4458', armor: '#4a4458', lantern: P.p4 });
  H.huskArcher = humanoidSet({ tunic: '#3a4438', pants: '#2a2c24', boots: '#1c1c16', skin: '#5a5468', eyes: P.g6, hat: 'hood', hatCol: '#2a3428', cape: '#2a3428', lantern: P.p4 });
  H.huskKnight = humanoidSet({ tunic: '#4a3a3a', pants: '#2a2020', boots: '#1c1414', skin: '#5a5468', eyes: P.r4, hat: 'helm', hatCol: '#6a5a5a', armor: '#7a6a6a', plume: P.p4, shield: '#4a2a3a', lantern: P.p5 });
  H.huskMage = humanoidSet({ tunic: '#2e2450', robe: '#241c40', skin: '#5a5468', eyes: P.p6, hat: 'hood', hatCol: '#1c1430', lantern: P.p5, belt: P.p4 });

  const M = S.mon = {};
  M.slime = slime(['#3f8a3a', '#63b04a', '#a4dc6c']);
  M.slimeBog = slime(['#3a5a4a', '#5a8a6a', '#8ac09a'], { core: '#2a4038' });
  M.slimeEmber = slime([P.r3, P.r5, P.r6], { core: P.r7 });
  M.slimeFrost = slime([P.b3, P.b5, P.b6], { core: P.w4 });
  M.slimeGloam = slime([P.p2, P.p4, P.p5], { core: P.p6 });
  M.slimeBig = slime(['#3f8a3a', '#63b04a', '#a4dc6c'], { size: 1.7, core: P.g2 });
  M.brookling = slime([P.b3, P.b4, P.b6], { fin: P.teal3 });
  M.brooklingEvo = slime([P.b2, P.b4, P.b6], { fin: P.teal4, size: 1.4, core: P.w4 });
  M.gloamling = gloamling([P.p1, P.p3, P.p4]);
  M.gloamDart = gloamling(['#1c2a3a', '#34506a', '#4a7090'], { dart: true, eye: P.g6 });
  M.gloamShaman = gloamling(['#3a1630', '#6a2a5a', '#9a4a8a'], { shaman: true, eye: P.teal4 });
  M.gloamBrute = gloamling([P.p1, '#4a2a7a', P.p4], { brute: true, eye: P.r4 });
  M.wolf = quadruped(['#4a4a5a', '#70707e', '#9a9aa8'], { tail: 'bushy', fang: true, eye: P.r6 });
  M.wolfFrost = quadruped(['#7a96b8', '#aac0da', '#e6eef8'], { tail: 'bushy', fang: true, eye: P.b3, frost: true, tailTip: P.w4 });
  M.hound = quadruped(['#2a2226', '#4a3a3e', '#6a5a5c'], { tail: 'flame', fang: true, eye: P.r6, embers: true });
  M.boar = quadruped(['#5a3a2a', '#7d5236', '#a8744a'], { bulk: 5, leg: 4, tail: 'curl', tusk: true, mane: '#3b2620', eye: P.ink, snout: '#c08a66' });
  M.boarDire = quadruped(['#3a2a30', '#5a4048', '#7a5a60'], { bulk: 5, leg: 4, tail: 'curl', tusk: true, mane: P.r3, eye: P.r5, snout: '#8a5a54' });
  M.cindercub = quadruped(['#b85a2a', '#e58a3f', '#f8c96a'], { bulk: 3.5, leg: 4, tail: 'flame', eye: P.ink, belly: P.r7, snout: P.r7 });
  M.cindercubEvo = quadruped(['#a8402a', '#e56b3f', '#f8b85a'], { bulk: 4.5, leg: 5, tail: 'flame', eye: P.r7, belly: P.r7, snout: P.r7, embers: true, mane: P.r6, fang: true });
  M.bat = bat(['#3a2a4a', '#5a4470', '#7a609a']);
  M.batFrost = bat([P.b2, P.b4, P.b6], { eye: P.w4 });
  M.batAsh = bat([P.a1, P.a3, P.r3], { eye: P.r6 });
  M.spider = spider(['#2a2030', '#4a3a54', '#6a5a78'], { mark: P.r3 });
  M.spiderVenom = spider(['#1f3a2a', '#3a6a3a', '#6aa04a'], { mark: P.g6, eye: P.r6 });
  M.spiderCrypt = spider([P.stone1, P.stone3, P.stone5], { mark: P.p5, eye: P.p6 });
  M.shroom = shroom([P.r2, P.r3, P.r4]);
  M.shroomGloam = shroom([P.p2, P.p4, P.p5], { spot: P.p6, stem: '#c8b8d8' });
  M.mossprout = shroom(['#2f6e3a', '#4f9a48', '#84c85c'], { spot: P.g6, sprout: true, stem: '#f0e8c8' });
  M.mossproutEvo = shroom(['#1f5a3a', '#3f8a48', '#6ac05c'], { spot: P.pink, sprout: true, stem: '#f0e8c8' });
  M.crab = crab(['#8a3a2a', '#c45c3a', '#e58a5a']);
  M.crabMire = crab(['#2f5a52', '#4a8a78', '#7ab8a0'], { barnacle: P.s3 });
  M.crabIce = crab([P.b3, P.b5, P.w3], { spikes: P.w4 });
  M.wisp = wisp([P.teal2, P.teal3, P.teal4]);
  M.wispEmber = wisp([P.r3, P.r5, P.r6]);
  M.wispGloam = wisp([P.p3, P.p4, P.p6]);
  M.wispFrost = wisp([P.b3, P.b5, P.b6]);
  M.golem = golem([P.stone1, P.stone3, P.stone4], { moss: '#3f7d42', accent: P.g6 });
  M.golemIce = golem([P.b3, P.b4, P.b6], { spikes: P.b6, accent: P.w4 });
  M.golemAsh = golem([P.a1, P.a2, P.a4], { accent: P.r5, moss: P.r4 });
  M.golemRift = golem([P.p1, P.p3, P.p4], { spikes: P.p5, accent: P.p6 });
  M.wraith = wraith(['#1c2a3a', '#2f4a5e', '#4a7084']);
  M.wraithGloam = wraith([P.p1, P.p2, P.p4], { eye: P.r6 });
  M.wraithFrost = wraith([P.b2, P.b3, P.b5], { eye: P.w4 });
  M.tick = tick([P.a1, P.a2, P.a4]);
  M.tickGloam = tick([P.p1, P.p2, P.p4], { glow: [P.p4, P.p5, P.p6] });
  M.treant = treant(['#3b2620', '#5a3a2a', '#7d5236'], ['#1f4a2c', '#2f6e3a', '#4f9a48', '#84c85c']);
  M.treantBlight = treant(['#2a2030', '#3f3048', '#5a4868'], [P.p2, P.p3, P.p4, P.p5], { eye: P.p6 });
  M.thornmother = thornmother();
  M.brinemaw = crab(['#1f4a4a', '#2f7a6a', '#5ab08a'], { size: 2.6, barnacle: P.s3, spikes: P.s4, lure: P.r6, eye: P.r6 });
  M.warden = warden();
  M.lanternking = lanternKing(false);
  M.lanternking2 = lanternKing(true);
  S.weapon = weaponSprites();
  return S;
}
