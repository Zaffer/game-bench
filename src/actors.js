// Procedural pixel-art actors (heroes, NPCs, monsters, pets, bosses). Frames are baked and cached.
import { makeCanvas, outline, silhouette, flipH, shade, ellipse, rect, line, poly, px as dot } from './gfx.js';

const cache = new Map();
// returns {c, fl (flash), ax, ay}; mirror: draw flipped
export function actorFrame(kind, pose, frame, back, mirror) {
  const k = kind + '|' + pose + '|' + frame + '|' + (back ? 1 : 0) + '|' + (mirror ? 1 : 0);
  let s = cache.get(k);
  if (s) return s;
  if (mirror) {
    const b = actorFrame(kind, pose, frame, back, false);
    s = { c: flipH(b.c), fl: flipH(b.fl), ax: b.c.width - b.ax, ay: b.ay };
  } else {
    const def = KINDS[kind] || KINDS.thornling;
    const [w, h, ax, ay] = def.size;
    const c = makeCanvas(w, h);
    const x = c.getContext('2d');
    def.draw(x, pose, frame, back, def.P || {}, w, h);
    const o = outline(c, def.ol || '#140c1c');
    s = { c: o, fl: silhouette(o, '#ffffff'), ax, ay };
  }
  cache.set(k, s);
  return s;
}
export const POSE_FRAMES = { idle: 2, walk: 4, atk: 3, cast: 2, hurt: 1, roll: 4, dead: 1, special: 2 };

