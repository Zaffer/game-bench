// Arsenal data. Primaries have endless reserves and live on reload discipline; specials spend found ammunition.
export const W = {
  carbine: { name: 'KR-4 CARBINE', cls: 'primary', arm: 'carbine', dmg: 21, rpm: 690, spread: 0.03, bloom: 0.012, mag: 32, reload: 1.45, speed: 82, range: 27, kick: 0.55, shake: 0.05, knock: 2.2, len: 0.85, w: 0.07, snd: 'carbine', color: '#ffc56a', flash: 1.05, desc: 'Balanced. Tight when tapped.', trait: ['Drilled', 'Perfect reloads hit 45% harder instead of 20%'], stats: [5, 7, 6, 7] },
  smg: { name: 'WASP SMG', cls: 'primary', arm: 'smg', dmg: 14, rpm: 1050, spread: 0.065, bloom: 0.006, mag: 40, reload: 1.15, speed: 70, range: 19, kick: 0.35, shake: 0.035, knock: 1.4, len: 0.6, w: 0.036, snd: 'smg', color: '#fff3c4', flash: 0.75, move: 1.1, desc: 'Fast hands, fast feet. Close work.', trait: ['Skirmisher', 'Rolling loads 12 rounds on the move'], stats: [3, 10, 3, 9] },
  shotgun: { name: 'BREACHER 12', cls: 'primary', arm: 'shotgun', dmg: 15, pellets: 9, rpm: 118, spread: 0.17, bloom: 0, mag: 7, reload: 0.42, shells: 1, speed: 66, range: 13, kick: 1.5, shake: 0.2, knock: 8, len: 0.85, w: 0.05, snd: 'shotgun', color: '#ffb050', flash: 1.7, semi: 0, desc: 'Moves people. Turns doors into weather.', trait: ['Shell by shell', 'Firing cuts the reload short. Floors anyone inside 5 m'], stats: [10, 2, 2, 5] },
  lmg: { name: 'M91 SAW', cls: 'primary', arm: 'lmg', dmg: 23, rpm: 780, spread: 0.055, bloom: 0.004, mag: 110, reload: 3.1, speed: 80, range: 27, kick: 0.6, shake: 0.065, knock: 2.8, len: 0.95, w: 0.092, snd: 'lmg', color: '#ff8a2a', flash: 1.2, move: 0.84, hold: 'hip', desc: 'A long sentence. Reload behind something.', trait: ['Suppression', 'Pins riflemen in cover. Tightens the longer it runs'], stats: [6, 8, 6, 2] },
  dmr: { name: 'LONGBOW DMR', cls: 'primary', arm: 'dmr', dmg: 88, rpm: 175, spread: 0.006, bloom: 0.03, mag: 10, reload: 1.7, speed: 120, range: 38, kick: 1.2, shake: 0.14, knock: 6, pierce: 2, len: 1.1, w: 0.06, snd: 'dmr', color: '#cfe8ff', flash: 1.3, desc: 'One round, one line of men.', trait: ['Held breath', 'Stand still half a second for double damage'], stats: [9, 2, 10, 5] },
  launcher: { name: 'M32 THUMPER', cls: 'special', arm: 'launcher', dmg: 105, splash: 3.6, rpm: 165, spread: 0.02, mag: 6, ammo: 18, reload: 2.5, speed: 24, range: 22, kick: 1.3, shake: 0.12, len: 0.7, kind: 'gl', snd: 'thump', color: '#ffb050', flash: 1.1, desc: 'Bounces round corners.', stats: [9, 3, 5, 4] },
  rocket: { name: 'RPG-9 HAMMER', cls: 'special', arm: 'rocket', dmg: 340, splash: 4.4, rpm: 60, spread: 0.008, mag: 1, ammo: 6, reload: 1.7, speed: 34, range: 42, kick: 2, shake: 0.3, len: 0.95, kind: 'rocket', snd: 'rocket', color: '#ffa04a', flash: 2, hold: 'shoulder', desc: 'For things with engines.', stats: [10, 1, 9, 2] },
  flamer: { name: 'DRAGON F-2', cls: 'special', arm: 'flamer', dmg: 15, rpm: 1100, spread: 0.14, mag: 130, ammo: 260, reload: 2.4, speed: 18, range: 10, kick: 0.12, shake: 0.03, len: 0.85, kind: 'flame', snd: 'flame', color: '#ff8a26', hold: 'hip', desc: 'Area denial, area being them.', stats: [7, 9, 1, 5] },
  minigun: { name: 'M134 BUZZSAW', cls: 'special', arm: 'minigun', dmg: 24, rpm: 2100, spread: 0.075, bloom: 0, mag: 300, ammo: 300, reload: 3.6, speed: 82, range: 27, kick: 0.5, shake: 0.09, knock: 3, len: 0.95, w: 0.065, snd: 'minigun', color: '#ffb050', flash: 1.5, move: 0.68, spin: 0.55, hold: 'hip', desc: 'Spin it up before the corner.', stats: [7, 10, 6, 1] },
  rail: { name: 'LANCE EM RIFLE', cls: 'special', arm: 'rail', dmg: 420, rpm: 58, spread: 0, mag: 3, ammo: 9, reload: 2.3, speed: 0, range: 50, kick: 2.2, shake: 0.32, len: 1.05, kind: 'rail', pierce: 99, charge: 0.4, snd: 'rail', color: '#7fe9ff', flash: 2.4, desc: 'Through the wall, and the next one.', stats: [10, 1, 10, 3] },
  pistol: { name: 'P11 SIDEARM', cls: 'side', arm: 'pistol', dmg: 26, rpm: 330, spread: 0.02, bloom: 0.02, mag: 14, reload: 0.9, speed: 74, range: 22, kick: 0.6, shake: 0.05, knock: 2, len: 0.42, w: 0.05, snd: 'pistol', color: '#ffd27a', flash: 0.8, hold: 'pistol', desc: 'It always works.', stats: [5, 4, 5, 8] },
};
for (const k in W) W[k].id = k;
export const PRIMARIES = ['carbine', 'smg', 'shotgun', 'lmg', 'dmr'];
export const SPECIALS = ['launcher', 'rocket', 'flamer', 'minigun', 'rail'];

