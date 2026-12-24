// BAD PENNY — ship engineering data: frames, modules, derived stats.
// Pure data + pure functions (no DOM, no three). Shared by combat sim and hangar UI.

export const SLOT_LABEL = {
  primary: 'Primary', secondary: 'Secondary', reactor: 'Reactor', engine: 'Engine', radiator: 'Radiator',
  plating: 'Plating', shield: 'Shield', tether: 'Tether rig', util1: 'Utility A', util2: 'Utility B',
};
// slot key -> module slot type
export const SLOT_TYPE = { primary: 'primary', secondary: 'secondary', reactor: 'reactor', engine: 'engine', radiator: 'radiator', plating: 'plating', shield: 'shield', tether: 'tether', util1: 'util', util2: 'util' };

export const FRAMES = {
  runt: {
    id: 'runt', name: 'Runt', tier: 0, model: 'runt', radius: 1.0, hull: 70, mass: 10, cost: 0, time: 0,
    slots: ['primary', 'reactor', 'engine', 'radiator', 'plating', 'tether'],
    desc: 'Class-D harbour tug. Was never meant to leave harbour. Was never meant to have a gun.',
  },
  mongrel: {
    id: 'mongrel', name: 'Mongrel', tier: 1, model: 'mongrel', radius: 1.1, hull: 110, mass: 13, cost: 320, time: 75,
    slots: ['primary', 'secondary', 'reactor', 'engine', 'radiator', 'plating', 'shield', 'tether', 'util1'],
    desc: 'The Runt with a second spine welded in. Shield emitter mounts, a secondary hardpoint, and opinions.',
  },
  dreadful: {
    id: 'dreadful', name: 'Penny Dreadful', tier: 2, model: 'dreadful', radius: 1.25, hull: 160, mass: 16, cost: 900, time: 150,
    slots: ['primary', 'secondary', 'reactor', 'engine', 'radiator', 'plating', 'shield', 'tether', 'util1', 'util2'],
    desc: 'Tam says it is still technically a tug. The Combine classifies it as an "unlicensed capital threat".',
  },
};

