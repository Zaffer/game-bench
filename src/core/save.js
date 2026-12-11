// Cross-Device Save Manager: 3 Local Slots, Checksummed Transfer Code, JSON Export/Import, URL Hash Share

const PREFIX = 'ashen_crown_save_v1_slot_';

function crc16(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i);
    for (let j = 0; j < 8; j++) {
      crc = (crc & 1) ? ((crc >>> 1) ^ 0xa001) : (crc >>> 1);
    }
  }
  return crc.toString(16).padStart(4, '0').toUpperCase();
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64Utf8(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function serializeGameState(game) {
  return {
    version: 1,
    savedAt: Date.now(),
    slot: game.saveSlot || 0,
    player: {
      x: Number(game.player.x.toFixed(2)),
      y: Number(game.player.y.toFixed(2)),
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
    inventory: game.inventory,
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
    stats: game.stats,
  };
}

export function saveToSlot(game, slot = 0) {
  try {
    const data = serializeGameState(game);
    data.slot = slot;
    localStorage.setItem(PREFIX + slot, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadFromSlot(slot = 0) {
  try {
    const raw = localStorage.getItem(PREFIX + slot);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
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
    };
  });
}

export function deleteSlot(slot) {
  try {
    localStorage.removeItem(PREFIX + slot);
  } catch {
    // ignore
  }
}

export function exportSaveCode(game) {
  const json = JSON.stringify(serializeGameState(game));
  const b64 = toBase64Utf8(json);
  const chk = crc16(b64);
  return `ASHEN1:${chk}:${b64}`;
}

export function parseSaveCode(code) {
  const trimmed = (code || '').trim();
  if (trimmed.startsWith('{')) {
    const obj = JSON.parse(trimmed);
    if (!obj || !obj.player) throw new Error('Invalid JSON save file');
    return obj;
  }
  const parts = trimmed.split(':');
  if (parts.length !== 3 || parts[0] !== 'ASHEN1') {
    throw new Error('Save code must start with ASHEN1:');
  }
  const [, chk, b64] = parts;
  if (crc16(b64) !== chk.toUpperCase()) {
    throw new Error('Save code checksum mismatch — check for missing characters.');
  }
  const json = fromBase64Utf8(b64);
  const obj = JSON.parse(json);
  if (!obj || !obj.player) throw new Error('Corrupt save payload');
  return obj;
}

export function downloadSaveFile(game) {
  const data = serializeGameState(game);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ashen-crown-lv${data.player.level}.ashen.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Draw a deterministic visual Transfer Pattern (compact scannable-style visual badge + copyable link)
export function buildShareLink(game) {
  const code = exportSaveCode(game);
  const base = window.location.origin + window.location.pathname;
  return `${base}#save=${encodeURIComponent(code)}`;
}

export function checkUrlHashSave() {
  try {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#save=')) return null;
    const code = decodeURIComponent(hash.slice(6));
    return parseSaveCode(code);
  } catch {
    return null;
  }
}
