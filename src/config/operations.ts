import type { EnemyType } from './enemies';

export type OperationId =
  | 'dustbreak'
  | 'blackharbor'
  | 'foundry'
  | 'frostline'
  | 'citadel'
  | 'endless';

export type WeatherType = 'dust' | 'rain' | 'embers' | 'snow' | 'ash';

export interface WaveEntry {
  type: EnemyType;
  count: number;
}

export interface WaveDef {
  title: string;
  entries: WaveEntry[];
  boss?: EnemyType;
}

export interface OperationTheme {
  groundKind: 'desert' | 'dock' | 'foundry' | 'arctic' | 'urban';
  skyColor: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  accentLightColor: number;
  weather: WeatherType;
  wallColor: number;
  propAccent: number;
}

export interface OperationDef {
  id: OperationId;
  code: string;
  title: string;
  theater: string;
  briefing: string;
  isEndless: boolean;
  halfWidth: number;
  halfDepth: number;
  layoutSeed: number;
  theme: OperationTheme;
  waves: WaveDef[];
}

export const OPERATIONS: Record<OperationId, OperationDef> = {
  dustbreak: {
    id: 'dustbreak',
    code: 'OP-01',
    title: 'DUSTBREAK',
    theater: 'AL-KHOR FORWARD OPERATING BASE',
    briefing:
      'Hostile raiders breached the desert fuel depot. Hold the perimeter, neutralize insurgent squads, and destroy the SAND VIPER armored halftrack.',
    isEndless: false,
    halfWidth: 34,
    halfDepth: 28,
    layoutSeed: 101,
    theme: {
      groundKind: 'desert',
      skyColor: 0xc99c68,
      fogColor: 0xc29564,
      fogNear: 42,
      fogFar: 110,
      sunColor: 0xfff0cc,
      sunIntensity: 2.9,
      sunPosition: [26, 44, 18],
      hemiSky: 0xffdfad,
      hemiGround: 0x6b4e32,
      hemiIntensity: 1.05,
      accentLightColor: 0xff8833,
      weather: 'dust',
      wallColor: 0x8d795e,
      propAccent: 0xd98d34,
    },
    waves: [
      {
        title: 'PERIMETER BREACH',
        entries: [
          { type: 'grunt', count: 8 },
          { type: 'breacher', count: 4 },
          { type: 'sniper', count: 1 },
        ],
      },
      {
        title: 'FLANKING SQUADS',
        entries: [
          { type: 'grunt', count: 8 },
          { type: 'breacher', count: 5 },
          { type: 'sniper', count: 2 },
          { type: 'heavy', count: 1 },
        ],
      },
      {
        title: 'HEAVY ADVANCE',
        entries: [
          { type: 'grunt', count: 7 },
          { type: 'heavy', count: 3 },
          { type: 'mortar', count: 2 },
          { type: 'drone', count: 5 },
        ],
      },
      {
        title: 'BOSS: SAND VIPER',
        entries: [
          { type: 'grunt', count: 5 },
          { type: 'breacher', count: 3 },
        ],
        boss: 'boss_sandviper',
      },
    ],
  },
  blackharbor: {
    id: 'blackharbor',
    code: 'OP-02',
    title: 'BLACKHARBOR',
    theater: 'SECTOR 7 NAVAL CONTAINER DOCK',
    briefing:
      'Stormfront midnight raid on an arms smuggling port. Watch for recon snipers between cargo stacks and eliminate the KRAKEN-IV siege rail-tank.',
    isEndless: false,
    halfWidth: 36,
    halfDepth: 28,
    layoutSeed: 207,
    theme: {
      groundKind: 'dock',
      skyColor: 0x0d1824,
      fogColor: 0x101d2b,
      fogNear: 36,
      fogFar: 98,
      sunColor: 0x9ec8ff,
      sunIntensity: 1.95,
      sunPosition: [-22, 40, 24],
      hemiSky: 0x3b6088,
      hemiGround: 0x101720,
      hemiIntensity: 1.15,
      accentLightColor: 0x38d9ff,
      weather: 'rain',
      wallColor: 0x394b5e,
      propAccent: 0x2fa8d8,
    },
    waves: [
      {
        title: 'DOCKYARD PATROL',
        entries: [
          { type: 'grunt', count: 7 },
          { type: 'sniper', count: 2 },
          { type: 'drone', count: 4 },
        ],
      },
      {
        title: 'CONTAINER AMBUSH',
        entries: [
          { type: 'breacher', count: 6 },
          { type: 'heavy', count: 2 },
          { type: 'sniper', count: 2 },
        ],
      },
      {
        title: 'ARMORED CONVOY',
        entries: [
          { type: 'grunt', count: 6 },
          { type: 'tank', count: 2 },
          { type: 'mortar', count: 2 },
        ],
      },
      {
        title: 'BOSS: KRAKEN-IV',
        entries: [
          { type: 'drone', count: 5 },
          { type: 'sniper', count: 2 },
        ],
        boss: 'boss_kraken',
      },
    ],
  },
  foundry: {
    id: 'foundry',
    code: 'OP-03',
    title: 'IRON FOUNDRY',
    theater: 'KESTREL MUNITIONS COMPLEX',
    briefing:
      'Infiltrate the active ordnance refinery. Explosive barrels line every gantry — detonate them against shield juggernauts and topple the VULCAN mech.',
    isEndless: false,
    halfWidth: 35,
    halfDepth: 29,
    layoutSeed: 319,
    theme: {
      groundKind: 'foundry',
      skyColor: 0x1c120d,
      fogColor: 0x261710,
      fogNear: 38,
      fogFar: 102,
      sunColor: 0xffa65c,
      sunIntensity: 2.35,
      sunPosition: [24, 38, -20],
      hemiSky: 0x80472a,
      hemiGround: 0x1c110c,
      hemiIntensity: 1.05,
      accentLightColor: 0xff5a18,
      weather: 'embers',
      wallColor: 0x4b3b34,
      propAccent: 0xff6e24,
    },
    waves: [
      {
        title: 'SMELTER FLOOR',
        entries: [
          { type: 'breacher', count: 6 },
          { type: 'heavy', count: 3 },
          { type: 'grunt', count: 5 },
        ],
      },
      {
        title: 'ORDNANCE BARRAGE',
        entries: [
          { type: 'mortar', count: 3 },
          { type: 'tank', count: 1 },
          { type: 'drone', count: 6 },
          { type: 'grunt', count: 6 },
        ],
      },
      {
        title: 'JUGGERNAUT PHALANX',
        entries: [
          { type: 'heavy', count: 4 },
          { type: 'tank', count: 2 },
          { type: 'sniper', count: 2 },
        ],
      },
      {
        title: 'BOSS: VULCAN MECH',
        entries: [
          { type: 'breacher', count: 4 },
          { type: 'heavy', count: 2 },
        ],
        boss: 'boss_vulcan',
      },
    ],
  },
  frostline: {
    id: 'frostline',
    code: 'OP-04',
    title: 'FROSTLINE',
    theater: 'NORTHSTAR ARCTIC RADAR ARRAY',
    briefing:
      'Whiteout conditions around the missile early-warning station. Dodge sweeping sniper optics and shoot down the VALKYRIE arctic attack gunship.',
    isEndless: false,
    halfWidth: 36,
    halfDepth: 30,
    layoutSeed: 433,
    theme: {
      groundKind: 'arctic',
      skyColor: 0x8aa8be,
      fogColor: 0x9ab7cc,
      fogNear: 38,
      fogFar: 104,
      sunColor: 0xe6f5ff,
      sunIntensity: 2.55,
      sunPosition: [-28, 42, 22],
      hemiSky: 0xcbe8ff,
      hemiGround: 0x4e6478,
      hemiIntensity: 1.25,
      accentLightColor: 0x55e2ff,
      weather: 'snow',
      wallColor: 0x677c8d,
      propAccent: 0x4bcfff,
    },
    waves: [
      {
        title: 'RADAR PERIMETER',
        entries: [
          { type: 'sniper', count: 4 },
          { type: 'grunt', count: 8 },
          { type: 'drone', count: 5 },
        ],
      },
      {
        title: 'BLIZZARD ASSAULT',
        entries: [
          { type: 'breacher', count: 7 },
          { type: 'mortar', count: 3 },
          { type: 'heavy', count: 3 },
        ],
      },
      {
        title: 'ARMORED SPEAR',
        entries: [
          { type: 'tank', count: 3 },
          { type: 'sniper', count: 3 },
          { type: 'drone', count: 6 },
        ],
      },
      {
        title: 'BOSS: VALKYRIE GUNSHIP',
        entries: [
          { type: 'drone', count: 6 },
          { type: 'sniper', count: 2 },
        ],
        boss: 'boss_valkyrie',
      },
    ],
  },
  citadel: {
    id: 'citadel',
    code: 'OP-05',
    title: 'CITADEL ZERO',
    theater: 'WAR-TORN COMMAND FORTRESS',
    briefing:
      'Final combined-arms assault into enemy High Command. Survive elite armored waves and annihilate the GOLIATH super-heavy command landship.',
    isEndless: false,
    halfWidth: 38,
    halfDepth: 30,
    layoutSeed: 547,
    theme: {
      groundKind: 'urban',
      skyColor: 0x1e2024,
      fogColor: 0x272422,
      fogNear: 40,
      fogFar: 106,
      sunColor: 0xffc694,
      sunIntensity: 2.4,
      sunPosition: [28, 44, 24],
      hemiSky: 0x736c66,
      hemiGround: 0x1c1b1a,
      hemiIntensity: 1.05,
      accentLightColor: 0xff3b2f,
      weather: 'ash',
      wallColor: 0x4c4d50,
      propAccent: 0xff4535,
    },
    waves: [
      {
        title: 'OUTER BASTION',
        entries: [
          { type: 'grunt', count: 8 },
          { type: 'heavy', count: 3 },
          { type: 'sniper', count: 3 },
        ],
      },
      {
        title: 'SHOCK BRIGADE',
        entries: [
          { type: 'breacher', count: 8 },
          { type: 'mortar', count: 4 },
          { type: 'tank', count: 2 },
        ],
      },
      {
        title: 'IMPERIAL GUARD',
        entries: [
          { type: 'heavy', count: 4 },
          { type: 'tank', count: 3 },
          { type: 'drone', count: 8 },
          { type: 'sniper', count: 3 },
        ],
      },
      {
        title: 'FINAL BOSS: GOLIATH LANDSHIP',
        entries: [
          { type: 'heavy', count: 2 },
          { type: 'grunt', count: 6 },
          { type: 'drone', count: 5 },
        ],
        boss: 'boss_goliath',
      },
    ],
  },
  endless: {
    id: 'endless',
    code: 'OPS-∞',
    title: 'ENDLESS FRONTIER',
    theater: 'CONTESTED DEMILITARIZED ZONE',
    briefing:
      'Infinite escalating combined-arms survival. Bosses deploy every 4th wave. Hold the line for maximum requisition and leaderboard glory.',
    isEndless: true,
    halfWidth: 36,
    halfDepth: 30,
    layoutSeed: 777,
    theme: {
      groundKind: 'urban',
      skyColor: 0x1b242c,
      fogColor: 0x222c36,
      fogNear: 40,
      fogFar: 108,
      sunColor: 0xffe4b8,
      sunIntensity: 2.5,
      sunPosition: [22, 46, 20],
      hemiSky: 0x6f879e,
      hemiGround: 0x232528,
      hemiIntensity: 1.15,
      accentLightColor: 0xffaa2b,
      weather: 'ash',
      wallColor: 0x4b535c,
      propAccent: 0xffaa2b,
    },
    waves: [], // procedurally generated dynamically
  },
};

