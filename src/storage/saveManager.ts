import { STORAGE_MAX_BYTES, STORAGE_PREFIX, type DifficultyId } from '../config/constants';
import type { OperationId } from '../config/operations';
import type { WeaponId } from '../config/weapons';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  screenShake: number; // 0..1
  autoFireOnStick: boolean;
  tvSafeZone: boolean;
  largeHud: boolean;
  showFps: boolean;
  vibration: boolean;
  difficulty: DifficultyId;
}

export interface OperationRecord {
  completed: boolean;
  bestScore: number;
  bestWave: number;
  bestTimeSec: number;
  rank: 'NONE' | 'F' | 'C' | 'B' | 'A' | 'S';
}

export interface PlayerProfile {
  version: number;
  credits: number;
  totalKills: number;
  totalOperationsCleared: number;
  unlockedWeapons: WeaponId[];
  weaponLevels: Record<WeaponId, number>;
  equippedWeapons: [WeaponId, WeaponId];
  unlockedOperations: OperationId[];
  records: Record<OperationId, OperationRecord>;
}

const PROFILE_KEY = `${STORAGE_PREFIX}profile`;
const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.78,
  sfxVolume: 0.85,
  musicVolume: 0.55,
  muted: false,
  graphicsQuality: 'high',
  screenShake: 0.8,
  autoFireOnStick: true,
  tvSafeZone: false,
  largeHud: false,
  showFps: false,
  vibration: true,
  difficulty: 'veteran',
};

function emptyRecord(): OperationRecord {
  return {
    completed: false,
    bestScore: 0,
    bestWave: 0,
    bestTimeSec: 0,
    rank: 'NONE',
  };
}

export function createDefaultProfile(): PlayerProfile {
  return {
    version: 1,
    credits: 500,
    totalKills: 0,
    totalOperationsCleared: 0,
    unlockedWeapons: ['carbine', 'shotgun'],
    weaponLevels: {
      carbine: 0,
      shotgun: 0,
      saw: 0,
      dmr: 0,
      grenadier: 0,
      flamer: 0,
    },
    equippedWeapons: ['carbine', 'shotgun'],
    unlockedOperations: ['dustbreak', 'blackharbor', 'foundry', 'frostline', 'citadel', 'endless'],
    records: {
      dustbreak: emptyRecord(),
      blackharbor: emptyRecord(),
      foundry: emptyRecord(),
      frostline: emptyRecord(),
      citadel: emptyRecord(),
      endless: emptyRecord(),
    },
  };
}

export class SaveManager {
  public settings: GameSettings;
  public profile: PlayerProfile;

  constructor() {
    this.settings = this.loadSettings();
    this.profile = this.loadProfile();
  }

  private safeGet(key: string): string | null {
    if (!key.startsWith(STORAGE_PREFIX)) {
      throw new Error(`Invalid localStorage key prefix: ${key}`);
    }
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private safeSet(key: string, value: string): boolean {
    if (!key.startsWith(STORAGE_PREFIX)) {
      throw new Error(`Invalid localStorage key prefix: ${key}`);
    }
    try {
      const projectedBytes = this.getStorageUsageBytes(key) + new Blob([key, value]).size;
      if (projectedBytes > STORAGE_MAX_BYTES) {
        console.warn('[SaveManager] Refusing save: exceeds 480 kB budget');
        return false;
      }
      window.localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  public getStorageUsageBytes(excludeKey?: string): number {
    let total = 0;
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (!k || !k.startsWith(STORAGE_PREFIX) || k === excludeKey) continue;
        const v = window.localStorage.getItem(k) ?? '';
        total += k.length * 2 + v.length * 2;
      }
    } catch {
      // ignore storage access issues
    }
    return total;
  }

  private loadSettings(): GameSettings {
    const raw = this.safeGet(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        masterVolume: clamp01(parsed.masterVolume, DEFAULT_SETTINGS.masterVolume),
        sfxVolume: clamp01(parsed.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
        musicVolume: clamp01(parsed.musicVolume, DEFAULT_SETTINGS.musicVolume),
        screenShake: clamp01(parsed.screenShake, DEFAULT_SETTINGS.screenShake),
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private loadProfile(): PlayerProfile {
    const defaults = createDefaultProfile();
    const raw = this.safeGet(PROFILE_KEY);
    if (!raw) return defaults;
    try {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      return {
        ...defaults,
        ...parsed,
        credits: typeof parsed.credits === 'number' && Number.isFinite(parsed.credits) ? Math.max(0, Math.floor(parsed.credits)) : defaults.credits,
        weaponLevels: { ...defaults.weaponLevels, ...(parsed.weaponLevels ?? {}) },
        unlockedWeapons: Array.isArray(parsed.unlockedWeapons) && parsed.unlockedWeapons.length > 0
          ? Array.from(new Set(parsed.unlockedWeapons))
          : defaults.unlockedWeapons,
        equippedWeapons: Array.isArray(parsed.equippedWeapons) && parsed.equippedWeapons.length === 2
          ? [parsed.equippedWeapons[0], parsed.equippedWeapons[1]]
          : defaults.equippedWeapons,
        unlockedOperations: Array.isArray(parsed.unlockedOperations) && parsed.unlockedOperations.length > 0
          ? Array.from(new Set([...defaults.unlockedOperations, ...parsed.unlockedOperations]))
          : defaults.unlockedOperations,
        records: { ...defaults.records, ...(parsed.records ?? {}) },
      };
    } catch {
      return defaults;
    }
  }

  public saveSettings(): void {
    this.safeSet(SETTINGS_KEY, JSON.stringify(this.settings));
  }

  public saveProfile(): void {
    this.safeSet(PROFILE_KEY, JSON.stringify(this.profile));
  }

  public resetProfile(): void {
    this.profile = createDefaultProfile();
    this.saveProfile();
  }

  public recordMissionResult(params: {
    opId: OperationId;
    difficulty?: DifficultyId;
    victory: boolean;
    score: number;
    wave: number;
    timeSec: number;
    kills: number;
    creditsEarned: number;
    accuracy: number;
  }): OperationRecord['rank'] {
    const p = this.profile;
    p.credits += Math.max(0, Math.floor(params.creditsEarned));
    p.totalKills += params.kills;
    if (params.victory) p.totalOperationsCleared += 1;

    const rec = p.records[params.opId] ?? emptyRecord();
    if (params.score > rec.bestScore) rec.bestScore = params.score;
    if (params.wave > rec.bestWave) rec.bestWave = params.wave;
    if (params.victory) {
      rec.completed = true;
      if (rec.bestTimeSec === 0 || params.timeSec < rec.bestTimeSec) {
        rec.bestTimeSec = Math.round(params.timeSec);
      }
    }

    const isRecruit = params.difficulty === 'recruit';
    let rank: OperationRecord['rank'] = !params.victory && params.score < 1200 ? 'F' : 'C';
    if (params.victory || params.wave >= 10) {
      if (params.accuracy >= 0.52 && ((!isRecruit && params.score >= 9000) || params.score >= 14000)) {
        rank = 'S';
      } else if (params.score >= 6000 && params.accuracy >= 0.35) {
        rank = 'A';
      } else if (params.score >= 3200) {
        rank = 'B';
      }
    } else if (params.score >= 4500) {
      rank = 'B';
    }

    const order: OperationRecord['rank'][] = ['NONE', 'F', 'C', 'B', 'A', 'S'];
    if (order.indexOf(rank) > order.indexOf(rec.rank)) {
      rec.rank = rank;
    }

    p.records[params.opId] = rec;
    this.saveProfile();
    return rank;
  }
}

function clamp01(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}
