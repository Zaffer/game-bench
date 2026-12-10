// Global game state singleton shared by all modules.
export const G = {
  S: null,            // sprites
  map: null,          // current GameMap
  maps: {},           // id -> GameMap (world + visited dungeons)
  player: null,
  ents: [],           // monsters, npcs, pets
  projs: [],          // projectiles
  zones: [],          // telegraphed areas / ground effects
  drops: [],          // loot on the ground
  parts: [],          // particles
  floaters: [],       // floating combat text
  fx: [],             // transient sprite effects (slashes, rings)
  time: 0,            // seconds of simulated play
  dayTime: 0.34,      // 0..1 (0.25 sunrise, 0.75 sunset)
  hitstop: 0,
  paused: false,
  mode: 'title',      // title | play | dead | ending
  flags: {},          // story flags
  settings: { master: 0.8, music: 0.5, sfx: 0.8, shake: 1, assist: false, autoLoot: true, showDmg: true, uiScale: 1, mouseMode: 'auto', difficulty: 1 },
  ui: { open: null },
  agentMode: false,
  speed: 1,
  dbg: {},
};
if (typeof window !== 'undefined') window.G = G;