export const OPERATION_ORDER: OperationId[] = [
  'dustbreak',
  'blackharbor',
  'foundry',
  'frostline',
  'citadel',
  'endless',
];

const BOSS_ROTATION: EnemyType[] = [
  'boss_sandviper',
  'boss_kraken',
  'boss_vulcan',
  'boss_valkyrie',
  'boss_goliath',
];

export function generateEndlessWave(waveNumber: number): WaveDef {
  const scale = 1 + (waveNumber - 1) * 0.18;
  const entries: WaveEntry[] = [
    { type: 'grunt', count: Math.round(5 * scale) },
    { type: 'breacher', count: Math.round(2.5 * scale) },
  ];
  if (waveNumber >= 2) entries.push({ type: 'sniper', count: Math.min(6, Math.floor(waveNumber * 0.8)) });
  if (waveNumber >= 2) entries.push({ type: 'drone', count: Math.min(10, Math.floor(waveNumber * 1.4)) });
  if (waveNumber >= 3) entries.push({ type: 'heavy', count: Math.min(6, Math.floor(waveNumber * 0.7)) });
  if (waveNumber >= 3) entries.push({ type: 'mortar', count: Math.min(5, Math.floor(waveNumber * 0.6)) });
  if (waveNumber >= 4) entries.push({ type: 'tank', count: Math.min(4, Math.floor(waveNumber * 0.45)) });

  const isBossWave = waveNumber % 4 === 0;
  const boss = isBossWave
    ? BOSS_ROTATION[(Math.floor(waveNumber / 4) - 1) % BOSS_ROTATION.length]
    : undefined;

  return {
    title: isBossWave ? `WAVE ${waveNumber} — BOSS ASSAULT` : `WAVE ${waveNumber} — HOSTILE SURGE`,
    entries,
    boss,
  };
}