// Module fields: id, slot, name, tier, mass, power (draw, MW), cost (scrap), time (fab seconds), desc, + slot-specific stats.
// Weapons: w = { kind, dmg, rate (shots/s), speed, heat (per shot or per second for beams), spread (rad), count, life (s), pierce, radius, ... }
const M = [
  // ── PRIMARY ────────────────────────────────────────────────────────────────
  { id: 'rivet', slot: 'primary', name: 'Rivet Driver', tier: 0, mass: 1.0, power: 2, cost: 0, time: 0,
    desc: 'A hull-repair tool, pointed outward. Slow, clunky, weirdly satisfying.',
    w: { kind: 'bullet', dmg: 9, rate: 3.6, speed: 62, heat: 7.6, spread: 0.035, count: 1, life: 0.75, size: 0.9, color: 'amber', sfx: 'shoot_rivet' } },
  { id: 'pulse', slot: 'primary', name: 'Pulse Repeater', tier: 1, mass: 1.6, power: 5, cost: 110, time: 30,
    desc: 'Twin-linked plasma repeater. Fast, accurate, runs warm.',
    w: { kind: 'bullet', dmg: 8, rate: 9, speed: 80, heat: 4.3, spread: 0.03, count: 1, life: 0.7, size: 1.0, color: 'cyan', alt: true, sfx: 'shoot_pulse' } },
  { id: 'scatter', slot: 'primary', name: 'Scatter Maul', tier: 1, mass: 2.2, power: 5, cost: 140, time: 40,
    desc: 'Seven fragments of bad news. Devastating up close, apologetic at range.',
    w: { kind: 'bullet', dmg: 6.5, rate: 2.1, speed: 66, heat: 17, spread: 0.36, count: 7, life: 0.36, size: 0.85, color: 'orange', knock: 1.6, sfx: 'shoot_scatter' } },
  { id: 'rail', slot: 'primary', name: 'Rail Spike', tier: 2, mass: 2.8, power: 9, cost: 380, time: 100,
    desc: 'Hold to charge, release to put a tungsten opinion through everything in a line.',
    w: { kind: 'rail', dmg: 95, rate: 1.15, speed: 0, heat: 31, spread: 0, count: 1, life: 0, range: 70, charge: 0.55, pierce: 99, color: 'white', sfx: 'shoot_rail' } },
  { id: 'lance', slot: 'primary', name: 'Arc Lance', tier: 2, mass: 2.4, power: 10, cost: 420, time: 110,
    desc: 'Continuous cutting beam. Ramps damage the longer it stays on one target. Drinks coolant.',
    w: { kind: 'beam', dmg: 62, rate: 0, speed: 0, heat: 42, spread: 0, count: 1, range: 30, ramp: 1.8, color: 'violet', sfx: 'beam' } },
  { id: 'hydra', slot: 'primary', name: 'Hydra Array', tier: 3, mass: 3.0, power: 13, cost: 800, time: 200,
    desc: 'Echo-pattern triple repeater. Three converging streams. The gun you were always going to build.',
    w: { kind: 'bullet', dmg: 9, rate: 8.5, speed: 90, heat: 6.4, spread: 0.05, count: 3, fan: 0.12, life: 0.7, size: 1.1, color: 'violet', sfx: 'shoot_pulse' } },
  // ── SECONDARY ──────────────────────────────────────────────────────────────
  { id: 'seeker', slot: 'secondary', name: 'Seeker Rack', tier: 1, mass: 1.8, power: 3, cost: 150, time: 45,
    desc: 'Four heat-seeking missiles per salvo. They chase whatever you last shot.',
    w: { kind: 'missile', dmg: 26, rate: 0.22, speed: 34, heat: 16, count: 4, life: 3.2, radius: 3.2, color: 'orange', sfx: 'shoot_missile' } },
  { id: 'mines', slot: 'secondary', name: 'Mine Layer', tier: 1, mass: 1.5, power: 2, cost: 130, time: 40,
    desc: 'Drops proximity mines. Tether one and it becomes a flail with a personality disorder.',
    w: { kind: 'mine', dmg: 70, rate: 0.6, heat: 9, count: 1, life: 30, radius: 5.5, max: 5, color: 'amber', sfx: 'mine_arm' } },
  { id: 'emp', slot: 'secondary', name: 'Static Bell', tier: 2, mass: 1.4, power: 6, cost: 330, time: 90,
    desc: 'Ring-shaped EMP. Stuns everything close, strips shields, cancels incoming shots.',
    w: { kind: 'emp', dmg: 12, rate: 0.14, heat: 22, radius: 13, stun: 2.2, color: 'cyan', sfx: 'vent' } },
  { id: 'drones', slot: 'secondary', name: 'Kennel', tier: 2, mass: 2.2, power: 7, cost: 400, time: 110,
    desc: 'Deploys two gun drones that orbit and shoot what you shoot. Hold to recall and repair.',
    w: { kind: 'drone', dmg: 5, rate: 4, heat: 0, count: 2, color: 'amber', sfx: 'shoot_pulse' } },
  { id: 'swarm', slot: 'secondary', name: 'Reckoner Pods', tier: 3, mass: 2.6, power: 9, cost: 850, time: 210,
    desc: 'Twelve micro-missiles in a blooming fan. Echo used these on you. Return the favour.',
    w: { kind: 'missile', dmg: 22, rate: 0.2, speed: 40, heat: 22, count: 12, life: 3.4, radius: 3.0, color: 'violet', sfx: 'shoot_missile' } },
  // ── REACTOR ────────────────────────────────────────────────────────────────
  { id: 'lump', slot: 'reactor', name: 'Lump', tier: 0, mass: 2.0, power: 0, supply: 12, cost: 0, time: 0, desc: 'A fission pile that came with the tug. Tam calls it "the Lump" with love and fear.' },
  { id: 'fusebox', slot: 'reactor', name: 'Fusebox', tier: 1, mass: 2.6, power: 0, supply: 22, cost: 160, time: 45, desc: 'Compact fusion bottle. Almost twice the output, only slightly haunted.' },
  { id: 'heartfire', slot: 'reactor', name: 'Heartfire', tier: 2, mass: 3.2, power: 0, supply: 40, cost: 420, time: 110, desc: 'Military-grade core. The serial numbers have been filed off twice.' },
  { id: 'lanterncore', slot: 'reactor', name: 'Lantern Shard', tier: 3, mass: 2.4, power: 0, supply: 58, cost: 900, time: 240, desc: 'A sliver of the gate itself. It hums a tune you almost remember.' },
  // ── ENGINE ─────────────────────────────────────────────────────────────────
  { id: 'tug', slot: 'engine', name: 'Tug Thruster', tier: 0, mass: 2.0, power: 2, thrust: 175, kickCd: 1.9, kicks: 1, sputter: 1, cost: 0, time: 0, desc: 'Built to push freighters at walking pace. Coughs. Tries its best.' },
  { id: 'vector', slot: 'engine', name: 'Vector Jets', tier: 1, mass: 2.2, power: 4, thrust: 350, kickCd: 1.25, kicks: 1, cost: 120, time: 35, desc: 'Gimballed nozzles. Snappier turns, shorter kick cooldown.' },
  { id: 'scream', slot: 'engine', name: 'Scream Drive', tier: 2, mass: 2.6, power: 8, thrust: 520, kickCd: 1.05, kicks: 2, cost: 400, time: 100, desc: 'Two kick charges and a top speed that makes Kettle file complaints.' },
  { id: 'slip', slot: 'engine', name: 'Slipstream', tier: 3, mass: 2.4, power: 11, thrust: 700, kickCd: 0.8, kicks: 3, cost: 820, time: 200, desc: 'Three kicks. You are briefly not where physics thinks you are.' },
  // ── RADIATOR ───────────────────────────────────────────────────────────────
  { id: 'fins', slot: 'radiator', name: 'Radiator Fins', tier: 0, mass: 1.0, power: 0, cooling: 15, ventMul: 1.0, cost: 0, time: 0, desc: 'Bent metal that glows when sad.' },
  { id: 'cryo', slot: 'radiator', name: 'Cryo Loop', tier: 1, mass: 1.5, power: 2, cooling: 23, ventMul: 1.15, cost: 120, time: 35, desc: 'Pumped coolant loop. Sheds heat half again as fast.' },
  { id: 'sink', slot: 'radiator', name: 'Sink Core', tier: 2, mass: 2.4, power: 3, cooling: 30, ventMul: 1.6, heatCap: 130, cost: 380, time: 100, desc: 'Stores heat instead of fearing it. Bigger heat ceiling and a much nastier vent.' },
  { id: 'starve', slot: 'radiator', name: 'Cold Ledger', tier: 3, mass: 2.0, power: 5, cooling: 42, ventMul: 2.0, heatCap: 150, cost: 780, time: 190, desc: 'Echo tech. Every debt of heat is paid back with interest — to whoever is nearest.' },
  // ── PLATING ────────────────────────────────────────────────────────────────
  { id: 'scrapplate', slot: 'plating', name: 'Scrap Plate', tier: 0, mass: 2.0, power: 0, hull: 0, armor: 0, cost: 0, time: 0, desc: 'Whatever was lying around, welded on wherever it fit.' },
  { id: 'ablative', slot: 'plating', name: 'Ablative Skin', tier: 1, mass: 3.0, power: 0, hull: 35, armor: 0.08, cost: 100, time: 30, desc: 'Sheds layers instead of you. +Hull, slight damage reduction.' },
  { id: 'reactive', slot: 'plating', name: 'Reactive Plate', tier: 2, mass: 4.2, power: 1, hull: 70, armor: 0.16, thorns: 14, cost: 360, time: 95, desc: 'Explodes outward when struck. Things that ram you regret it.' },
  { id: 'featherweight', slot: 'plating', name: 'Featherweight', tier: 2, mass: 0.8, power: 0, hull: -15, armor: 0, cost: 300, time: 80, desc: 'Barely armour. Barely mass. For pilots who plan to not get hit.' },
  { id: 'bulwark', slot: 'plating', name: 'Bulwark', tier: 3, mass: 5.5, power: 2, hull: 130, armor: 0.26, thorns: 22, cost: 800, time: 200, desc: 'Frigate belt armour cut down to tug size. Heavy as guilt.' },
  // ── SHIELD ─────────────────────────────────────────────────────────────────
  { id: 'bubble', slot: 'shield', name: 'Bubble', tier: 1, mass: 1.4, power: 5, shield: 45, regen: 9, delay: 3.2, cost: 150, time: 45, desc: 'Basic deflector. Pops, sulks for three seconds, comes back.' },
  { id: 'flicker', slot: 'shield', name: 'Flicker', tier: 2, mass: 1.2, power: 7, shield: 30, regen: 30, delay: 1.2, cost: 340, time: 90, desc: 'Thin shield that recovers almost immediately. Rewards staying mobile.' },
  { id: 'bastion', slot: 'shield', name: 'Bastion', tier: 2, mass: 2.6, power: 8, shield: 110, regen: 7, delay: 5.0, cost: 360, time: 95, desc: 'A wall. Slow to return once broken.' },
  { id: 'mirror', slot: 'shield', name: 'Mirrorfield', tier: 3, mass: 1.8, power: 11, shield: 70, regen: 16, delay: 2.5, reflect: 0.35, cost: 840, time: 210, desc: 'A third of what hits it goes straight back. Petty. Perfect.' },
  // ── TETHER ─────────────────────────────────────────────────────────────────
  { id: 'tow', slot: 'tether', name: 'Tow Cable', tier: 0, mass: 0.8, power: 0, range: 15, strength: 1.0, yank: 1.0, cost: 0, time: 0, desc: 'Standard tug harpoon and 15 m of braided cable. The one thing on this boat that works.' },
  { id: 'livewire', slot: 'tether', name: 'Livewire', tier: 1, mass: 1.0, power: 3, range: 18, strength: 1.2, yank: 1.2, wire: 26, cost: 140, time: 40, desc: 'Electrified cable. Anything that touches the line cooks. Sweep it through a crowd.' },
  { id: 'gravhook', slot: 'tether', name: 'Grav Hook', tier: 2, mass: 1.2, power: 5, range: 24, strength: 1.7, yank: 1.8, wire: 34, slam: 1.6, cost: 380, time: 100, desc: 'Longer, stronger, and slung objects hit 60% harder.' },
  { id: 'ouroboros', slot: 'tether', name: 'Ouroboros', tier: 3, mass: 1.2, power: 7, range: 28, strength: 2.2, yank: 2.2, wire: 60, slam: 2.2, cost: 820, time: 200, desc: 'Echo\'s cable. It does not let go until you say so.' },
  // ── UTILITY ────────────────────────────────────────────────────────────────
  { id: 'magnet', slot: 'util', name: 'Scrap Magnet', tier: 1, mass: 0.5, power: 1, magnet: 9, cost: 80, time: 25, desc: 'Pulls scrap from triple the distance. Pip considers this cheating.' },
  { id: 'lead', slot: 'util', name: 'Lead Computer', tier: 1, mass: 0.4, power: 2, lead: 1, crit: 0.12, cost: 130, time: 40, desc: 'Shows where to shoot to hit a moving target. 12% of shots strike a weak point for double damage.' },
  { id: 'graze', slot: 'util', name: 'Graze Capacitor', tier: 1, mass: 0.4, power: 2, graze: 7, cost: 140, time: 40, desc: 'Near misses bleed 7 heat off your ship. Fly closer to the bullets. It\'s fine.' },
  { id: 'nanites', slot: 'util', name: 'Repair Nanites', tier: 2, mass: 0.8, power: 3, hullRegen: 2.2, cost: 320, time: 90, desc: 'Slowly re-knit hull when you have not been hit for a few seconds.' },
  { id: 'ventamp', slot: 'util', name: 'Vent Amplifier', tier: 2, mass: 0.9, power: 3, ventAmp: 1.5, cost: 340, time: 90, desc: 'Focuses the vent nova: 50% more damage and radius. Heat is a weapon. Use it.' },
  { id: 'afterburner', slot: 'util', name: 'Afterburner', tier: 2, mass: 0.7, power: 3, kickBurn: 30, cost: 330, time: 90, desc: 'Your kick leaves a burning wake that damages whatever you dash through.' },
  { id: 'pipgun', slot: 'util', name: 'Pip\'s Big Day', tier: 2, mass: 0.3, power: 2, pipGun: 1, cost: 300, time: 80, desc: 'A very small gun for a very small drone. Pip has never been happier.' },
  { id: 'overseer', slot: 'util', name: 'Ledger Eye', tier: 3, mass: 0.6, power: 5, lead: 1, crit: 0.3, critMul: 2.5, cost: 760, time: 190, desc: 'Echo\'s targeting suite. 30% weak-point hits at 2.5×.' },
];
export const MODULES = Object.fromEntries(M.map((m) => [m.id, m]));
export const MODULE_LIST = M;

