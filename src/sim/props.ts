// Static prop metadata for collision, light and rendering hints.
export interface PropInfo {
  r?: number;                 // solid circle radius
  box?: [number, number];     // solid box half-extents (x, y)
  light?: [number, number, number, number, number]; // r,g,b, radius(u), height(u)
  reveal?: boolean;           // dither-hole when a player stands behind
  low?: boolean;              // doesn't block projectiles / sight
}
const L_FIRE: [number, number, number] = [1.0, 0.62, 0.28];
const L_GLIM: [number, number, number] = [0.25, 0.85, 0.75];
const fire = (rad: number, z: number): PropInfo['light'] => [L_FIRE[0], L_FIRE[1], L_FIRE[2], rad, z];
const glim = (rad: number, z: number): PropInfo['light'] => [L_GLIM[0], L_GLIM[1], L_GLIM[2], rad, z];

export const PROPS: Record<string, PropInfo> = {
  rock_s1: { r: 0.3, low: true }, rock_s2: { r: 0.3, low: true }, rock_s3: { r: 0.3, low: true },
  rock_m1: { r: 0.7 }, rock_m2: { r: 0.7 }, rock_m3: { r: 0.7 },
  rock_l1: { r: 1.4, reveal: true }, rock_l2: { r: 1.4, reveal: true },
  stack1: { r: 1.0, reveal: true }, stack2: { r: 1.0, reveal: true },
  tidepool: { low: true }, shell1: {}, shell2: {}, shell3: {}, starfish1: {}, starfish2: {},
  driftwood1: { r: 0.3, low: true }, driftwood2: { r: 0.3, low: true },
  ribs1: { reveal: true }, ribs2: { reveal: true }, whale_skull: { r: 0.8 },
  coral_a: { r: 0.45, low: true }, coral_b: { r: 0.4, low: true }, coral_c: { r: 0.5, low: true }, coral_d: { r: 0.45, low: true, light: glim(2.2, 0.5) }, coral_e: { r: 0.5 },
  kelp1: { reveal: true }, kelp2: { reveal: true }, kelp3: { reveal: true }, seagrass1: {}, seagrass2: {},
  anemone_d1: {}, anemone_d2: {}, glowcap1: { light: glim(3.2, 0.3) }, glowcap2: { light: glim(3.2, 0.3) },
  hull_bow: { box: [2.2, 1.2], reveal: true }, hull_stern: { box: [2.2, 1.2], reveal: true }, hull_mid1: { box: [2.0, 1.0], reveal: true }, hull_mid2: { box: [2.0, 1.0], reveal: true },
  mast_fallen: { box: [2.4, 0.3], low: true }, mast_stump: { r: 0.35, reveal: true },
  crate_open: { r: 0.4, low: true }, cannon: { r: 0.5, low: true }, anchor_prop: { r: 0.5, low: true }, ship_wheel: { r: 0.3, low: true },
  figurehead: { r: 0.5 }, rowboat: { box: [1.1, 0.5], low: true }, net_pile: {}, lantern_wreck: { r: 0.15, light: fire(4.5, 1.2) },
  divesuit: { r: 0.4, light: glim(2.0, 0.6) }, bloom_pod1: { r: 0.4, low: true, light: glim(3.5, 0.4) }, bloom_pod2: { r: 0.5, low: true, light: glim(3.5, 0.4) },
  vent: { r: 0.5, light: fire(4, 1.2) }, bones1: {}, bones2: {},
  // town
  house1: { box: [2.0, 1.5], reveal: true, light: fire(3.5, 1.2) }, house2: { box: [2.0, 1.5], reveal: true, light: fire(3.5, 1.2) }, house3: { box: [2.0, 1.5], reveal: true, light: fire(3.5, 1.2) },
  tavern: { box: [3.0, 2.5], reveal: true, light: fire(6, 1.5) }, smithy: { box: [2.0, 2.0], reveal: true, light: fire(5, 1.0) },
  shack1: { box: [1.25, 1.0], reveal: true }, shack2: { box: [1.25, 1.0], reveal: true }, boathouse: { box: [2.5, 1.5], reveal: true }, chapel: { box: [2.0, 1.5], reveal: true },
  lighthouse: { r: 1.9, reveal: true },
  seawall_x: { box: [0.5, 0.3] }, seawall_y: { box: [0.3, 0.5] }, seawall_post: { box: [0.5, 0.5], light: fire(5, 2.2), reveal: true },
  gate_closed: { box: [0.3, 1.5], reveal: true }, gate_open: { reveal: true },
  palisade_x: { box: [0.5, 0.2] }, palisade_y: { box: [0.2, 0.5] }, fence_x: { box: [0.5, 0.1], low: true }, fence_y: { box: [0.1, 0.5], low: true },
  wallp_x: { box: [0.5, 0.12], reveal: true }, wallp_y: { box: [0.12, 0.5], reveal: true }, walls_x: { box: [0.5, 0.12], reveal: true }, walls_y: { box: [0.12, 0.5], reveal: true }, wallh_x: { box: [0.5, 0.12], reveal: true }, wallh_y: { box: [0.12, 0.5], reveal: true },
  door_x: {}, door_y: {},
  lamp_post: { r: 0.12, light: fire(5.5, 1.8) }, beacon_off: { r: 0.6 }, beacon_on: { r: 0.6, light: fire(9, 1.4) }, campfire: { r: 0.4, low: true, light: fire(6, 0.4) },
  bedroll: {}, bed: { box: [0.9, 0.5], low: true }, tent: { box: [0.9, 0.9] }, stall: { box: [1.1, 0.6] }, board: { r: 0.4 },
  bell_tower: { r: 0.7, reveal: true }, well: { r: 0.6 }, net_rack: { box: [0.9, 0.2], low: true }, fish_rack: { box: [0.9, 0.2], low: true },
  skiff: { box: [1.4, 0.6], low: true, light: fire(4.5, 1.4) }, sign_post: { r: 0.12 }, table: { r: 0.5, low: true }, stool: { r: 0.2, low: true },
  card_table: { r: 0.5, low: true, light: fire(2.5, 0.8) }, anvil: { r: 0.3, low: true }, forge: { r: 0.6, light: fire(4.5, 0.8) }, pot: { r: 0.4, low: true, light: fire(3.5, 0.4) },
  crate_stack: { r: 0.6 }, barrel_stack: { r: 0.6 }, nameboards: { box: [1.5, 0.2] }, grave1: { r: 0.2, low: true }, grave2: { r: 0.2, low: true },
  bollard: { r: 0.2, low: true }, pier_post: { r: 0.2 }, plot_empty: {}, barricade: { box: [0.8, 0.3], low: true },
  lure_lamp: { r: 0.15, light: glim(7, 2.0) }, oil_trap: {}, oil_trap_lit: { light: fire(4, 0.3) },
};
export function propInfo(model: string): PropInfo { return PROPS[model] ?? {}; }
