import { allLines } from '../src/story/script';
import { writeFileSync } from 'fs';
const L = allLines(); writeFileSync(new URL('../src/story/voice-lines.json', import.meta.url), JSON.stringify(L, null, 0)); console.log(L.length, 'lines', L.reduce((a, l) => a + l.text.length, 0), 'chars');