// What each story stage (missions completed) adds to the fabricator's blueprint list.
export const UNLOCKS = {
  0: [],
  1: ['pulse', 'vector', 'ablative', 'cryo'],
  2: ['frame:mongrel', 'scatter', 'seeker', 'bubble', 'fusebox', 'magnet', 'livewire'],
  3: ['mines', 'lead', 'graze', 'flicker', 'featherweight'],
  4: ['frame:dreadful', 'rail', 'heartfire', 'scream', 'bastion', 'reactive', 'gravhook', 'afterburner', 'nanites'],
  5: ['lance', 'sink', 'emp', 'drones', 'ventamp', 'pipgun'],
  6: ['hydra', 'swarm', 'lanterncore', 'slip', 'starve', 'bulwark', 'mirror', 'ouroboros', 'overseer'],
};
export const STORY_REWARD = { 1: 160, 2: 280, 3: 360, 4: 440, 5: 560, 6: 900 };

export const DEFAULT_LOADOUT = { primary: 'rivet', secondary: null, reactor: 'lump', engine: 'tug', radiator: 'fins', plating: 'scrapplate', shield: null, tether: 'tow', util1: null, util2: null };

export const TUNE_MIN = -1, TUNE_MAX = 2;
const tOut = (t) => 1 + 0.12 * t;          // output multiplier
const tCost = (t) => 1 + (t > 0 ? 0.22 * t : 0.2 * t); // power/heat multiplier
const tMass = (t) => 1 + 0.06 * t;

