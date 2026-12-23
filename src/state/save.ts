import { MAX_SAVE_BYTES, STORAGE_KEYS } from '../constants';
import type { GameSettings, SaveData } from '../types';
import { getStarterPlacedModules } from './modules';

export function createDefaultSave(): SaveData {
  const now = Date.now();
  return {
    version: 1,
    createdAt: now,
    updatedAt: now,
    scrap: 95,
    starGlass: 0,
    cryoCoolant: 1,
    chassisTier: 1,
    completedMissions: [],
    currentMissionId: 'm1_rust_and_debt',
    mainStoryCompleted: false,
    endgameUnlocked: false,
    abyssalBestWave: 0,
    pvpWins: 0,
    helixBestTier: 0,
    helixBestScore: 0,
    unlockedModules: ['reactor_scrap', 'wpn_rust_cannon', 'thruster_tug', 'shield_scrap', 'sec_emp_torpedo'],
    placedModules: getStarterPlacedModules(),
    foundryJobs: [],
    crewRapport: {
      sera: 1,
      orin: 1,
      maren: 1,
      pippin: 2,
    },
    seenDialogues: [],
    unlockedHats: ['none', 'hardhat'],
    equippedHat: 'hardhat',
    pippinPetCount: 0,
    pippinBuffUntil: 0,
    loreUnlocked: ['log_ring_quarantine'],
    totalKills: 0,
    totalParries: 0,
    totalCombos: 0,
  };
}

export function createDefaultSettings(): GameSettings {
  const isMobile = typeof window !== 'undefined' && (window.innerWidth < 820 || 'ontouchstart' in window);
  return {
    graphics: isMobile ? 'medium' : 'high',
    masterVolume: 0.78,
    musicVolume: 0.52,
    sfxVolume: 0.88,
    screenShake: 0.85,
    aimAssist: isMobile,
    autoFireTouch: true,
    rumble: true,
    deadzone: 0.14,
    tvMode: typeof window !== 'undefined' && window.innerWidth >= 1920 && window.innerHeight >= 1000 && !isMobile,
    showFps: false,
    invertY: false,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.save);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      crewRapport: { ...def.crewRapport, ...(parsed.crewRapport ?? {}) },
      unlockedModules: Array.isArray(parsed.unlockedModules) ? parsed.unlockedModules : def.unlockedModules,
      placedModules: Array.isArray(parsed.placedModules) && parsed.placedModules.length > 0 ? parsed.placedModules : def.placedModules,
      foundryJobs: Array.isArray(parsed.foundryJobs) ? parsed.foundryJobs : [],
      completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
      seenDialogues: Array.isArray(parsed.seenDialogues) ? parsed.seenDialogues : [],
      unlockedHats: Array.isArray(parsed.unlockedHats) ? parsed.unlockedHats : def.unlockedHats,
      loreUnlocked: Array.isArray(parsed.loreUnlocked) ? parsed.loreUnlocked : def.loreUnlocked,
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveData): boolean {
  try {
    save.updatedAt = Date.now();
    // Keep foundry jobs list pruned so save stays well under 500 kB
    if (save.foundryJobs.length > 32) {
      save.foundryJobs = save.foundryJobs.slice(-32);
    }
    const serialized = JSON.stringify(save);
    if (serialized.length > MAX_SAVE_BYTES) {
      console.warn('[Cinderwake] Save size exceeded budget, pruning history');
      save.foundryJobs = save.foundryJobs.filter((j) => !j.claimed).slice(-12);
    }
    localStorage.setItem(STORAGE_KEYS.save, JSON.stringify(save));
    return true;
  } catch (err) {
    console.warn('[Cinderwake] Failed to write localStorage save:', err);
    return false;
  }
}

export function clearOwnSave(): void {
  // Strictly delete ONLY our own cinderwake: keys!
  localStorage.removeItem(STORAGE_KEYS.save);
  localStorage.removeItem(STORAGE_KEYS.bestScores);
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return createDefaultSettings();
    return { ...createDefaultSettings(), ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return createDefaultSettings();
  }
}

export function persistSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore quota error
  }
}

export function getSaveSizeBytes(): number {
  const s1 = localStorage.getItem(STORAGE_KEYS.save) ?? '';
  const s2 = localStorage.getItem(STORAGE_KEYS.settings) ?? '';
  return s1.length + s2.length;
}
