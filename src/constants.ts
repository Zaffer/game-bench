export const GAME_ID = 'cinderwake';
export const GAME_TITLE = 'CINDERWAKE';
export const GAME_TAGLINE =
  'Salvage a burning orbital ring, outsmart a syndicate that owns your breath, and rewire a dying tug into a god-killer.';

export const STORAGE_KEYS = {
  save: `${GAME_ID}:save-v1`,
  settings: `${GAME_ID}:settings-v1`,
  bestScores: `${GAME_ID}:scores-v1`,
  netProfile: `${GAME_ID}:net-profile-v1`,
} as const;

export const MAX_SAVE_BYTES = 450_000; // Strictly below 500 kB limit

export const NET_CONFIG = {
  appId: `${GAME_ID}:webrtc-v1`,
  roomPrefix: `${GAME_ID}:room:`,
  broadcastChannel: `${GAME_ID}:local-sync`,
} as const;

export const PALETTE = {
  bgDeep: 0x05070e,
  starAmber: 0xff8c2b,
  starCore: 0xfff0c8,
  plasmaCyan: 0x3be8ff,
  arcViolet: 0x9b6bff,
  thermalOrange: 0xff5a1f,
  kineticGold: 0xffd166,
  shieldBlue: 0x39b8ff,
  mendGreen: 0x34f5a4,
  dangerRed: 0xff2c55,
  pippinAmber: 0xffb84d,
} as const;

export const WORLD_BOUNDS = {
  radius: 68, // World units from center (arena diameter ~136 units)
  pvpRadius: 46,
} as const;