// ---------------- Humanoid ----------------
function humanoid(P) {
  return (x, pose, f, back) => drawHumanoid(x, pose, f, back, P);
}
function drawHumanoid(x, pose, f, back, P) {
  const cx = 12; let by = 29; // feet baseline
  if (pose === 'dead') {
    // lying body
    rect(x, 4, 24, 16, 5, P.top); rect(x, 4, 24, 16, 2, shade(P.top, 0.15));
    rect(x, 18, 23, 5, 5, P.skin); rect(x, 18, 22, 5, 2, P.hair);
    rect(x, 0, 25, 5, 3, P.pants);
    if (P.cape) rect(x, 6, 28, 12, 1, P.cape);
    return;
  }
  if (pose === 'roll') {
    const a = f * Math.PI / 2;
    ellipse(x, cx, 22, 7, 6, P.cape || P.top);
    ellipse(x, cx + Math.cos(a) * 3, 21 + Math.sin(a) * 3, 3, 3, P.hair);
    ellipse(x, cx - Math.cos(a) * 3, 23 - Math.sin(a) * 3, 2.5, 2, P.boots);
    line(x, cx - 6, 22, cx + 6, 22, shade(P.cape || P.top, -0.3));
    return;
  }
  const walk = pose === 'walk';
  const bob = (walk && (f === 1 || f === 3)) || (pose === 'idle' && f === 1) ? 1 : 0;
  const lean = pose === 'atk' ? (f === 0 ? -1 : f === 1 ? 1 : 0) : pose === 'hurt' ? -1 : 0;
  // legs
  const lA = walk ? [0, -2, 0, 1][f] : 0, lB = walk ? [0, 1, 0, -2][f] : 0;
  const legTop = by - 7;
  if (!P.robe) {
    rect(x, cx - 4, legTop, 3, 6 + Math.min(0, lA), P.pants); rect(x, cx + 1, legTop, 3, 6 + Math.min(0, lB), P.pants);
    rect(x, cx - 4, by - 2 + Math.min(0, lA), 3, 2, P.boots); rect(x, cx + 1, by - 2 + Math.min(0, lB), 3, 2, P.boots);
    if (walk && lA > 0) rect(x, cx - 5, by - 1, 1, 1, P.boots);
    if (walk && lB > 0) rect(x, cx + 4, by - 1, 1, 1, P.boots);
  } else {
    const sw = walk ? [0, 1, 0, -1][f] : 0;
    poly(x, [[cx - 4, legTop - 2], [cx + 4, legTop - 2], [cx + 5 + sw, by], [cx - 5 + sw, by]], P.robe);
    poly(x, [[cx - 4, legTop - 2], [cx - 1, legTop - 2], [cx - 2 + sw, by], [cx - 5 + sw, by]], shade(P.robe, 0.15));
    rect(x, cx - 3 + sw, by - 1, 2, 1, P.boots); rect(x, cx + 1 + sw, by - 1, 2, 1, P.boots);
  }
  const ty = legTop - 8 + bob; // torso top
  // cape behind (front view) / full (back view)
  if (P.cape && !back) { rect(x, cx - 5, ty + 1, 10, 9, shade(P.cape, -0.25)); }
  // torso
  rect(x, cx - 4 + lean, ty, 8, 8, P.top);
  rect(x, cx - 4 + lean, ty, 3, 8, shade(P.top, 0.18));
  rect(x, cx + 2 + lean, ty, 2, 8, shade(P.top, -0.18));
  if (P.belt) rect(x, cx - 4 + lean, ty + 6, 8, 1, P.belt);
  if (P.apron && !back) rect(x, cx - 3 + lean, ty + 3, 6, 6, P.apron);
  if (P.trim && !back) { rect(x, cx - 1 + lean, ty, 2, 6, P.trim); }
  if (P.pauldron) { rect(x, cx - 6 + lean, ty, 3, 3, P.pauldron); rect(x, cx + 3 + lean, ty, 3, 3, P.pauldron); rect(x, cx - 6 + lean, ty, 3, 1, shade(P.pauldron, 0.3)); }
  if (P.cape && back) { rect(x, cx - 5, ty, 10, 11, P.cape); rect(x, cx - 5, ty, 3, 11, shade(P.cape, 0.12)); rect(x, cx + 3, ty + 1, 2, 10, shade(P.cape, -0.2)); }
  // head
  const hx = cx - 3 + lean, hy = ty - 7;
  rect(x, hx, hy, 7, 7, P.skin);
  rect(x, hx, hy + 5, 7, 2, shade(P.skin, -0.12));
  if (!back) {
    if (!P.helm || P.helmOpen) { dot(x, hx + 3, hy + 3, P.eye || '#1a1420'); dot(x, hx + 5, hy + 3, P.eye || '#1a1420'); }
    if (P.beard) { rect(x, hx, hy + 4, 7, 4, P.beard); rect(x, hx + 2, hy + 7, 3, 2, P.beard); dot(x, hx + 3, hy + 5, shade(P.beard, -0.3)); }
    if (P.mask) rect(x, hx + 1, hy + 4, 6, 3, P.mask);
  }
  // hair / helm
  if (P.helm) {
    rect(x, hx - 1, hy - 1, 9, 5, P.helm); rect(x, hx - 1, hy - 1, 9, 1, shade(P.helm, 0.3));
    if (!back) { rect(x, hx - 1, hy + 2, 9, 1, P.helmDark || shade(P.helm, -0.4)); if (P.visor) rect(x, hx + 2, hy + 3, 5, 1, P.visor); }
    else rect(x, hx - 1, hy + 2, 9, 5, P.helm);
    if (P.plume) { rect(x, hx + 2, hy - 4, 3, 3, P.plume); rect(x, hx + 4, hy - 3, 3, 2, shade(P.plume, -0.2)); }
  } else if (P.hood) {
    rect(x, hx - 1, hy - 2, 9, 5, P.hood); rect(x, hx - 1, hy - 2, 2, 9, P.hood); rect(x, hx + 6, hy - 2, 2, 9, shade(P.hood, -0.2));
    if (back) rect(x, hx - 1, hy - 2, 9, 9, P.hood);
    else rect(x, hx + 1, hy + 2, 5, 1, shade(P.skin, -0.35));
  } else {
    const hs = P.hairStyle || 0;
    rect(x, hx - 1, hy - 1, 9, 3, P.hair); rect(x, hx - 1, hy + 2, 1, 3, P.hair);
    if (back) rect(x, hx - 1, hy - 1, 9, 7 + (hs === 1 ? 3 : 0), P.hair);
    else { rect(x, hx + 7, hy + 1, 1, 3, P.hair); rect(x, hx, hy + 2, 2, 1, P.hair); }
    if (hs === 1 && !back) { rect(x, hx - 1, hy + 2, 2, 7, P.hair); }
    if (hs === 2) { rect(x, hx + 1, hy - 3, 5, 2, P.hair); }
    rect(x, hx, hy - 1, 5, 1, shade(P.hair, 0.25));
  }
  if (P.hat) { rect(x, hx - 3, hy - 1, 13, 2, P.hat); rect(x, hx, hy - 4, 7, 3, P.hat); rect(x, hx, hy - 2, 7, 1, shade(P.hat, -0.3)); }
  if (P.horns) { rect(x, hx - 2, hy - 3, 2, 3, P.horns); rect(x, hx + 7, hy - 3, 2, 3, P.horns); }
  // arms + weapon
  const armCol = P.sleeve || P.top;
  let aL = 0, aR = 0; // vertical swing offsets
  if (walk) { aL = [0, 1, 0, -1][f]; aR = -aL; }
  const shoulderY = ty + 1;
  // left arm (screen-left)
  rect(x, cx - 6 + lean, shoulderY + aL, 2, 6, armCol); rect(x, cx - 6 + lean, shoulderY + 5 + aL, 2, 2, P.skin);
  if (P.shield && !back) { rect(x, cx - 8 + lean, shoulderY + 2, 4, 6, P.shield); rect(x, cx - 8 + lean, shoulderY + 2, 4, 1, shade(P.shield, 0.3)); dot(x, cx - 6 + lean, shoulderY + 4, P.shieldBoss || '#e0c060'); }
  // right arm + weapon by pose
  const W = P.weapon;
  let hxr = cx + 4 + lean, hyr = shoulderY + 5 + aR;
  if (pose === 'atk') {
    if (f === 0) { hxr = cx + 3; hyr = shoulderY - 2; }
    else if (f === 1) { hxr = cx + 7; hyr = shoulderY + 4; }
    else { hxr = cx + 6; hyr = shoulderY + 6; }
  } else if (pose === 'cast') { hxr = cx + 5; hyr = shoulderY - 1 - f; }
  line(x, cx + 4 + lean, shoulderY + 1, hxr, hyr, armCol); line(x, cx + 5 + lean, shoulderY + 1, hxr + 1, hyr, armCol);
  rect(x, hxr, hyr, 2, 2, P.skin);
  if (back && P.cape) { /* weapon partially hidden */ }
  if (W === 'sword') {
    const bl = P.blade || '#d8dce8';
    if (pose === 'atk' && f === 0) { line(x, hxr, hyr, hxr - 4, hyr - 9, bl); rect(x, hxr - 1, hyr + 1, 3, 1, P.hilt || '#8a6a2a'); }
    else if (pose === 'atk' && f === 1) { line(x, hxr + 1, hyr + 1, hxr + 10, hyr + 4, bl); line(x, hxr + 1, hyr, hxr + 9, hyr + 3, shade(bl, 0.3)); }
    else { line(x, hxr + 1, hyr + 1, hxr + 3, hyr + 9, bl); rect(x, hxr, hyr + 1, 3, 1, P.hilt || '#8a6a2a'); }
  } else if (W === 'greatsword') {
    const bl = P.blade || '#5a4870';
    if (pose === 'atk' && f === 0) { line(x, hxr, hyr, hxr - 6, hyr - 13, bl); line(x, hxr + 1, hyr, hxr - 5, hyr - 13, bl); }
    else if (pose === 'atk' && f === 1) { line(x, hxr + 1, hyr + 1, hxr + 12, hyr + 6, bl); line(x, hxr + 1, hyr + 2, hxr + 12, hyr + 7, shade(bl, 0.3)); }
    else { line(x, hxr + 1, hyr - 6, hxr + 1, hyr + 8, bl); line(x, hxr + 2, hyr - 6, hxr + 2, hyr + 8, shade(bl, 0.3)); rect(x, hxr - 1, hyr + 1, 5, 1, '#3a2f2c'); }
  } else if (W === 'bow') {
    const bc = P.bowCol || '#8a5e36';
    const bx = pose === 'atk' ? hxr + 2 : hxr + 1;
    line(x, bx, hyr - 6, bx + 2, hyr - 2, bc); line(x, bx + 2, hyr - 2, bx + 2, hyr + 3, bc); line(x, bx + 2, hyr + 3, bx, hyr + 7, bc);
    line(x, bx, hyr - 6, bx - (pose === 'atk' && f === 0 ? 3 : 0), hyr + 1, '#e8e0c8'); line(x, bx - (pose === 'atk' && f === 0 ? 3 : 0), hyr + 1, bx, hyr + 7, '#e8e0c8');
    if (back) rect(x, cx - 2, ty - 2, 3, 8, '#6e4a2a');
  } else if (W === 'staff') {
    const sc = P.staffCol || '#6e4a2a';
    const top = pose === 'cast' ? hyr - 10 : hyr - 8;
    line(x, hxr + 1, top, hxr + 1, hyr + 8, sc);
    ellipse(x, hxr + 1, top - 1, 2, 2, P.gem || '#7ad0ff'); dot(x, hxr, top - 2, '#ffffff');
  } else if (W === 'lantern') {
    line(x, hxr + 1, hyr + 1, hxr + 1, hyr + 3, '#3b3530'); rect(x, hxr - 1, hyr + 3, 4, 4, '#3b3530'); rect(x, hxr, hyr + 4, 2, 2, '#ffd36b');
  } else if (W === 'hammer') {
    line(x, hxr + 1, hyr - 4, hxr + 1, hyr + 6, '#6e4a2a'); rect(x, hxr - 1, hyr - 6, 5, 3, '#6a6a77');
  } else if (W === 'claws') {
    line(x, hxr + 2, hyr + 1, hxr + 5, hyr + 3, '#d8d0e8'); line(x, hxr + 2, hyr + 2, hxr + 5, hyr + 5, '#d8d0e8');
  }
  if (P.lanternHip) { rect(x, cx - 5, ty + 6, 3, 3, '#3b3530'); dot(x, cx - 4, ty + 7, '#ffd36b'); }
  if (P.aura) { for (let i = 0; i < 6; i++) dot(x, 3 + ((i * 7 + f * 5) % 18), 4 + ((i * 11 + f * 3) % 22), P.aura); }
}