// Fire support. Charge fills from kills; danger-close kills refund it.
export const SUPPORT = {
  mortar: { name: 'MORTAR FIRE MISSION', short: 'MORTAR', cost: 44, icon: 'mortar', r: 6.5, desc: 'Nine rounds, six metres, three seconds out.' },
  gunrun: { name: 'GUN RUN', short: 'GUN RUN', cost: 72, icon: 'gunrun', r: 3.2, strip: 20, desc: 'A strafing pass along your line of aim.' },
  sentry: { name: 'SENTRY GUN', short: 'SENTRY', cost: 48, icon: 'sentry', r: 1.2, desc: 'Drops in, holds a corner for 35 seconds.' },
  resupply: { name: 'RESUPPLY DROP', short: 'RESUPPLY', cost: 34, icon: 'resupply', r: 1.4, desc: 'Plates, a medkit and special ammunition.' },
};
export const SUPPORT_ORDER = ['mortar', 'gunrun', 'sentry', 'resupply', 'smoke', 'mines', 'fpv'];
Object.assign(SUPPORT, {
  smoke: { name: 'SMOKE SCREEN', short: 'SMOKE', cost: 22, icon: 'smoke', r: 5.5, desc: 'Ten seconds nobody can aim through.' },
  mines: { name: 'CLAYMORE LINE', short: 'MINES', cost: 28, icon: 'mines', r: 1.0, strip: 9, across: 1, desc: 'Five across the way they are coming.' },
  fpv: { name: 'FPV DRONE', short: 'FPV', cost: 34, icon: 'fpv', r: 1.2, self: 1, desc: 'You fly it. Fire to detonate. Eight seconds of battery.' },
});
// One attachment on the primary.
export const ATTACH = {
  ext: { name: 'Extended magazine', desc: '35% more rounds before the reload' },
  comp: { name: 'Compensator', desc: 'Spread and climb cut by 45%' },
  supp: { name: 'Suppressor', desc: 'Nobody hears it past 5 m. Double damage to anyone who has not seen you' },
};

// Permanent armory upgrades, bought with requisition.
export const UPGRADES = {
  plates: { name: 'Plate carrier', desc: 'Start with, and carry, one more armour plate', max: 2, cost: [900, 2200] },
  boots: { name: 'Broken-in boots', desc: '+6% move speed, shorter roll recovery', max: 2, cost: [700, 1700] },
  hands: { name: 'Reload drill', desc: '12% faster reloads, wider perfect window', max: 3, cost: [600, 1300, 2400] },
  frags: { name: 'Frag pouch', desc: '+1 grenade carried', max: 3, cost: [500, 1100, 2000] },
  radio: { name: 'Long-range radio', desc: 'Fire support charges 15% faster', max: 3, cost: [800, 1600, 2800] },
  load: { name: 'Hot loads', desc: '+8% weapon damage', max: 3, cost: [1000, 2100, 3600] },
};
// Field perks drafted between waves in Final Protective Fire.
export const PERKS = {
  double: { name: 'Double tap', desc: 'Every fourth round fires twice' }, vamp: { name: 'Field dressing', desc: 'Kills inside 5 m restore 6 health' }, shrap: { name: 'Shrapnel', desc: 'Enemies killed by blasts burst again' },
  hot: { name: 'Tracer mix', desc: 'Rounds set targets alight after 5 hits' }, spring: { name: 'Quick feet', desc: 'Rolling recharges 40% faster and reloads 25% of the magazine' }, rico: { name: 'Ricochet', desc: 'Rounds bounce once off hard cover' },
  ghost: { name: 'Second wind', desc: 'Once per wave, survive a killing hit' }, big: { name: 'Bigger bang', desc: '+30% blast radius' }, mag: { name: 'Taped magazines', desc: '+40% magazine size' }, dc: { name: 'Danger close', desc: 'Blasts never hurt you, and heal 2 per kill' },
  first: { name: 'First round', desc: 'The first round of every magazine hits four times as hard' }, split: { name: 'Cluster frags', desc: 'Frags break into three more' }, scav: { name: 'Scavenger', desc: 'One kill in ten hands you a plate' }, calm: { name: 'Steady nerves', desc: 'Close calls last twice as long and refill the magazine' }, cheap: { name: 'Priority net', desc: 'Fire support costs a quarter less' },
  sentry2: { name: 'Battle buddy', desc: 'A sentry deploys free at each wave' }, kev: { name: 'Trauma plates', desc: '+1 plate, refilled each wave' }, tempo: { name: 'Tempo', desc: '+3% fire rate per multiplier step' }, pierce: { name: 'Steel core', desc: 'Rounds pierce one more body' },
};

// Conditions, offered on any operation already finished. Each adds a quarter to the score and the pay.
export const CONDITIONS = {
  dark: { name: 'After dark', desc: 'Lights out. You have a torch' },
  crowd: { name: 'Full strength', desc: 'Half as many again, everywhere' },
  silence: { name: 'Radio silence', desc: 'No fire support' },
  paper: { name: 'Paper armour', desc: 'No plates, sixty health' },
};
