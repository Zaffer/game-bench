import {
  DEFAULT_SETTINGS,
  MAX_SAVE_BYTES,
  SAVE_KEY,
  SETTINGS_KEY,
  STORAGE_PREFIX,
  type SettingsData,
} from '../config';

export function loadSettings(): SettingsData {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: SettingsData): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveGamePayload<T>(payload: T): { ok: boolean; bytes: number } {
  try {
    const json = JSON.stringify(payload);
    const bytes = new Blob([json]).size;
    if (bytes > MAX_SAVE_BYTES) {
      console.warn(`[storage] Save size ${bytes} exceeds ${MAX_SAVE_BYTES} byte budget!`);
      return { ok: false, bytes };
    }
    localStorage.setItem(SAVE_KEY, json);
    return { ok: true, bytes };
  } catch {
    return { ok: false, bytes: 0 };
  }
}

export function loadGamePayload<T>(): T | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function clearKindlefellSave(): void {
  try {
    // Strictly touch ONLY our own prefix
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX) && k !== SETTINGS_KEY) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) localStorage.removeItem(k);
  } catch {
    // Ignore
  }
}

export function getSaveSizeBytes(): number {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? new Blob([raw]).size : 0;
  } catch {
    return 0;
  }
}