// ---------------- Creatures ----------------
const KINDS = {};
function def(name, size, draw, P, extra) { KINDS[name] = Object.assign({ size, draw, P }, extra || {}); }

// Heroes
def('vanguard', [24, 32, 12, 29], humanoid({ skin: '#f0c8a0', hair: '#c45a2a', top: '#6a7a92', pants: '#4a4052', boots: '#3b2f2a', cape: '#a8323e', weapon: 'sword', shield: '#7a5a3a', pauldron: '#9aa4b8', belt: '#5e4027', lanternHip: 1 }));
def('ranger', [24, 32, 12, 29], humanoid({ skin: '#e8b890', hair: '#4a3020', hairStyle: 1, top: '#4c7a3e', pants: '#5a4a38', boots: '#3b2f2a', cape: '#2f5a3a', hood: '#3c6a46', weapon: 'bow', belt: '#6e4a2a', lanternHip: 1 }));
def('arcanist', [24, 32, 12, 29], humanoid({ skin: '#f4d0b0', hair: '#e8e0f0', hairStyle: 1, top: '#4a3a7a', robe: '#3e3168', boots: '#2a2035', trim: '#c9a84a', weapon: 'staff', gem: '#7ad0ff', lanternHip: 1 }));
// alternate colors for co-op/remote players
def('vanguard2', [24, 32, 12, 29], humanoid({ skin: '#c89070', hair: '#2a2020', top: '#7a6a42', pants: '#3a3a4a', boots: '#2a2020', cape: '#2a5a9a', weapon: 'sword', shield: '#4a5a7a', pauldron: '#c0b080', belt: '#3e3027', lanternHip: 1 }));
def('ranger2', [24, 32, 12, 29], humanoid({ skin: '#a87050', hair: '#d8c070', hairStyle: 1, top: '#7a4a3e', pants: '#4a3a30', boots: '#2b201a', cape: '#5a2f3a', hood: '#6a3c46', weapon: 'bow', belt: '#6e4a2a', lanternHip: 1 }));
def('arcanist2', [24, 32, 12, 29], humanoid({ skin: '#8a5a40', hair: '#30283a', hairStyle: 1, top: '#2a5a5a', robe: '#21484a', boots: '#1a2a2a', trim: '#e0e0f0', weapon: 'staff', gem: '#ff9a6a', lanternHip: 1 }));
// NPCs
def('elder', [24, 32, 12, 29], humanoid({ skin: '#e8c0a0', hair: '#e8e8f0', top: '#6a5a8a', robe: '#5a4a7a', boots: '#3b2f2a', beard: '#e8e8f0', weapon: 'lantern' }));
def('smith', [24, 32, 12, 29], humanoid({ skin: '#c8906a', hair: '#3a2a20', top: '#8a4a3a', pants: '#3a3a44', boots: '#2a2020', apron: '#5a4a3a', beard: '#3a2a20', weapon: 'hammer', sleeve: '#c8906a' }));
def('tavern', [24, 32, 12, 29], humanoid({ skin: '#f0c8a0', hair: '#a03a2a', hairStyle: 1, top: '#5a7a4a', robe: '#7a5a3a', boots: '#3b2f2a', apron: '#e8e0d0' }));
def('beastkeeper', [24, 32, 12, 29], humanoid({ skin: '#b07850', hair: '#e0c060', hairStyle: 2, top: '#7a6a3a', pants: '#5a4a38', boots: '#3b2f2a', belt: '#4a3a2a', weapon: 'none' }));
def('farmer', [24, 32, 12, 29], humanoid({ skin: '#f0c8a0', hair: '#8a5a2a', top: '#c8a050', pants: '#4a5a7a', boots: '#4a3a2a', hat: '#e0c870' }));
def('builder', [24, 32, 12, 29], humanoid({ skin: '#d8a070', hair: '#5a3a2a', top: '#a05a2a', pants: '#4a4a52', boots: '#2a2020', beard: '#5a3a2a', helm: '#c8a040', helmOpen: 1, weapon: 'hammer' }));
def('merchant', [24, 32, 12, 29], humanoid({ skin: '#e0b088', hair: '#1a1a1a', top: '#7a3a7a', robe: '#5a2a6a', boots: '#2a2020', hat: '#3a2a5a', trim: '#e0c060' }));
def('villager', [24, 32, 12, 29], humanoid({ skin: '#e8b890', hair: '#6a4a2a', top: '#5a6a8a', pants: '#4a4038', boots: '#3b2f2a' }));
def('villager2', [24, 32, 12, 29], humanoid({ skin: '#c08860', hair: '#2a1a1a', hairStyle: 1, top: '#8a5a6a', robe: '#6a4a5a', boots: '#3b2f2a' }));
def('guard', [24, 32, 12, 29], humanoid({ skin: '#e0b088', hair: '#3a2a20', top: '#5a6272', pants: '#3a3a44', boots: '#2a2020', helm: '#8a92a4', helmOpen: 1, weapon: 'sword', shield: '#a8323e', pauldron: '#8a92a4' }));
def('sera', [24, 32, 12, 29], humanoid({ skin: '#b8b0c8', hair: '#e8e0f0', top: '#2a2238', pants: '#1f1828', boots: '#151018', cape: '#3a1f4a', weapon: 'greatsword', blade: '#7b55a8', pauldron: '#4a3a5a', eye: '#d2b8ff', aura: '#9b7bd0', lanternHip: 1 }), { ol: '#0a0610' });
def('sera_freed', [24, 32, 12, 29], humanoid({ skin: '#f0d0b8', hair: '#e8e0f0', top: '#6a7a92', pants: '#4a4052', boots: '#3b2f2a', cape: '#c9a84a', weapon: 'lantern' }));
// Monster humanoids
def('drowned', [24, 32, 12, 29], humanoid({ skin: '#c8d0b0', hair: '#4a5a3a', top: '#4a5a4a', pants: '#3a4a3a', boots: '#2a3a2a', weapon: 'bow', bowCol: '#5a6a4a', eye: '#7affd0', sleeve: '#c8d0b0' }));
def('cultist', [24, 32, 12, 29], humanoid({ skin: '#d8a888', hair: '#1a1a1a', top: '#7a2a2a', robe: '#5a1a1a', boots: '#2a1a1a', hood: '#4a1a1a', weapon: 'staff', gem: '#ff7a3a', staffCol: '#3a2a2a' }));
def('sentinel', [24, 32, 12, 29], humanoid({ skin: '#2a2238', hair: '#000', top: '#3a3448', pants: '#2a2438', boots: '#1a1622', helm: '#4a4458', visor: '#d2b8ff', weapon: 'sword', blade: '#9b7bd0', shield: '#2a2238', shieldBoss: '#9b7bd0', pauldron: '#5a5468' }));
def('bandit', [24, 32, 12, 29], humanoid({ skin: '#d8a070', hair: '#3a2a1a', top: '#5a4a3a', pants: '#3a3028', boots: '#2a2020', mask: '#3a2a2a', hood: '#4a3a2a', weapon: 'claws' }));