/** Derive full ship stats from frame + loadout + tune map. Pure. */
export function computeStats(frameId, loadout, tune = {}) {
  const frame = FRAMES[frameId] || FRAMES.runt;
  const get = (slot) => (frame.slots.includes(slot) && loadout[slot] ? MODULES[loadout[slot]] : null);
  const T = (m) => (m ? Math.max(TUNE_MIN, Math.min(TUNE_MAX, tune[m.id] | 0)) : 0);
  let mass = frame.mass, powerUse = 0, powerCap = 0;
  const mods = {};
  for (const slot of frame.slots) {
    const m = get(slot); mods[slot] = m; if (!m) continue;
    const t = T(m);
    mass += m.mass * tMass(t);
    powerUse += (m.power || 0) * tCost(t);
    if (m.supply) powerCap += m.supply * tOut(t);
  }
  const reactorT = T(mods.reactor);
  const eng = mods.engine, rad = mods.radiator, pl = mods.plating, sh = mods.shield, te = mods.tether;
  const thrust = (eng ? eng.thrust * tOut(T(eng)) : 120);
  // accel in u/s^2, top speed in u/s. Mass matters, with diminishing sting.
  const massF = Math.pow(16 / mass, 0.55);
  const maxSpeed = Math.min(46, 10.5 + thrust * 0.034 * massF);
  const accel = 62 + thrust * 0.3 * massF; // response stays crisp even on the tug: the rustbucket is slow, never mushy
  const utils = [mods.util1, mods.util2].filter(Boolean);
  const u = (k, d = 0) => utils.reduce((a, m) => Math.max(a, m[k] || 0), d);
  const heatCap = (rad && rad.heatCap) || 100;
  let cooling = (rad ? rad.cooling * tOut(T(rad)) : 8) - Math.max(0, reactorT) * 1.5;
  const ventMul = (rad ? rad.ventMul : 1) * (u('ventAmp', 1) || 1);
  const weapon = (m) => {
    if (!m) return null;
    const t = T(m), w = { ...m.w, id: m.id, name: m.name };
    w.dmg = m.w.dmg * tOut(t);
    w.heat = m.w.heat * tCost(t);
    if (t > 0 && w.rate) w.rate = m.w.rate * (1 + 0.04 * t);
    return w;
  };
  const primary = weapon(mods.primary), secondary = weapon(mods.secondary);
  const crit = u('crit'), critMul = u('critMul', 2) || 2;
  let dps = 0, heatPerSec = 0;
  if (primary) {
    if (primary.kind === 'beam') { dps = primary.dmg * 1.3; heatPerSec = primary.heat; }
    else { dps = primary.dmg * primary.count * primary.rate; heatPerSec = primary.heat * primary.rate; }
    dps *= 1 + crit * (critMul - 1);
  }
  const net = heatPerSec - cooling;
  const sustain = net > 0 ? heatCap / net : Infinity;
  const hull = Math.max(20, Math.round(frame.hull + (pl ? pl.hull * (pl.hull > 0 ? tOut(T(pl)) : 1) : 0)));
  return {
    frame, mods, mass: +mass.toFixed(1), powerUse: +powerUse.toFixed(1), powerCap: +powerCap.toFixed(1), powerOK: powerUse <= powerCap + 1e-6,
    hull, armor: pl ? pl.armor || 0 : 0, thorns: pl ? pl.thorns || 0 : 0,
    shield: sh ? Math.round(sh.shield * tOut(T(sh))) : 0, shieldRegen: sh ? sh.regen : 0, shieldDelay: sh ? sh.delay : 0, reflect: sh ? sh.reflect || 0 : 0,
    accel: +accel.toFixed(1), maxSpeed: +maxSpeed.toFixed(1), kickCd: eng ? eng.kickCd : 1.8, kicks: eng ? eng.kicks : 1, sputter: eng ? eng.sputter || 0 : 0,
    heatCap, cooling: +cooling.toFixed(1), ventMul: +ventMul.toFixed(2),
    tether: te ? { range: te.range * (1 + 0.06 * T(te)), strength: te.strength * tOut(T(te)), yank: te.yank * tOut(T(te)), wire: (te.wire || 0) * tOut(T(te)), slam: te.slam || 1 } : null,
    primary, secondary,
    magnet: u('magnet', 3.2) || 3.2, lead: u('lead'), crit, critMul, graze: u('graze'), hullRegen: u('hullRegen'), kickBurn: u('kickBurn'), pipGun: u('pipGun'),
    dps: +dps.toFixed(1), heatPerSec: +heatPerSec.toFixed(1), sustain: sustain === Infinity ? Infinity : +sustain.toFixed(1),
    radius: frame.radius, model: frame.model,
  };
}

/** A fixed, fully kitted loadout (for Echo, duels' "house ship", and previews). */
export const ECHO_LOADOUT = { primary: 'hydra', secondary: 'swarm', reactor: 'lanterncore', engine: 'slip', radiator: 'starve', plating: 'bulwark', shield: 'mirror', tether: 'ouroboros', util1: 'overseer', util2: 'ventamp' };
