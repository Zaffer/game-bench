// Starting data for the registries (plain data — content modules add or override entries with the same register* calls;
// a later registration with the same id replaces the earlier one).
import { TEAM_GLOAM, TEAM_BEAST, TEAM_RIVAL, TEAM_NEUTRAL } from '../core/types';
import {
  registerWeapon, registerArt, registerMob, registerStatus, registerProjectile,
  type MoveDef, type WeaponDef, type MobDef, type MobAttackDef,
} from './defs';

// ------------------------------------------------------------------ statuses
const FIRE_LIGHT = { radius: 2.6, color: 0xff9a4a, intensity: 0.8, flicker: 0.4, z: 0.6 };
registerStatus({ id: 'burning', name: 'Burning', icon: 'icon/st_burning', good: false, dur: 4, dps: 5, dtype: 'fire', tick: 0.5, light: FIRE_LIGHT, tint: 0xffb070, blockedBy: ['wet'], cancels: ['chilled'], particle: 'ember' });
registerStatus({ id: 'wet', name: 'Soaked', icon: 'icon/st_wet', good: false, dur: 6, cancels: ['burning'], taken: { shock: 1.5, fire: 0.6, frost: 1.25 }, tint: 0xb8d4ff });
registerStatus({ id: 'oiled', name: 'Oiled', icon: 'icon/st_oiled', good: false, dur: 10, speedMul: 0.9, taken: { fire: 1.5 }, tint: 0xa89878 });
registerStatus({ id: 'chilled', name: 'Chilled', icon: 'icon/st_chilled', good: false, dur: 4, dtype: 'frost', speedMul: 0.65, tint: 0xa8d8ff, blockedBy: ['burning'] });
registerStatus({ id: 'shocked', name: 'Shocked', icon: 'icon/st_shocked', good: false, dur: 1.2, dtype: 'shock', speedMul: 0.7 });
registerStatus({ id: 'bleeding', name: 'Bleeding', icon: 'icon/st_bleeding', good: false, dur: 4, dps: 3, dtype: 'true', tick: 0.5, particle: 'blood' });
registerStatus({ id: 'staggered', name: 'Staggered', icon: 'icon/st_staggered', good: false, dur: 1 });
registerStatus({ id: 'kindled', name: 'Kindled', icon: 'icon/st_kindled', good: true, dur: 10, crit: 0.3 });
registerStatus({ id: 'winded', name: 'Winded', icon: 'icon/st_winded', good: false, dur: 1.2, speedMul: 0.85 });

// ------------------------------------------------------------------ projectiles
registerProjectile({ id: 'arrow', frames: ['proj/arrow', 'fx/arrow'], speed: 18, radius: 0.18, life: 1.3, pierce: 0, dtype: 'phys', hitSfx: 'arrow_hit', trail: 'dust' });
registerProjectile({ id: 'arrow_heavy', frames: ['proj/arrow_heavy', 'proj/arrow', 'fx/arrow'], speed: 22, radius: 0.24, life: 1.4, pierce: 2, dtype: 'phys', hitSfx: 'arrow_hit', trail: 'light', trailColor: 0xffe2a6, light: { radius: 1.6, color: 0xffe2a6, intensity: 0.5 } });
registerProjectile({ id: 'cinder_bolt', frames: ['proj/cinder', 'fx/cinder', 'proj/bolt'], speed: 14, radius: 0.24, life: 1.1, pierce: 0, dtype: 'fire', hitSfx: 'fire_start', trail: 'ember', light: { radius: 2.6, color: 0xff9a4a, intensity: 0.8, flicker: 0.3 }, ignite: true, status: { id: 'burning', dur: 4 } });
registerProjectile({ id: 'gloam_spit', frames: ['proj/gloam', 'fx/gloam'], speed: 9, radius: 0.24, life: 1.6, pierce: 0, dtype: 'gloam', hitSfx: 'hit_gloam', trail: 'gloam' });
registerProjectile({ id: 'thrown_oil', frames: ['proj/oil', 'item/oil'], speed: 11, radius: 0.22, life: 0.8, pierce: 0, dtype: 'phys', hitSfx: 'splash', status: { id: 'oiled', dur: 10 } });