// --- Thornling ---
def('thornling', [20, 22, 10, 19], (x, pose, f, back) => {
  const hop = pose === 'walk' ? [0, -2, -3, -1][f] : pose === 'idle' ? f : 0;
  const atk = pose === 'atk' ? f : -1;
  const by = 19 + hop;
  ellipse(x, 10, by - 4, 5, 4, '#4a7a2a'); ellipse(x, 9, by - 5, 4, 3, '#6a9a3a'); dot(x, 8, by - 6, '#8aba4a');
  // leaves head
  poly(x, [[10, by - 8], [4, by - 14 - (atk === 0 ? 2 : 0)], [8, by - 9]], '#3a6a2a');
  poly(x, [[10, by - 8], [16, by - 13], [12, by - 9]], '#5a8a3a');
  if (!back) { dot(x, 8, by - 5, '#ff4a3a'); dot(x, 11, by - 5, '#ff4a3a'); }
  // thorn arms
  const ext = atk === 1 ? 4 : 0;
  line(x, 5, by - 4, 2 - ext / 2, by - 2, '#2a4a1a'); line(x, 15, by - 4, 18 + ext / 2, by - 3 - ext / 2, '#2a4a1a');
  dot(x, 3, by - 3, '#c8c080'); dot(x, 17, by - 4, '#c8c080');
  if (pose === 'dead') { x.clearRect(0, 0, 20, 22); ellipse(x, 10, 18, 7, 2, '#4a7a2a'); line(x, 4, 18, 16, 17, '#3a6a2a'); }
});
// --- Gloam wolf ---
def('wolf', [32, 24, 16, 20], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 16, 18, 11, 3, '#3a3448'); ellipse(x, 6, 17, 3, 2, '#4a4458'); return; }
  const run = pose === 'walk';
  const lunge = pose === 'atk' ? [-1, 4, 2][f] : 0;
  const b = run ? [0, -1, 0, -1][f] : 0;
  const body = '#4a4458', dark = '#2e2a3a', light = '#6a6478';
  // legs
  const lg = run ? [[2, -1], [-1, 2], [-2, 1], [1, -2]][f] : [0, 0];
  rect(x, 9 + lunge + lg[0], 15, 2, 5, dark); rect(x, 12 + lunge + lg[1], 15, 2, 5, body);
  rect(x, 20 + lunge + lg[1], 15, 2, 5, dark); rect(x, 23 + lunge + lg[0], 15, 2, 5, body);
  // body
  ellipse(x, 16 + lunge, 12 + b, 9, 4, body); ellipse(x, 15 + lunge, 11 + b, 8, 2, light);
  // tail
  line(x, 7 + lunge, 11 + b, 3 + lunge, 7 + b + (run ? f % 2 : 0), dark); line(x, 6 + lunge, 11 + b, 2 + lunge, 8 + b, body);
  // head
  const hx = 25 + lunge;
  ellipse(x, hx, 9 + b, 4, 3, body); rect(x, hx + 2, 10 + b, 4, 2, body);
  poly(x, [[hx - 3, 7 + b], [hx - 2, 2 + b], [hx, 7 + b]], dark); poly(x, [[hx, 7 + b], [hx + 1, 3 + b], [hx + 2, 7 + b]], body);
  if (!back) { dot(x, hx + 1, 8 + b, '#d2b8ff'); dot(x, hx + 3, 8 + b, '#d2b8ff'); }
  if (pose === 'atk' && f === 1) { rect(x, hx + 3, 12 + b, 3, 1, '#e8e0f0'); }
  // gloam wisps on back
  dot(x, 13 + lunge, 7 + b, '#9b7bd0'); dot(x, 18 + lunge, 6 + b, '#7b55a8');
});
// --- Spore puffer ---
def('puffer', [22, 24, 11, 21], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 11, 20, 8, 2, '#8a6a9a'); return; }
  const inflate = pose === 'atk' ? [1, 3, 0][f] : pose === 'idle' ? f : 0;
  rect(x, 9, 14, 4, 6, '#e0d0b0');
  ellipse(x, 11, 10, 7 + inflate, 6 + inflate, '#7a4a8a'); ellipse(x, 10, 9, 6 + inflate, 4 + inflate, '#9a6aaa'); ellipse(x, 8, 7, 2, 1, '#c89ad8');
  for (let i = 0; i < 5; i++) dot(x, 6 + i * 2.5, 8 + (i % 2) * 4, '#e8d0f0');
  if (!back) { dot(x, 9, 11, '#1a1420'); dot(x, 13, 11, '#1a1420'); }
});
// --- Bramble brute ---
def('brute', [40, 42, 20, 38], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 20, 34, 16, 5, '#4a3a2a'); line(x, 6, 33, 34, 35, '#3a6a2a'); return; }
  const slam = pose === 'atk' ? f : -1;
  const b = pose === 'walk' ? (f % 2) : 0;
  const wood = '#5e4027', wl = '#7a5636', moss = '#4a7a2a';
  rect(x, 12, 28 + b, 6, 10 - b, wood); rect(x, 23, 28 - b, 6, 10 + b, wood);
  ellipse(x, 20, 20, 13, 11, wood); ellipse(x, 18, 18, 11, 8, wl);
  ellipse(x, 17, 11, 9, 4, moss); dot(x, 12, 10, '#6a9a3a'); dot(x, 22, 9, '#6a9a3a');
  for (let i = 0; i < 6; i++) { const a = i * 1.1; poly(x, [[20 + Math.cos(a) * 11, 18 + Math.sin(a) * 9], [20 + Math.cos(a) * 15, 16 + Math.sin(a) * 11], [21 + Math.cos(a) * 11, 20 + Math.sin(a) * 9]], '#c8c080'); }
  if (!back) { rect(x, 15, 18, 3, 2, '#ffa030'); rect(x, 22, 18, 3, 2, '#ffa030'); rect(x, 16, 23, 8, 1, '#2a1a10'); }
  // arms
  const ay = slam === 0 ? -8 : slam === 1 ? 10 : 2;
  rect(x, 4, 16 + ay, 6, 12, wood); rect(x, 30, 16 + ay, 6, 12, wood);
  rect(x, 3, 26 + ay, 8, 5, wl); rect(x, 29, 26 + ay, 8, 5, wl);
});
// --- Bog slime ---
function slime(col, col2, col3) {
  return (x, pose, f, back) => {
    if (pose === 'dead') { ellipse(x, 12, 17, 9, 2, col); return; }
    const sq = pose === 'walk' ? [0, 2, 0, -2][f] : pose === 'atk' ? [3, -3, 0][f] : f;
    const w = 8 + sq * 0.6, h = 6 - sq * 0.5;
    ellipse(x, 12, 17 - h, w, h, col); ellipse(x, 11, 16 - h, w - 2, h - 2, col2); ellipse(x, 9, 15 - h * 1.4, 2, 1, col3);
    if (!back) { dot(x, 10, 17 - h, '#1a1420'); dot(x, 14, 17 - h, '#1a1420'); }
    dot(x, 15, 13 - h, col3);
  };
}
def('slime', [24, 22, 12, 19], slime('#3a7a5a', '#5aaa7a', '#bff0d0'));
def('slime_s', [24, 22, 12, 19], slime('#3a6a7a', '#5a9aaa', '#c0e8f0'));
// --- Lurker (croc) ---
def('lurker', [40, 22, 20, 18], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 20, 16, 14, 3, '#3a5a3a'); return; }
  const sub = pose === 'special'; // submerged: just eyes
  if (sub) { rect(x, 26, 14, 6, 2, '#3a5a3a'); dot(x, 27, 13, '#ffe04a'); dot(x, 30, 13, '#ffe04a'); line(x, 14, 16, 34, 16, '#6aa0a0'); return; }
  const open = pose === 'atk' ? [3, 6, 1][f] : 0;
  const w = pose === 'walk' ? f % 2 : 0;
  ellipse(x, 18, 14, 12, 4, '#3a5a3a'); ellipse(x, 17, 13, 10, 2, '#4a7a4a');
  for (let i = 0; i < 5; i++) dot(x, 10 + i * 4, 10, '#2a4a2a');
  line(x, 6, 14, 1, 12 + w, '#3a5a3a'); line(x, 6, 15, 1, 13 + w, '#3a5a3a');
  poly(x, [[28, 12 - open], [39, 13 - open], [29, 15]], '#4a7a4a'); poly(x, [[28, 15], [39, 16 + open / 2], [28, 17]], '#3a5a3a');
  if (open) for (let i = 0; i < 4; i++) dot(x, 30 + i * 2, 14 - open / 2, '#e8e0d0');
  dot(x, 28, 11 - open, '#ffe04a');
  rect(x, 11 + w, 17, 3, 3, '#2a4a2a'); rect(x, 23 - w, 17, 3, 3, '#2a4a2a');
});
// --- Will-o-wisp ---
def('wisp', [20, 28, 10, 25], (x, pose, f, back) => {
  if (pose === 'dead') { dot(x, 10, 24, '#7af0ff'); return; }
  const fl = (f % 2) * 2, by = 12 + (pose === 'idle' ? f : 0);
  ellipse(x, 10, by + 2, 6, 6, '#2a7a9a'); ellipse(x, 10, by + 1, 5, 5, '#4ab0d0'); ellipse(x, 9, by, 3, 3, '#a0f0ff'); dot(x, 8, by - 1, '#ffffff');
  poly(x, [[5, by], [10, by - 9 - fl], [15, by]], '#4ab0d0'); poly(x, [[8, by - 2], [10, by - 7 - fl], [12, by - 2]], '#a0f0ff');
  if (!back) { dot(x, 8, by + 2, '#0a2a3a'); dot(x, 12, by + 2, '#0a2a3a'); }
  for (let i = 0; i < 3; i++) dot(x, 7 + i * 3, by + 9 + ((i + f) % 3) * 2, '#4ab0d0');
}, null, { ol: '#0a2030' });
// --- Ember imp ---
def('imp', [22, 26, 11, 23], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 11, 22, 7, 2, '#8a2a1a'); return; }
  const fl = pose === 'walk' || pose === 'idle' ? f % 2 : 0;
  const by = 23 - 3 - fl;
  // wings
  poly(x, [[8, by - 9], [1, by - 15 + fl * 3], [3, by - 6]], '#5a1a1a'); poly(x, [[14, by - 9], [21, by - 15 + fl * 3], [19, by - 6]], '#7a2a1a');
  rect(x, 8, by - 3, 2, 4, '#8a2a1a'); rect(x, 12, by - 3, 2, 4, '#8a2a1a');
  ellipse(x, 11, by - 6, 4, 4, '#c8402a'); ellipse(x, 10, by - 7, 3, 3, '#e05a3a');
  ellipse(x, 11, by - 12, 4, 3, '#c8402a'); dot(x, 7, by - 15, '#2a1a1a'); dot(x, 15, by - 15, '#2a1a1a'); dot(x, 8, by - 14, '#2a1a1a'); dot(x, 14, by - 14, '#2a1a1a');
  if (!back) { dot(x, 10, by - 12, '#ffe04a'); dot(x, 12, by - 12, '#ffe04a'); }
  if (pose === 'atk' || pose === 'cast') { ellipse(x, 17, by - 8, 2, 2, '#ffc04a'); dot(x, 17, by - 8, '#ffffff'); }
  line(x, 11, by - 2, 9, by + 3, '#8a2a1a');
});
// --- Magma golem ---
def('golem', [40, 44, 20, 40], (x, pose, f, back) => {
  if (pose === 'dead') { for (let i = 0; i < 5; i++) ellipse(x, 8 + i * 6, 36 + (i % 2) * 2, 4, 3, '#3b3236'); return; }
  const a = pose === 'atk' ? f : -1, b = pose === 'walk' ? f % 2 : 0;
  rect(x, 11, 30 - b, 7, 10 + b, '#3b3236'); rect(x, 22, 30 + b - 1, 7, 10 - b + 1, '#3b3236');
  ellipse(x, 20, 21, 12, 10, '#4b4146'); ellipse(x, 18, 19, 10, 8, '#5e5358');
  line(x, 14, 16, 20, 24, '#ff7a2a'); line(x, 20, 24, 24, 18, '#ff7a2a'); line(x, 22, 26, 26, 28, '#ffc04a');
  ellipse(x, 20, 10, 6, 5, '#4b4146'); if (!back) { rect(x, 17, 9, 2, 2, '#ffc04a'); rect(x, 21, 9, 2, 2, '#ffc04a'); }
  const ay = a === 0 ? -9 : a === 1 ? 6 : 0;
  ellipse(x, 6, 22 + ay, 5, 7, '#4b4146'); ellipse(x, 34, 22 + ay, 5, 7, '#4b4146'); dot(x, 6, 24 + ay, '#ff7a2a'); dot(x, 34, 24 + ay, '#ff7a2a');
});
// --- Ash harpy ---
def('harpy', [32, 30, 16, 27], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 16, 26, 10, 2, '#5a4a4a'); return; }
  const flap = (pose === 'atk' ? 1 : f % 2);
  const by = 18 - (pose === 'atk' && f === 1 ? -3 : 0);
  const wy = flap ? -8 : 2;
  poly(x, [[12, by - 6], [0, by - 6 + wy], [4, by + 2]], '#6a5a5a'); poly(x, [[20, by - 6], [32, by - 6 + wy], [28, by + 2]], '#7a6a6a');
  for (let i = 0; i < 3; i++) { dot(x, 2 + i * 3, by - 4 + wy / 2, '#c8402a'); dot(x, 29 - i * 3, by - 4 + wy / 2, '#c8402a'); }
  ellipse(x, 16, by - 2, 4, 6, '#8a7070'); ellipse(x, 16, by - 10, 3, 3, '#d8b8a0'); rect(x, 13, by - 14, 6, 3, '#3a2a2a');
  if (!back) { dot(x, 15, by - 10, '#ff4a3a'); dot(x, 17, by - 10, '#ff4a3a'); }
  line(x, 14, by + 4, 13, by + 8, '#e0a040'); line(x, 18, by + 4, 19, by + 8, '#e0a040');
});
// --- Shade ---
def('shade', [22, 30, 11, 27], (x, pose, f, back) => {
  if (pose === 'dead') return;
  const w = f % 2;
  poly(x, [[11, 4], [18, 14], [16, 27], [13, 24 + w], [10, 27], [7, 24 - w], [5, 27], [4, 14]], '#2a1f38');
  poly(x, [[11, 4], [11, 26], [7, 24 - w], [5, 27], [4, 14]], '#3a2c4c');
  if (!back) { rect(x, 8, 10, 2, 1, '#d2b8ff'); rect(x, 12, 10, 2, 1, '#d2b8ff'); }
  if (pose === 'atk') { line(x, 16, 14, 21, 10 + f * 4, '#9b7bd0'); line(x, 17, 15, 21, 12 + f * 4, '#9b7bd0'); }
}, null, { ol: '#0a0610' });
// --- Pets / wildlife ---
def('foxling', [24, 20, 12, 17], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 12, 16, 8, 2, '#c8602a'); return; }
  const r = pose === 'walk' ? f : 0, b = r % 2;
  const lg = [[1, -1], [-1, 1], [-1, 1], [1, -1]][r];
  rect(x, 7 + lg[0], 12, 2, 4, '#7a3a1a'); rect(x, 14 + lg[1], 12, 2, 4, '#7a3a1a');
  ellipse(x, 11, 10 - b, 6, 3, '#e0702a'); ellipse(x, 11, 11 - b, 4, 1, '#f8e0c0');
  // flame tail
  poly(x, [[5, 9 - b], [0, 3 - b + (f % 2)], [2, 8], [4, 11 - b]], '#ffb03a'); dot(x, 1, 4 - b, '#fff0a0');
  ellipse(x, 17, 7 - b, 3, 3, '#e0702a'); rect(x, 19, 8 - b, 3, 2, '#f8e0c0');
  poly(x, [[15, 5 - b], [15, 1 - b], [17, 4 - b]], '#c8602a'); poly(x, [[18, 5 - b], [19, 1 - b], [20, 5 - b]], '#c8602a');
  if (!back) dot(x, 18, 6 - b, '#1a1420');
});
def('mossback', [26, 20, 13, 17], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 13, 15, 9, 3, '#4a6a3a'); return; }
  const b = pose === 'walk' ? f % 2 : 0;
  rect(x, 6, 12 + b, 3, 4, '#7a8a5a'); rect(x, 17, 12 - b + 1, 3, 4, '#7a8a5a');
  ellipse(x, 12, 9, 9, 5, '#3a5a2a'); ellipse(x, 11, 8, 7, 4, '#4a7a3a'); dot(x, 8, 6, '#7aaa52'); dot(x, 14, 7, '#7aaa52'); dot(x, 10, 9, '#6a9a3a');
  ellipse(x, 21, 10, 3, 2.5, '#8a9a6a'); if (!back) dot(x, 22, 9, '#1a1420');
  dot(x, 12, 4, '#e88fb0');
});
def('moth', [24, 22, 12, 19], (x, pose, f, back) => {
  const fl = f % 2;
  const by = 11 + (pose === 'idle' ? f : 0);
  poly(x, [[11, by], [2, by - 7 + fl * 5], [3, by + 3]], '#c8b84a'); poly(x, [[13, by], [22, by - 7 + fl * 5], [21, by + 3]], '#d8c85a');
  dot(x, 5, by - 2 + fl * 2, '#4ab0d0'); dot(x, 19, by - 2 + fl * 2, '#4ab0d0');
  ellipse(x, 12, by + 1, 2, 4, '#8a7a3a'); ellipse(x, 12, by - 3, 2, 2, '#a89a4a');
  line(x, 11, by - 5, 9, by - 8, '#5a4a2a'); line(x, 13, by - 5, 15, by - 8, '#5a4a2a');
  if (!back) { dot(x, 11, by - 3, '#1a1420'); dot(x, 13, by - 3, '#1a1420'); }
  if (pose === 'dead') { x.clearRect(0, 0, 24, 22); ellipse(x, 12, 18, 6, 1, '#c8b84a'); }
});
def('frostpup', [24, 20, 12, 17], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 12, 16, 8, 2, '#c0d8f0'); return; }
  const r = pose === 'walk' ? f : 0, b = r % 2;
  const lg = [[1, -1], [-1, 1], [-1, 1], [1, -1]][r];
  rect(x, 7 + lg[0], 12, 2, 4, '#8aa4bd'); rect(x, 14 + lg[1], 12, 2, 4, '#8aa4bd');
  ellipse(x, 11, 10 - b, 6, 3, '#d8e8f8'); ellipse(x, 10, 9 - b, 4, 1, '#ffffff');
  line(x, 5, 9 - b, 2, 6 - b, '#d8e8f8');
  ellipse(x, 17, 7 - b, 3.5, 3, '#d8e8f8'); rect(x, 19, 8 - b, 3, 2, '#c0d8f0');
  poly(x, [[15, 5 - b], [14, 1 - b], [17, 4 - b]], '#8ac0f0'); poly(x, [[18, 5 - b], [20, 1 - b], [20, 5 - b]], '#8ac0f0');
  if (!back) { dot(x, 18, 6 - b, '#2a4a8a'); dot(x, 21, 8 - b, '#2a2a3a'); }
});
def('drakeling', [28, 24, 14, 21], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 14, 20, 10, 2, '#a83a2a'); return; }
  const b = pose === 'walk' ? f % 2 : 0, fl = f % 2;
  poly(x, [[11, 9], [3, 2 + fl * 4], [6, 12]], '#7a2a3a'); poly(x, [[16, 9], [25, 2 + fl * 4], [22, 12]], '#9a3a3a');
  rect(x, 10, 15, 3, 5, '#8a2a2a'); rect(x, 16, 15 - b, 3, 5, '#8a2a2a');
  ellipse(x, 14, 12 - b, 6, 5, '#c84a3a'); ellipse(x, 14, 14 - b, 4, 2, '#f0c080');
  line(x, 8, 14, 3, 18, '#a83a2a');
  ellipse(x, 18, 6 - b, 4, 3, '#c84a3a'); rect(x, 20, 7 - b, 4, 2, '#c84a3a'); dot(x, 16, 3 - b, '#f0c080'); dot(x, 19, 3 - b, '#f0c080');
  if (!back) dot(x, 19, 5 - b, '#ffe04a');
  if (pose === 'atk' || pose === 'cast') { ellipse(x, 25, 8, 2, 2, '#ffb03a'); }
});
def('boar', [30, 22, 15, 19], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 15, 17, 11, 3, '#6a4a3a'); return; }
  const r = pose === 'walk' ? f : 0, b = r % 2;
  const lg = [[1, -1], [-1, 1], [-1, 1], [1, -1]][r];
  rect(x, 8 + lg[0], 14, 3, 5, '#4a3020'); rect(x, 19 + lg[1], 14, 3, 5, '#4a3020');
  ellipse(x, 14, 10 - b, 9, 5, '#7a5a3a'); ellipse(x, 13, 8 - b, 7, 2, '#9a7a5a');
  for (let i = 0; i < 5; i++) dot(x, 8 + i * 3, 5 - b, '#4a3020');
  ellipse(x, 23, 10 - b, 4, 4, '#7a5a3a'); rect(x, 25, 11 - b, 4, 3, '#c8a080'); dot(x, 27, 10 - b, '#f0f0e0'); dot(x, 28, 9 - b, '#f0f0e0');
  if (!back) dot(x, 23, 8 - b, '#1a1420');
});

