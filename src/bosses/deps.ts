// Single import surface onto the sim for the boss files.
export type { MobAttackDef, MobDef } from '../sim/defs';
export type { DamageType } from '../sim/types';
export { registerMob, registerStatus, mobDef, DEFS } from '../sim/defs';
export { applyDamage, shapeHit, staggerEnt, applyStatus, hasStatus, explode, spawnProjectile } from '../sim/combat';
export { spawnMob, mobDie, registerBrain, mobAttack, mobReady } from '../sim/mob';
export { setAnim, tickAnim, walkable, entityById } from '../sim/world';
export { propByTag, isLit, setLit } from '../sim/interact';
export { spawnWax } from '../sim/party';
export { S as SIMSTATE } from '../sim/state';