// ------------------------------------------------------------------ weapons
// Times follow the feel spec: a light is ~4f windup / 3f active / 10f recovery at 60 fps, shifted per family.
function mv(m: Partial<MoveDef> & { anim: string }): MoveDef {
  return {
    windup: 0.067, active: 0.05, recovery: 0.167, shape: 'arc', arc: 1.9, range: 1.5, dmg: 1, poise: 10, knock: 2.5, lunge: 0.3,
    stamina: 9, sfx: 'swing_light', cancelDodge: 0, cancelChain: 0.35, dodgeWindup: !m.heavy, ...m,
  };
}
function weapon(w: Partial<WeaponDef> & Pick<WeaponDef, 'id' | 'name' | 'family' | 'damage' | 'light' | 'heavy'>): WeaponDef {
  return registerWeapon({
    icon: 'icon/' + w.family, dtype: 'phys', critChance: 0.06, critMult: 1.5, backstabMult: 1.75, parryWindow: 0.14,
    blockArc: 2.62, blockReduce: 0.8, blockStamina: 0.9, moveMul: 1, chargeMin: 0.22, chargeFull: 0.8, chargeMul: 1.8, ...w,
  });
}
// POLE — reach and wide sweeps; the combo ends in a long thrust. Safe spacing, modest speed.
weapon({
  id: 'lamp_glaive', name: 'Lamp-Glaive', family: 'pole', damage: 14,
  light: [
    mv({ anim: 'attack1', windup: 0.075, active: 0.058, recovery: 0.19, arc: 2.3, range: 1.95, lunge: 0.35, sfx: 'swing_pole' }),
    mv({ anim: 'attack2', windup: 0.075, active: 0.058, recovery: 0.2, arc: 2.5, range: 2.0, dmg: 1.05, lunge: 0.35, poise: 11, sfx: 'swing_pole' }),
    mv({ anim: 'attack3', windup: 0.11, active: 0.066, recovery: 0.27, shape: 'thrust', arc: 0.3, range: 2.6, width: 0.34, dmg: 1.5, poise: 18, knock: 4.5, lunge: 0.85, stamina: 12, sfx: 'swing_pole' }),
  ],
  heavy: mv({ anim: 'heavy', heavy: true, windup: 0.2, active: 0.083, recovery: 0.34, arc: 3.7, range: 2.25, dmg: 2.1, poise: 34, knock: 6, lunge: 0.5, stamina: 22, sfx: 'swing_heavy', cancelChain: 0.7, armor: 12 }),
});
// BLADE — fast, balanced, the most generous parry.
weapon({
  id: 'wick_blade', name: 'Wick-Blade', family: 'blade', damage: 12, parryWindow: 0.19, blockStamina: 0.7, critChance: 0.08,
  light: [
    mv({ anim: 'attack1', windup: 0.058, active: 0.05, recovery: 0.15, arc: 1.9, range: 1.45, lunge: 0.4 }),
    mv({ anim: 'attack2', windup: 0.058, active: 0.05, recovery: 0.15, arc: 1.9, range: 1.45, lunge: 0.4 }),
    mv({ anim: 'attack3', windup: 0.083, active: 0.058, recovery: 0.22, arc: 2.4, range: 1.55, dmg: 1.4, poise: 16, knock: 4, lunge: 0.6, stamina: 11 }),
  ],
  heavy: mv({ anim: 'heavy', heavy: true, windup: 0.17, active: 0.075, recovery: 0.3, arc: 1.7, range: 1.7, dmg: 2.0, poise: 30, knock: 5.5, lunge: 0.9, stamina: 20, sfx: 'swing_heavy', cancelChain: 0.7, armor: 10 }),
});
// MAUL — slow, shrugs off hits mid-swing, the heavy cracks the ground.
weapon({
  id: 'quarry_maul', name: 'Quarry Maul', family: 'maul', damage: 22, moveMul: 0.93, parryWindow: 0.11, blockReduce: 0.9, critMult: 1.6,
  chargeFull: 0.95, chargeMul: 2,
  light: [
    mv({ anim: 'attack1', windup: 0.15, active: 0.066, recovery: 0.3, arc: 2.0, range: 1.6, poise: 26, knock: 4.5, lunge: 0.35, stamina: 14, sfx: 'swing_heavy', dodgeWindup: false, armor: 18 }),
    mv({ anim: 'attack2', windup: 0.16, active: 0.066, recovery: 0.32, arc: 2.2, range: 1.6, dmg: 1.1, poise: 28, knock: 5, lunge: 0.35, stamina: 14, sfx: 'swing_heavy', dodgeWindup: false, armor: 18 }),
    mv({ anim: 'attack3', windup: 0.2, active: 0.075, recovery: 0.4, arc: 1.5, range: 1.7, dmg: 1.5, poise: 40, knock: 7, lunge: 0.5, stamina: 18, sfx: 'swing_heavy', dodgeWindup: false, armor: 22, heavy: true }),
  ],
  heavy: mv({ anim: 'heavy', heavy: true, windup: 0.28, active: 0.083, recovery: 0.46, arc: 1.6, range: 1.7, dmg: 2.3, poise: 60, knock: 8, lunge: 0.4, stamina: 26, sfx: 'swing_heavy', cancelChain: 0.75, armor: 30, shock: { radius: 2.3, dmg: 0.7, poise: 34 } }),
});
// KNIVES — very fast and short; backstabs are murderous; the third hit dashes through.
weapon({
  id: 'moth_knives', name: 'Moth Knives', family: 'knives', damage: 8, critChance: 0.14, backstabMult: 2.5, moveMul: 1.05, blockReduce: 0.65, parryWindow: 0.15,
  onHit: { id: 'bleeding', dur: 4, chance: 0.2 },
  light: [
    mv({ anim: 'attack1', windup: 0.042, active: 0.042, recovery: 0.11, arc: 1.5, range: 1.15, poise: 6, knock: 1.4, lunge: 0.35, stamina: 6, sfx: 'swing_knife' }),
    mv({ anim: 'attack2', windup: 0.042, active: 0.042, recovery: 0.11, arc: 1.5, range: 1.15, poise: 6, knock: 1.4, lunge: 0.35, stamina: 6, sfx: 'swing_knife' }),
    mv({ anim: 'attack3', windup: 0.066, active: 0.1, recovery: 0.2, shape: 'thrust', arc: 0.3, range: 1.3, width: 0.45, dmg: 1.6, poise: 12, knock: 2, lunge: 2.5, stamina: 10, sfx: 'swing_knife', dash: true }),
  ],
  heavy: mv({ anim: 'heavy', heavy: true, windup: 0.14, active: 0.066, recovery: 0.26, arc: 2.6, range: 1.3, dmg: 2.2, poise: 20, knock: 3.5, lunge: 0.9, stamina: 16, sfx: 'swing_knife', cancelChain: 0.6 }),
});
// BOW — hold Attack to draw, release to loose; heavy is a charged shot that pierces. Slower on your feet while drawn.
weapon({
  id: 'reed_bow', name: 'Reed Bow', family: 'bow', damage: 15, blockReduce: 0.6, parryWindow: 0.11, chargeFull: 0.9, chargeMul: 2.2, critChance: 0.1,
  bow: { drawMin: 0.12, drawFull: 0.55, drawMove: 0.55, speedMin: 13, speedMax: 22 },
  light: [mv({ anim: 'shoot', shape: 'shot', proj: 'arrow', windup: 0, active: 0, recovery: 0.16, range: 11, poise: 9, knock: 2.5, lunge: 0, stamina: 8, sfx: 'bow_release', cancelChain: 0.4 })],
  heavy: mv({ anim: 'shoot', heavy: true, shape: 'shot', proj: 'arrow_heavy', windup: 0, active: 0, recovery: 0.28, range: 13, poise: 26, knock: 5, lunge: 0, stamina: 18, sfx: 'bow_release', dodgeWindup: true }),
});