// ---------------- Bosses ----------------
def('thornmother', [84, 76, 42, 70], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 42, 66, 30, 6, '#3a5a2a'); for (let i = 0; i < 6; i++) ellipse(x, 18 + i * 10, 64, 4, 3, '#a83a5a'); return; }
  const pulse = pose === 'idle' ? f : pose === 'atk' ? [2, -2, 0][f] : 0;
  // vines/roots
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.1 + i * 0.13); line(x, 42, 60, 42 + Math.cos(a) * 40, 68 - Math.sin(a) * 4, '#3a5a2a'); line(x, 42, 61, 42 - Math.cos(a) * 40, 69 - Math.sin(a) * 4, '#2a4a1a'); }
  // petals
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.3;
    const px1 = 42 + Math.cos(a) * (24 + pulse), py1 = 40 + Math.sin(a) * (14 + pulse);
    ellipse(x, px1, py1, 10, 7, '#8a2a4a'); ellipse(x, px1 - 1, py1 - 1, 7, 4, '#b84a6a');
  }
  ellipse(x, 42, 42, 20 + pulse, 16 + pulse, '#3a6a2a'); ellipse(x, 40, 39, 16, 12, '#5a8a3a'); ellipse(x, 36, 34, 6, 4, '#7aaa52');
  // maw/face
  if (!back) {
    ellipse(x, 42, 46, 9, pose === 'atk' && f === 1 ? 7 : 4, '#2a0a1a');
    for (let i = 0; i < 5; i++) dot(x, 35 + i * 3.5, 43, '#e8e0c0');
    rect(x, 33, 34, 4, 3, '#ffd03a'); rect(x, 47, 34, 4, 3, '#ffd03a'); dot(x, 34, 35, '#ff3a2a'); dot(x, 48, 35, '#ff3a2a');
  }
  // crown thorns
  for (let i = 0; i < 5; i++) poly(x, [[30 + i * 6, 28], [32 + i * 6, 16 - (i % 2) * 5], [34 + i * 6, 28]], '#c8c080');
});
def('bogking', [84, 70, 42, 64], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 42, 60, 30, 7, '#4a5a2a'); rect(x, 34, 52, 14, 5, '#e0c040'); return; }
  const breathe = pose === 'idle' ? f : 0, jump = pose === 'atk' ? [3, -6, 0][f] : 0;
  const by = 62 + Math.min(0, jump);
  rect(x, 14, by - 8, 14, 8, '#4a6a2a'); rect(x, 56, by - 8, 14, 8, '#4a6a2a');
  ellipse(x, 42, by - 24 - breathe, 30, 22 + breathe, '#4a6a2a'); ellipse(x, 40, by - 27 - breathe, 26, 17, '#5e8a36');
  ellipse(x, 42, by - 16, 20, 10, '#c8c080'); ellipse(x, 42, by - 15, 16, 7, '#e0d8a0');
  for (let i = 0; i < 8; i++) dot(x, 20 + i * 6, by - 36 + (i % 3) * 5, '#3a5a1a');
  if (!back) {
    ellipse(x, 28, by - 42, 6, 6, '#5e8a36'); ellipse(x, 56, by - 42, 6, 6, '#5e8a36');
    ellipse(x, 28, by - 43, 4, 4, '#ffe04a'); ellipse(x, 56, by - 43, 4, 4, '#ffe04a'); rect(x, 27, by - 44, 2, 3, '#1a1420'); rect(x, 55, by - 44, 2, 3, '#1a1420');
    line(x, 24, by - 30, 60, by - 30, '#2a3a1a'); if (pose === 'atk' && f === 1) ellipse(x, 42, by - 28, 14, 4, '#7a2a3a');
  }
  // crown
  rect(x, 32, by - 52, 20, 5, '#e0c040'); for (let i = 0; i < 4; i++) poly(x, [[32 + i * 6, by - 52], [35 + i * 6, by - 59], [38 + i * 6, by - 52]], '#e0c040');
  dot(x, 42, by - 50, '#3ad0ff');
});
def('ashwing', [100, 78, 50, 72], (x, pose, f, back) => {
  if (pose === 'dead') { ellipse(x, 50, 68, 34, 6, '#3a2a2a'); line(x, 20, 66, 80, 70, '#6a3a2a'); return; }
  const fl = pose === 'walk' || pose === 'idle' ? f % 2 : pose === 'atk' ? (f === 1 ? 1 : 0) : 0;
  const by = 66;
  const wy = fl ? -14 : 6;
  // wings
  poly(x, [[40, by - 34], [2, by - 44 + wy], [10, by - 20 + wy / 2], [34, by - 22]], '#5a2a2a');
  poly(x, [[60, by - 34], [98, by - 44 + wy], [90, by - 20 + wy / 2], [66, by - 22]], '#6a3030');
  for (let i = 0; i < 4; i++) { line(x, 40, by - 34, 6 + i * 8, by - 40 + wy + i * 4, '#2a1414'); line(x, 60, by - 34, 94 - i * 8, by - 40 + wy + i * 4, '#2a1414'); }
  // body
  rect(x, 36, by - 12, 7, 12, '#4a2424'); rect(x, 57, by - 12, 7, 12, '#4a2424');
  ellipse(x, 50, by - 24, 16, 13, '#7a3a2a'); ellipse(x, 48, by - 26, 13, 9, '#9a4a32'); ellipse(x, 50, by - 18, 9, 6, '#e0a060');
  for (let i = 0; i < 4; i++) line(x, 42 + i * 5, by - 21, 44 + i * 5, by - 14, '#c88040');
  // tail
  line(x, 36, by - 14, 18, by - 6, '#7a3a2a'); line(x, 36, by - 15, 18, by - 7, '#7a3a2a'); poly(x, [[18, by - 9], [10, by - 6], [18, by - 3]], '#c8402a');
  // neck + head
  const hy = by - 46 + (pose === 'atk' && f === 1 ? 6 : 0);
  line(x, 54, by - 34, 60, hy + 6, '#7a3a2a'); line(x, 55, by - 34, 61, hy + 6, '#7a3a2a'); line(x, 56, by - 34, 62, hy + 6, '#9a4a32');
  ellipse(x, 63, hy, 8, 6, '#9a4a32'); rect(x, 66, hy + 1, 9, 4, '#9a4a32');
  poly(x, [[58, hy - 4], [52, hy - 12], [61, hy - 5]], '#e0c080'); poly(x, [[64, hy - 5], [62, hy - 13], [67, hy - 5]], '#e0c080');
  if (!back) { dot(x, 66, hy - 1, '#ffe04a'); dot(x, 67, hy - 1, '#ffe04a'); }
  if (pose === 'cast' || (pose === 'atk' && f === 1)) { ellipse(x, 78, hy + 3, 5, 3, '#ffb03a'); ellipse(x, 78, hy + 3, 2, 1, '#fff0a0'); }
});
// Hearth guardian (village helper spirit) — shown during siege
def('spirit', [20, 26, 10, 23], (x, pose, f) => {
  const by = 14 + f;
  ellipse(x, 10, by, 6, 7, '#ffb03a'); ellipse(x, 10, by + 1, 4, 5, '#ffe08a'); ellipse(x, 10, by + 2, 2, 2, '#ffffff');
  poly(x, [[5, by], [10, by - 12 - f], [15, by]], '#ffd36b');
}, null, { ol: '#5a2a0a' });

export const ACTOR_KINDS = Object.keys(KINDS);
