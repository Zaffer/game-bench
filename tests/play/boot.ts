// Quick human-style boot check: title -> new game -> walk/attack; screenshots in tests/out/.
import { openGame } from '../harness';
const s = await openGame({ viewport: { width: 1280, height: 720 } });
await s.sleep(1200); await s.screenshot('boot-1-title');
await s.tap('Enter'); await s.sleep(600); await s.screenshot('boot-2-after-enter');
await s.tap('Enter'); await s.sleep(1500); await s.screenshot('boot-3');
for (let i = 0; i < 8; i++) { await s.tap('Enter'); await s.sleep(350); }
await s.screenshot('boot-4');
await s.hold('KeyD', 900); await s.hold('KeyS', 700); await s.tap('KeyJ'); await s.sleep(120); await s.tap('KeyJ'); await s.sleep(300);
await s.screenshot('boot-5-play');
const o = await s.observe();
console.log('OBS', JSON.stringify(o).slice(0, 1800));
console.log('ERRORS', s.errors.slice(0, 15).join('\n').slice(0, 3000));
await s.close(); process.exit(0);
