// QA tool: like mksave.js but lets a test mutate the state before sealing (past-dated jobs, logs, dice…).
// bun tools/mksave-qa.js <stage> <scrap> <kit: none|mid|full> "<js that mutates S; `now` = Date.now()>"
// e.g. bun tools/mksave-qa.js 3 500 mid "S.jobs.push({id:'p1',kind:'probe',what:'deep',start:now-2e6,dur:1200e3,claimed:false,data:{dest:'deep'}})"
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { load, seal } = await import('../src/core/save.js');
const { UNLOCKS } = await import('../src/game/data.js');
const S = load();
const stage = +(process.argv[2] || 1), kit = process.argv[4] || 'none';
S.stage = stage; S.scrap = +(process.argv[3] || 300); S.flags.started = true; S.storyComplete = stage >= 6;
for (let i = 1; i <= stage; i++) { S.logs['log' + i] = 'read'; for (const id of UNLOCKS[i]) S.blueprints.push(id); }
const give = (ids) => { for (const id of ids) if (!S.owned.includes(id)) S.owned.push(id); };
if (kit === 'mid') { give(['pulse', 'vector', 'ablative', 'cryo', 'fusebox', 'bubble', 'seeker', 'livewire', 'magnet']); S.framesOwned.push('mongrel'); S.frame = 'mongrel'; Object.assign(S.loadout, { primary: 'pulse', engine: 'vector', plating: 'ablative', radiator: 'cryo', reactor: 'fusebox', shield: 'bubble', secondary: 'seeker', tether: 'livewire' }); }
if (kit === 'full') { give(['hydra', 'swarm', 'lanterncore', 'slip', 'starve', 'bulwark', 'mirror', 'ouroboros', 'overseer', 'ventamp']); S.framesOwned.push('mongrel', 'dreadful'); S.frame = 'dreadful'; Object.assign(S.loadout, { primary: 'hydra', secondary: 'swarm', reactor: 'lanterncore', engine: 'slip', radiator: 'starve', plating: 'bulwark', shield: 'mirror', tether: 'ouroboros', util1: 'overseer', util2: 'ventamp' }); }
if (process.argv[5]) new Function('S', 'now', process.argv[5])(S, Date.now());
const d = JSON.stringify(S);
console.log(JSON.stringify({ d, h: seal(d) }));
