// Dev tool: print a sealed save for a given story stage (for automated tests only; uses the same seal as the game).
// bun tools/mksave.js <stage> [scrap] [kit: none|mid|full]
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { load, seal } = await import('../src/core/save.js');
const { UNLOCKS } = await import('../src/game/data.js');
const S = load();
const stage = +(process.argv[2] || 1), kit = process.argv[4] || 'none';
S.stage = stage; S.scrap = +(process.argv[3] || 300); S.flags.started = true; S.storyComplete = stage >= 6;
for (let i = 1; i <= stage; i++) { S.logs['log' + i] = 'read'; for (const id of UNLOCKS[i]) S.blueprints.push(id); }
const give = (ids) => { for (const id of ids) if (!S.owned.includes(id)) S.owned.push(id); };
if (kit === 'mid') { give(['pulse', 'vector', 'ablative', 'cryo', 'fusebox', 'bubble', 'seeker', 'livewire', 'magnet']); S.framesOwned.push('mongrel'); S.frame = 'mongrel'; Object.assign(S.loadout, { primary: 'pulse', engine: 'vector', plating: 'ablative', radiator: 'cryo', reactor: 'fusebox', shield: 'bubble', secondary: 'seeker', tether: 'livewire' }); }
if (kit === 'late') { give(['pulse', 'seeker', 'heartfire', 'scream', 'sink', 'reactive', 'bastion', 'gravhook', 'lead', 'ventamp']); S.framesOwned.push('mongrel', 'dreadful'); S.frame = 'dreadful'; Object.assign(S.loadout, { primary: 'pulse', secondary: 'seeker', reactor: 'heartfire', engine: 'scream', radiator: 'sink', plating: 'reactive', shield: 'bastion', tether: 'gravhook', util1: 'lead', util2: 'ventamp' }); S.tune.pulse = 1; }
if (kit === 'full') { give(['hydra', 'swarm', 'lanterncore', 'slip', 'starve', 'bulwark', 'mirror', 'ouroboros', 'overseer', 'ventamp']); S.framesOwned.push('mongrel', 'dreadful'); S.frame = 'dreadful'; Object.assign(S.loadout, { primary: 'hydra', secondary: 'swarm', reactor: 'lanterncore', engine: 'slip', radiator: 'starve', plating: 'bulwark', shield: 'mirror', tether: 'ouroboros', util1: 'overseer', util2: 'ventamp' }); S.tune.lanterncore = 1; S.tune.mirror = -1; }
if (process.env.BP_LOADOUT) { const L = JSON.parse(process.env.BP_LOADOUT); for (const k in L) { S.loadout[k] = L[k]; if (L[k]) give([L[k]]); } S.contracts.bestThreat = 6; }
if (process.env.BP_DIFF) S.settings.difficulty = process.env.BP_DIFF;
if (process.env.BP_QUALITY) S.settings.quality = process.env.BP_QUALITY;
const d = JSON.stringify(S);
console.log(JSON.stringify({ d, h: seal(d) }));
