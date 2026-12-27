// Lifetime tallies and commendations. Checked once at every debrief; each pays requisition the first time.
export const COMMENDATIONS = [
  { id: 'first', name: 'Wet boots', desc: 'Finish First Light', pay: 300, of: (s) => [s.done.coast ? 1 : 0, 1] },
  { id: 'all', name: 'Tour complete', desc: 'Finish all seven operations', pay: 2500, of: (s, n) => [Object.keys(s.done).length, n] },
  { id: 'stars', name: 'Highly decorated', desc: 'Three stars on every operation', pay: 4000, of: (s, n) => [Object.values(s.done).reduce((a, d) => a + d.stars, 0), n * 3] },
  { id: 'vet', name: 'Asked for it', desc: 'Finish any operation on Veteran', pay: 1500, of: (s) => [s.life.vet ?? 0, 1] },
  { id: 'dc', name: 'That was us', desc: 'One hundred danger-close kills', pay: 1500, of: (s) => [s.life.dc ?? 0, 100] },
  { id: 'kills', name: 'Regular employment', desc: 'One thousand kills', pay: 1500, of: (s) => [s.life.kills ?? 0, 1000] },
  { id: 'perfect', name: 'Muscle memory', desc: 'One hundred and fifty perfect reloads', pay: 1200, of: (s) => [s.life.perfect ?? 0, 150] },
  { id: 'close', name: 'Close calls', desc: 'Forty rolls at the last moment', pay: 1200, of: (s) => [s.life.close ?? 0, 40] },
  { id: 'bets', name: 'House money', desc: 'Win every side bet', pay: 2500, of: (s, n) => [Object.keys(s.life.bets ?? {}).length, n] },
  { id: 'intel', name: 'Light fingers', desc: 'Find all the intel', pay: 1500, of: (s, n) => [Object.values(s.life.intel ?? {}).reduce((a, b) => a + b, 0), n * 2] },
  { id: 'chain', name: 'Twenty deep', desc: 'Take the multiplier to twenty', pay: 1500, of: (s) => [s.life.chain ?? 0, 20] },
  { id: 'wave', name: 'Still here', desc: 'Hold the wire to wave ten', pay: 1500, of: (s) => [s.bestWave, 10] },
  { id: 'rush', name: 'Named and shamed', desc: 'Bring down all five named targets', pay: 2000, of: (s) => [s.bestRush ? 1 : 0, 1] },
];
export function tally(s, g, win, n) {
  const L = (s.life ??= {}), S = g.stats, add = (k, v) => (L[k] = (L[k] ?? 0) + v); s.got ??= []; add('kills', S.kills); add('dc', S.dc); add('perfect', S.perfect); add('close', S.close ?? 0); add('time', S.time); add('runs', 1); L.chain = Math.max(L.chain ?? 0, S.best); if (win && g.diffId === 'veteran' && g.mode === 'campaign') L.vet = 1; const id = g.mission.id; if (g.mode === 'campaign') { (L.intel ??= {})[id] = Math.max(L.intel[id] ?? 0, S.intel); if (win && g.mission.bet?.won(g)) (L.bets ??= {})[id] = 1; }
  const fresh = []; for (const c of COMMENDATIONS) if (!s.got.includes(c.id)) { const [a, b] = c.of(s, n); if (a >= b) { s.got.push(c.id); s.req += c.pay; fresh.push(c); } } return fresh;
}