// ------------------------------------------------------------------ lantern arts
registerArt({ id: 'flare', name: 'Flare', icon: 'icon/lens_flare', cost: 1, cooldown: 4, cast: 0.12, recovery: 0.28, effect: 'flare', sfx: 'art_flare', params: { range: 4.4, arc: 1.9, damage: 12, gloamMul: 2, poise: 40, knock: 4, fear: 2 }, desc: 'Throw the shutter wide: a cone of lamplight that sears and staggers Gloam-things and kindles braziers.' });
registerArt({ id: 'bolt', name: 'Cinder Bolt', icon: 'icon/lens_bolt', cost: 1, cooldown: 1.5, cast: 0.14, recovery: 0.22, effect: 'bolt', sfx: 'art_bolt', params: { range: 9, damage: 18, poise: 14, knock: 3 }, desc: 'A thrown coal of lamp-fire. Ignites what it hits and the ground it lands on.' });

// ------------------------------------------------------------------ mobs
function atk(a: Partial<MobAttackDef> & { id: string; damage: number }): MobAttackDef {
  return { telegraph: 0.45, active: 0.1, recovery: 0.5, shape: 'arc', range: 1.2, arc: 1.7, dtype: 'phys', poise: 12, knock: 3, cooldown: 1.5, weight: 3, ...a };
}
registerMob({
  id: 'dimling', name: 'Dimling', hp: 34, speed: 3.3, radius: 0.3, height: 0.8, poise: 14, staggerTime: 0.6, team: TEAM_GLOAM, sprite: 'dimling',
  brain: 'skirmisher', sight: 8, prefRange: 3.0, weight: 2, drops: { wax: [1, 3] }, weak: { light: 1.5, fire: 1.25 }, flags: { fearsLight: true },
  attacks: [atk({ id: 'swipe', damage: 11, dtype: 'gloam', telegraph: 0.42, lunge: 1.1, cooldown: 1.4, sfx: 'swing_light' })],
});
registerMob({
  id: 'thornwolf', name: 'Thornwolf', hp: 46, speed: 4.4, radius: 0.36, height: 0.8, poise: 18, staggerTime: 0.55, team: TEAM_BEAST, sprite: 'thornwolf',
  brain: 'skirmisher', sight: 9, prefRange: 3.6, accel: 34, weight: 4, drops: { wax: [2, 4] }, weak: { fire: 1.3 },
  attacks: [atk({ id: 'pounce', damage: 14, telegraph: 0.5, active: 0.16, recovery: 0.6, shape: 'line', range: 1.1, width: 0.42, lunge: 2.4, poise: 16, knock: 4, cooldown: 2, sfx: 'growl', status: { id: 'bleeding', dur: 4, chance: 0.3 }, weight: 5 })],
});
registerMob({
  id: 'dummy', name: 'Training Dummy', hp: 400, speed: 0, radius: 0.34, height: 1.3, poise: 30, staggerTime: 0.4, team: TEAM_NEUTRAL, sprite: 'dummy',
  brain: '', mass: 0, attacks: [], hitSfx: 'hit_wood', flags: { dummy: true, regen: true, immortal: true, noKnock: true },
});
// Plain stand-ins for the rest of the shipping roster so the world can spawn them; the AI module re-registers these ids with real behaviour.
function basic(id: string, name: string, team: number, hp: number, speed: number, radius: number, dmg: number, brain: string, extra?: Partial<MobDef>): void {
  const shot = brain === 'archer';
  registerMob({
    id, name, hp, speed, radius, height: 1.2, poise: Math.round(hp * 0.4), team, sprite: id, brain, sight: 9, prefRange: shot ? 6 : 3, weight: 4,
    drops: { wax: [2, 5] }, weak: team === TEAM_GLOAM ? { light: 1.5 } : undefined, flags: team === TEAM_GLOAM ? { fearsLight: true } : undefined,
    attacks: [shot
      ? atk({ id: 'shot', damage: dmg, shape: 'shot', range: 9, minRange: 2, maxRange: 9, telegraph: 0.7, recovery: 0.6, cooldown: 2.4, proj: team === TEAM_GLOAM ? 'gloam_spit' : 'arrow', dtype: team === TEAM_GLOAM ? 'gloam' : 'phys', sfx: 'bow_release' })
      : atk({ id: 'strike', damage: dmg, dtype: team === TEAM_GLOAM ? 'gloam' : 'phys', range: 1.3 + radius, lunge: 0.8, telegraph: 0.55, cooldown: 1.8, sfx: 'swing_light' })],
    ...extra,
  });
}
basic('mourner', 'Mourner', TEAM_GLOAM, 60, 2.6, 0.34, 15, 'skirmisher');
basic('snuffer', 'Snuffer', TEAM_GLOAM, 40, 3.8, 0.3, 10, 'skirmisher');
basic('wailer', 'Wailer', TEAM_GLOAM, 38, 2.8, 0.32, 12, 'archer', { flags: { fearsLight: true, flying: true } });
basic('pallbearer', 'Pallbearer', TEAM_GLOAM, 150, 2.0, 0.5, 24, 'skirmisher', { mass: 3, weight: 8 });
basic('lurker', 'Lurker', TEAM_GLOAM, 48, 3.6, 0.32, 16, 'skirmisher');
basic('husk', 'Husk', TEAM_GLOAM, 70, 2.4, 0.34, 14, 'skirmisher');
basic('tusker', 'Tusker', TEAM_BEAST, 110, 3.4, 0.5, 20, 'skirmisher', { mass: 2.5, weight: 8 });
basic('poacher_blade', 'Poacher', TEAM_RIVAL, 64, 3.4, 0.32, 14, 'skirmisher');
basic('poacher_bow', 'Poacher Archer', TEAM_RIVAL, 46, 3.2, 0.32, 13, 'archer');
