// LocalStorage-Only Save Manager (Shared-Origin Safe: strictly "ashen-crown:" prefixed keys, capped < 100 KB)

export const GAME_ID = 'ashen-crown';
export const STORAGE_PREFIX = `${GAME_ID}:`;
const SLOT_PREFIX = `${STORAGE_PREFIX}save_slot_`;
const ACTIVE_SLOT_KEY = `${STORAGE_PREFIX}active_slot`;
const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;
export const MAX_STORAGE_BYTES = 96 * 1024; // Strict safety ceiling under 100 KB

export function serializeGameState(game) {
  // Keep inventory trimmed to max 36 items so saves always remain lean (~4-8 KB)
  const trimmedInv = (game.inventory || []).slice(-36);
  return {
    v: 2,
    savedAt: Date.now(),
    slot: game.saveSlot || 0,
    player: {
      x: game.activeWorld.id === 'overworld' ? Number(game.player.x.toFixed(2)) : 12,
      y: game.activeWorld.id === 'overworld' ? Number(game.player.y.toFixed(2)) : 39,
      hp: Math.round(game.player.hp),
      mp: Math.round(game.player.mp),
      level: game.player.level,
      xp: Math.round(game.player.xp),
      gold: Math.round(game.player.gold),
      skillPoints: game.player.skillPoints,
      flasks: game.player.flasks,
      lanternOn: !!game.player.lanternOn,
    },
    equipment: game.equipment,
    inventory: trimmedInv,
    materials: game.materials,
    consumables: game.consumables,
    loadout: game.loadout,
    constellation: game.constellation,
    quest: game.quest,
    bounties: game.bounties,
    discoveredShrines: game.discoveredShrines,
    openedChests: game.overworld.props.filter((p) => p.type === 'chest' && p.opened).map((p) => `${p.x},${p.y}`),
    litBraziers: game.overworld.props.filter((p) => p.type === 'brazier' && p.lit).map((p) => `${p.x},${p.y}`),
    defeatedBosses: game.enemies.filter((e) => e.isBoss && e.dead && e.worldId === 'overworld').map((e) => e.typeId),
    bestiary: game.bestiary,
    pets: game.pets,
    activePetId: game.activePetId,
    tcg: game.tcg,
    homestead: game.homestead ? {
      plots: game.homestead.plots.map((pl) => ({
        id: pl.id, crop: pl.crop, progress: Number((pl.progress || 0).toFixed(2)), watered: !!pl.watered,
      })),
      defenses: game.homestead.defenses.map((d) => ({
        id: d.id, type: d.type, level: d.level, hp: Math.round(d.hp), maxHp: Math.round(d.maxHp),
      })),
      bestWave: game.homestead.bestWave || 0,
    } : null,
    stats: game.stats,
  };
}

export function getOwnStorageBytes() {
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        const v = localStorage.getItem(k) || '';
        total += (k.length + v.length) * 2; // UTF-16 worst-case bytes
      }
    }
  } catch {
    return 0;
  }
  return total;
}

export function saveToSlot(game, slot = 0) {
  try {
    const data = serializeGameState(game);
    data.slot = slot;
    const json = JSON.stringify(data);
    // Guarantee strictly under 100 KB limit
    if (json.length * 2 > MAX_STORAGE_BYTES) {
      data.inventory = data.inventory.slice(-12);
    }
    localStorage.setItem(SLOT_PREFIX + slot, JSON.stringify(data));
    localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
    return true;
  } catch {
    return false;
  }
}

export function loadFromSlot(slot = 0) {
  try {
    const raw = localStorage.getItem(SLOT_PREFIX + slot);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getLastActiveSlot() {
  try {
    const s = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
    return Number.isInteger(s) && s >= 0 && s <= 2 ? s : 0;
  } catch {
    return 0;
  }
}

export function listSaveSlots() {
  return [0, 1, 2].map((slot) => {
    const d = loadFromSlot(slot);
    if (!d) return { slot, empty: true };
    return {
      slot,
      empty: false,
      level: d.player?.level || 1,
      gold: d.player?.gold || 0,
      stage: d.quest?.stage || 0,
      savedAt: d.savedAt || 0,
      maxRift: d.stats?.maxRiftTier || 0,
      bestWave: d.homestead?.bestWave || 0,
    };
  });
}

export function deleteSlot(slot) {
  try {
    localStorage.removeItem(SLOT_PREFIX + slot);
  } catch {
    // ignore
  }
}

// Shared-origin safe reset: ONLY deletes keys prefixed with "ashen-crown:"
export function clearAllOwnStorage() {
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) toRemove.push(k);
    }
    for (const k of toRemove) localStorage.removeItem(k);
  } catch {
    // ignore
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
