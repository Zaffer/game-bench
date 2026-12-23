export interface GunDef { id: string; name: string; rate: number; dmg: number; speed: number; spread: number; n: number; heat: number; range: number; pierce?: number; aoe?: number; kind: 'shot' | 'rail' | 'arc' | 'beam' | 'flak' | 'seek'; knock: number; stun: number; mesh: string; sfx: string; col: [number, number, number]; size: number }
export const GUNS: Record<string, GunDef> = {
  rivet: { id: 'rivet', name: 'Rivet Gun', rate: 5.6, dmg: 13, speed: 64, spread: 0.018, n: 1, heat: 3.0, range: 34, kind: 'shot', knock: 3, stun: 5, mesh: 'w_rivet', sfx: 'shot_rivet', col: [7, 3.4, 1.0], size: 0.17 },
  auto: { id: 'auto', name: 'Autocannon', rate: 12, dmg: 8.4, speed: 78, spread: 0.05, n: 1, heat: 2.3, range: 38, kind: 'shot', knock: 1.6, stun: 2.4, mesh: 'w_auto', sfx: 'shot_auto', col: [7, 4.6, 1.6], size: 0.14 },
  scatter: { id: 'scatter', name: 'Scattergun', rate: 1.7, dmg: 8, speed: 62, spread: 0.26, n: 9, heat: 10, range: 15, kind: 'shot', knock: 5, stun: 5, mesh: 'w_scatter', sfx: 'shot_scatter', col: [8, 3.0, 0.8], size: 0.13 },
  rail: { id: 'rail', name: 'Railgun', rate: 1.15, dmg: 95, speed: 0, spread: 0, n: 1, heat: 24, range: 60, pierce: 9, kind: 'rail', knock: 12, stun: 34, mesh: 'w_rail', sfx: 'shot_rail', col: [2.2, 4.4, 9], size: 0.2 },
  arc: { id: 'arc', name: 'Arc Welder', rate: 9, dmg: 8.5, speed: 0, spread: 0, n: 1, heat: 2.7, range: 14, kind: 'arc', knock: 0, stun: 5.5, mesh: 'w_arc', sfx: 'shot_arc', col: [2.6, 5, 9], size: 0.1 },
  cutter: { id: 'cutter', name: 'Plasma Cutter', rate: 20, dmg: 7.4, speed: 0, spread: 0, n: 1, heat: 1.6, range: 9.5, pierce: 2, kind: 'beam', knock: 0, stun: 1.6, mesh: 'w_cutter', sfx: 'cutter_loop', col: [2, 8, 5.5], size: 0.2 },
  flak: { id: 'flak', name: 'Flak Mortar', rate: 1.9, dmg: 48, speed: 40, spread: 0.03, n: 1, heat: 9.5, range: 30, aoe: 4.6, kind: 'flak', knock: 9, stun: 20, mesh: 'w_flak', sfx: 'shot_flak', col: [8, 2.6, 0.6], size: 0.26 },
  seeker: { id: 'seeker', name: 'Seeker Rack', rate: 3.8, dmg: 25, speed: 34, spread: 0.5, n: 1, heat: 5.2, range: 60, aoe: 1.8, kind: 'seek', knock: 4, stun: 8, mesh: 'w_seeker', sfx: 'shot_seeker', col: [6, 1.6, 4.4], size: 0.2 },
};
export interface EnemyDef { id: string; name: string; hp: number; r: number; mass: number; speed: number; accel: number; turn: number; mesh: string; range: number; mods: { t: string; x: number; y: number; hp: number; joint: number }[]; scrap: number; value: number; stun: number; role: string }
export const FOES: Record<string, EnemyDef> = {
  pip: { id: 'pip', name: 'Pip', hp: 34, r: 0.85, mass: 0.8, speed: 25, accel: 70, turn: 9, mesh: 'e_pip', range: 13, mods: [], scrap: 3, value: 1, stun: 26, role: 'interceptor' },
  lancer: { id: 'lancer', name: 'Lancer', hp: 95, r: 1.25, mass: 3, speed: 15, accel: 34, turn: 3.6, mesh: 'e_lancer', range: 20, mods: [{ t: 'm_engine', x: -1.45, y: 0, hp: 40, joint: 1 }], scrap: 7, value: 2, stun: 60, role: 'charger' },
  bulwark: { id: 'bulwark', name: 'Bulwark', hp: 170, r: 1.7, mass: 7, speed: 9.5, accel: 22, turn: 1.5, mesh: 'e_bulwark', range: 11, mods: [{ t: 'm_shield', x: 1.45, y: 0, hp: 260, joint: 1.15 }], scrap: 10, value: 3, stun: 110, role: 'shield' },
  stitcher: { id: 'stitcher', name: 'Stitcher', hp: 75, r: 1.2, mass: 2, speed: 14, accel: 34, turn: 5, mesh: 'e_stitcher', range: 16, mods: [{ t: 'm_repair', x: -0.1, y: 0, hp: 40, joint: 0.8 }], scrap: 9, value: 2, stun: 45, role: 'repair' },
  cantor: { id: 'cantor', name: 'Cantor', hp: 110, r: 1.6, mass: 5, speed: 9, accel: 20, turn: 1.8, mesh: 'e_cantor', range: 32, mods: [{ t: 'm_mortar', x: -0.6, y: 0, hp: 70, joint: 1 }], scrap: 10, value: 3, stun: 70, role: 'artillery' },
  herald: { id: 'herald', name: 'Herald', hp: 150, r: 1.5, mass: 4, speed: 15, accel: 34, turn: 4, mesh: 'e_herald', range: 22, mods: [{ t: 'm_gun', x: 0.3, y: 0, hp: 60, joint: 1.05 }], scrap: 14, value: 4, stun: 85, role: 'command' },
  snare: { id: 'snare', name: 'Snare', hp: 105, r: 1.4, mass: 4.5, speed: 13, accel: 32, turn: 4, mesh: 'e_snare', range: 14, mods: [{ t: 'm_engine', x: -1.2, y: 0, hp: 40, joint: 1 }], scrap: 10, value: 3, stun: 70, role: 'grappler' },
  gunship: { id: 'gunship', name: 'Gunship', hp: 520, r: 2.9, mass: 26, speed: 8, accel: 14, turn: 1.0, mesh: 'e_gunship', range: 24, mods: [{ t: 'm_turret', x: 1.42, y: 1.9, hp: 110, joint: 1.3 }, { t: 'm_turret', x: 1.42, y: -1.9, hp: 110, joint: 1.3 }, { t: 'm_mortar', x: -1.6, y: 0, hp: 110, joint: 1.4 }], scrap: 34, value: 8, stun: 240, role: 'heavy' },
  wick: { id: 'wick', name: 'Wick', hp: 900, r: 1.6, mass: 5, speed: 25, accel: 95, turn: 10, mesh: 'e_wick', range: 15, mods: [], scrap: 0, value: 10, stun: 260, role: 'ace' },
};
/** what a torn-off module becomes when it grafts onto your hull */
export const GRAFT: Record<string, { name: string; gun?: string; ammo: number; fx?: string }> = {
  lv_hook: { name: 'Old harpoon', gun: 'rail', ammo: 8 },
  m_gun: { name: 'Twin gun', gun: 'auto', ammo: 90 }, m_turret: { name: 'Siege turret', gun: 'flak', ammo: 24 }, m_mortar: { name: 'Mortar', gun: 'flak', ammo: 18 }, m_lance: { name: 'Lance', gun: 'rail', ammo: 8 },
  m_shield: { name: 'Stolen shield', ammo: 1, fx: 'shield' }, m_engine: { name: 'Hot engine', ammo: 1, fx: 'engine' }, m_repair: { name: 'Repair spool', ammo: 1, fx: 'repair' },
};
export type Cat = 'gun' | 'power' | 'cool' | 'hull' | 'drive' | 'tool' | 'kink' | 'abil';
export interface ModDef { id: string; name: string; cat: Cat; cells: [number, number][]; mass: number; pow: number; heat: number; k?: number; cost: number; cores?: number; tier: number; desc: string; eff?: Record<string, number>; gun?: string; abil?: string; kink?: string; glyph: string }
const L = (id: string, name: string, cat: Cat, w: number, h: number, mass: number, pow: number, heat: number, cost: number, tier: number, desc: string, x: Partial<ModDef> = {}): ModDef => ({ id, name, cat, cells: Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)] as [number, number]), mass, pow, heat, cost, tier, desc, glyph: '', ...x });
export const MODS: Record<string, ModDef> = Object.fromEntries([
  L('g_rivet', 'Rivet Gun', 'gun', 2, 1, 2, -2, 20, 40, 0, 'Honest bolts, honest speed. It came with the tug.', { gun: 'rivet' }),
  L('g_auto', 'Autocannon', 'gun', 2, 1, 3, -4, 32, 140, 1, 'Fast and loose. Loves cooling, hates restraint.', { gun: 'auto' }),
  L('g_scatter', 'Scattergun', 'gun', 2, 1, 3, -3, 34, 165, 1, 'Nine pellets of closing argument. Kicks everything back.', { gun: 'scatter' }),
  L('g_arc', 'Arc Welder', 'gun', 2, 1, 3, -5, 26, 190, 2, 'Short lightning that finds its own way. Runs along cables.', { gun: 'arc' }),
  L('g_flak', 'Flak Mortar', 'gun', 2, 2, 5, -4, 36, 230, 2, 'Bursts near things. Staggers crowds.', { gun: 'flak' }),
  L('g_cutter', 'Plasma Cutter', 'gun', 2, 1, 2, -6, 42, 230, 2, 'A yard tool. Slices joints, cables and personal space.', { gun: 'cutter' }),
  L('g_seeker', 'Seeker Rack', 'gun', 2, 2, 5, -5, 30, 300, 3, 'Little rockets with opinions about who to visit.', { gun: 'seeker' }),
  L('g_rail', 'Railgun', 'gun', 3, 1, 6, -8, 48, 340, 3, 'Goes through the target, the one behind, and the argument.', { gun: 'rail' }),
  L('r_pile', 'Donkey Reactor', 'power', 1, 1, 3, 8, 18, 40, 0, 'Eight honest units and a smell.', {}),
  L('r_twin', 'Twin Pile', 'power', 2, 1, 5, 19, 40, 200, 1, 'Two hearts. Runs warm.', {}),
  L('r_star', 'Bottled Star', 'power', 2, 2, 9, 48, 85, 520, 3, 'Do not open. Do not tap on the glass.', { cores: 2 }),
  L('c_fin', 'Radiator Fin', 'cool', 1, 1, 1, 0, 0, 45, 0, 'Dumps heat to space. Every open edge counts double.', { k: 1.6, eff: { rad: 1 } }),
  L('c_wing', 'Radiator Wing', 'cool', 1, 3, 2, 0, 0, 160, 1, 'Long fins. Put them on the outside.', { k: 1.8, eff: { rad: 1.25 } }),
  L('c_pipe', 'Coolant Pipe', 'cool', 1, 1, 0.6, 0, 0, 30, 0, 'Carries heat to wherever it would rather be.', { k: 7 }),
  L('c_sink', 'Heat Sink', 'cool', 1, 1, 3, 0, 0, 90, 1, 'Dead mass that drinks heat. +18 heat capacity.', { k: 2.5, eff: { cap: 18 } }),
  L('c_cryo', 'Cryo Still', 'cool', 2, 1, 3, -5, -34, 280, 2, 'Actively cold. Your engineer sleeps next to it in summer.', { k: 2.5 }),
  L('h_plate', 'Deck Plate', 'hull', 1, 1, 3, 0, 0, 40, 0, '+30 hull. Blocks heat.', { k: 0.25, eff: { hp: 30 } }),
  L('h_belt', 'Armour Belt', 'hull', 3, 1, 8, 0, 0, 170, 1, '+105 hull. Heavy. Reassuring.', { k: 0.25, eff: { hp: 105 } }),
  L('h_mender', 'Mender Swarm', 'hull', 1, 1, 1, -3, 6, 240, 2, 'Knits 2.5 hull a second when nobody has hit you lately.', { eff: { regen: 2.5 } }),
  L('h_second', 'Second Wind', 'hull', 2, 1, 3, 0, 0, 260, 2, 'One extra reel-in per sortie.', { eff: { lives: 1 } }),
  L('d_jet', 'Harbour Jet', 'drive', 1, 1, 2, -2, 12, 60, 0, '+9% speed and shove.', { eff: { speed: 0.09, thrust: 0.14 } }),
  L('d_torch', 'Torch Drive', 'drive', 2, 1, 4, -5, 30, 240, 2, '+24% speed. Kick reaches further.', { eff: { speed: 0.24, thrust: 0.3, kick: 0.2 } }),
  L('d_gyro', 'Gyro Cluster', 'drive', 1, 1, 2, -2, 4, 130, 1, 'Cancels bad balance. Kick recharges 20% faster.', { eff: { gyro: 1, kickcd: 0.2 } }),
  L('t_drum', 'Long Drum', 'tool', 1, 1, 1.5, -1, 3, 90, 1, '+35% cable length and hook speed.', { eff: { hookR: 0.35 } }),
  L('t_winch', 'Heavy Winch', 'tool', 2, 1, 4, -3, 8, 170, 1, '+60% reel and tearing strength.', { eff: { reel: 0.6 } }),
  L('t_fly', 'Flywheel', 'tool', 1, 1, 3, -2, 4, 180, 2, 'Thrown things leave 45% faster and hit like it.', { eff: { fling: 0.45 } }),
  L('t_live', 'Live Wire', 'tool', 1, 1, 1, -4, 8, 260, 2, 'Your cable burns whatever it touches.', { eff: { live: 1 } }),
  L('t_spike', 'Bumper Spikes', 'tool', 1, 1, 3, 0, 0, 140, 1, 'Kicking through things hurts them.', { eff: { ram: 1 } }),
  L('t_bellows', 'Vent Bellows', 'tool', 1, 1, 2, -1, 2, 170, 1, '+45% vent damage and reach.', { eff: { vent: 0.45 } }),
  L('t_shroud', 'Night Shroud', 'tool', 1, 1, 1, -2, 0, 190, 2, 'Harder to notice. First hit on the unaware does double.', { eff: { quiet: 1 } }),
  L('t_siphon', 'Siphon', 'tool', 1, 1, 1, -2, 0, 230, 2, 'Each kill drinks 9 heat out of you.', { eff: { siphon: 9 } }),
  L('k_split', 'Splitter Choke', 'kink', 1, 1, 1, -2, 6, 220, 2, 'Touching guns fire two extra at 55% damage.', { kink: 'split' }),
  L('k_pierce', 'Long Rifling', 'kink', 1, 1, 1, -1, 2, 160, 1, 'Touching guns pierce +2.', { kink: 'pierce' }),
  L('k_burn', 'Incendiary Feed', 'kink', 1, 1, 1, -2, 14, 190, 1, 'Touching guns set fires. Dust burns.', { kink: 'burn' }),
  L('k_frost', 'Cryo Feed', 'kink', 1, 1, 1, -2, -10, 190, 1, 'Touching guns frost targets. Frozen things shatter when struck hard.', { kink: 'frost' }),
  L('k_tap', 'Arc Tap', 'kink', 1, 1, 1, -3, 8, 240, 2, 'Every hit from touching guns jumps to a neighbour.', { kink: 'tap' }),
  L('k_mag', 'Magnet Coil', 'kink', 1, 1, 1, -3, 6, 240, 2, 'Touching guns bend their shots toward targets.', { kink: 'mag' }),
  L('k_hot', 'Hot Loader', 'kink', 1, 1, 1, -1, 12, 200, 1, 'Touching guns fire up to 60% faster as you heat up.', { kink: 'hot' }),
  L('k_cold', 'Cold Bore', 'kink', 1, 1, 1, -1, -6, 200, 1, 'Touching guns do +60% damage while you are under 35 heat.', { kink: 'cold' }),
  L('k_bounce', 'Ricochet Jacket', 'kink', 1, 1, 1, -1, 2, 170, 1, 'Touching guns bounce shots off rock and hull.', { kink: 'bounce' }),
  L('a_bollard', 'Bollard', 'abil', 1, 1, 2, -2, 5, 120, 1, 'Plant an anchor. The cable between you and it cuts.', { abil: 'bollard' }),
  L('a_polar', 'Polarity', 'abil', 1, 1, 2, -4, 8, 220, 1, 'Half a second of turning their bullets into yours.', { abil: 'polarity' }),
  L('a_cryo', 'Cryo Burst', 'abil', 1, 1, 2, -3, -8, 200, 1, 'Freeze a ring around you. Sheds 25 heat.', { abil: 'cryo' }),
  L('a_flare', 'Decoy Flare', 'abil', 1, 1, 1, -1, 4, 130, 1, 'Something hotter than you, somewhere else.', { abil: 'flare' }),
  L('a_sink', 'Sinkhole', 'abil', 2, 1, 4, -7, 16, 380, 3, 'A brief, rude gravity. Everything falls in.', { abil: 'sinkhole' }),
  L('a_echo', 'Echo', 'abil', 1, 1, 2, -6, 14, 360, 3, 'A copy of you repeats your last three seconds.', { abil: 'echo' }),
  L('a_over', 'Overclock', 'abil', 1, 1, 1, -3, 18, 240, 2, 'Four seconds: guns do not heat. Then they really do.', { abil: 'overclock' }),
  L('a_mines', 'Limpet Mines', 'abil', 1, 1, 2, -2, 6, 200, 1, 'Drop three. Hookable. Throwable. Regrettable.', { abil: 'mines' }),
  // one of each, and none of them for sale
  L('u_iron', 'The Old Harpoon', 'tool', 1, 1, 2, -1, 0, 400, 9, 'Out of her side, where somebody left it. +55% cable, +50% reel, +30% fling. There is only one.', { eff: { hookR: 0.55, reel: 0.5, fling: 0.3 } }),
  L('u_stamp', 'Auditor\'s Stamp', 'kink', 1, 1, 1, -2, 0, 400, 9, 'Touching guns fire in triplicate, and all three copies go straight through. There is only one.', { kink: 'split+pierce' }),
  L('u_heart', 'Night Watch', 'power', 1, 1, 4, 34, 24, 600, 9, 'The pile out of a Depot nobody relieved. Thirty-four units, and it hums. There is only one.', {}),
  L('u_barnacle', 'Barnacle', 'hull', 1, 1, 2, 0, -10, 600, 9, 'She left it on you. +90 hull, knits 5 a second, and it is slightly cold. There is only one.', { k: 2, eff: { hp: 90, regen: 5 } }),
  L('u_notice', 'Final Notice', 'gun', 2, 1, 4, -7, 34, 700, 9, 'A railgun with the paperwork removed. Two cells, not three. There is only one.', { gun: 'rail' }),
  L('u_relief', 'Relief', 'drive', 1, 1, 1, -2, 0, 900, 9, 'A brass bell and a very good engine. +30% speed, cools like a wing, one more reel-in. There is only one.', { eff: { speed: 0.3, thrust: 0.4, lives: 1, rad: 1.35, gyro: 1 } }),
].map(m => [m.id, m]));
export const ABIL: Record<string, { name: string; cd: number; heat: number; sfx: string }> = {
  bollard: { name: 'Bollard', cd: 7, heat: 8, sfx: 'bollard' }, polarity: { name: 'Polarity', cd: 7, heat: 10, sfx: 'polarity' }, cryo: { name: 'Cryo Burst', cd: 11, heat: -25, sfx: 'cryo' }, flare: { name: 'Decoy Flare', cd: 10, heat: 0, sfx: 'flare' },
  sinkhole: { name: 'Sinkhole', cd: 18, heat: 25, sfx: 'sinkhole' }, echo: { name: 'Echo', cd: 16, heat: 10, sfx: 'echo' }, overclock: { name: 'Overclock', cd: 18, heat: 0, sfx: 'overclock' }, mines: { name: 'Limpet Mines', cd: 9, heat: 6, sfx: 'mine_arm' },
};
/** '#' usable, '.' not. Nose is to the right. */
export const FRAMES = [
  { name: 'Harbour Rat', mesh: 'tug1', hp: 100, speed: 20, cost: 0, cores: 0, time: 0, mask: ['.##.', '####', '####', '.##.'] },
  { name: 'Coaster', mesh: 'tug2', hp: 135, speed: 21.5, cost: 260, cores: 1, time: 60, mask: ['.###.', '#####', '#####', '#####', '.###.'] },
  { name: 'Breakwater', mesh: 'tug3', hp: 180, speed: 23, cost: 700, cores: 3, time: 240, mask: ['..###.', '.#####', '######', '######', '.#####', '..###.'] },
  { name: 'Leviathan', mesh: 'tug4', hp: 240, speed: 24.5, cost: 1400, cores: 8, time: 360, mask: ['..####..', '.######.', '########', '########', '########', '.######.', '..####..'] },
  { name: 'Tenderhook', mesh: 'tug5', hp: 330, speed: 26.5, cost: 2600, cores: 18, time: 600, mask: ['...###...', '.#######.', '#########', '#########', '#########', '#########', '#########', '.#######.', '...###...'] },
];
