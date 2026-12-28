export const SAVE_PREFIX = "ironhail:";

export type Difficulty = "recruit" | "regular" | "veteran";
export type Gfx = "low" | "medium" | "high";

export interface Settings {
  difficulty: Difficulty;
  gfx: Gfx;
  volume: number;
  music: number;
  aimAssist: boolean;
  shake: boolean;
  invertY: boolean;
  tv: boolean;
  reduceMotion: boolean;
}

export interface Progress {
  unlockedMission: number;
  unlockedWeapons: string[];
  loadout: string;
  campaignComplete: boolean;
  bestSurvival: number;
  bestScore: number;
  missionsCleared: number[];
}

const defaultSettings: Settings = {
  difficulty: "regular",
  gfx: "medium",
  volume: 0.8,
  music: 0.45,
  aimAssist: true,
  shake: true,
  invertY: false,
  tv: false,
  reduceMotion: false,
};

const defaultProgress: Progress = {
  unlockedMission: 1,
  unlockedWeapons: ["carbine"],
  loadout: "carbine",
  campaignComplete: false,
  bestSurvival: 0,
  bestScore: 0,
  missionsCleared: [],
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(SAVE_PREFIX + key);
    if (!raw) return structuredClone(fallback);
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return structuredClone(fallback);
  }
}

function write(key: string, value: unknown) {
  const raw = JSON.stringify(value);
  if (raw.length > 400_000) return;
  localStorage.setItem(SAVE_PREFIX + key, raw);
}

export function loadSettings(): Settings {
  const s = read("settings", defaultSettings);
  if (!localStorage.getItem(SAVE_PREFIX + "settings")) saveSettings(s);
  return s;
}

export function saveSettings(s: Settings) {
  write("settings", s);
}

export function loadProgress(): Progress {
  const p = read("progress", defaultProgress);
  if (!p.unlockedWeapons.includes("carbine")) p.unlockedWeapons.unshift("carbine");
  return p;
}

export function saveProgress(p: Progress) {
  write("progress", p);
}

export function storageBytes(): number {
  let n = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(SAVE_PREFIX)) {
      n += k.length + (localStorage.getItem(k)?.length ?? 0);
    }
  }
  return n;
}
