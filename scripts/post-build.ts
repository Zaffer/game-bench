import { copyFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Copy promo screenshots if generated into assets-promo/ so clean builds include them
const promoDir = join(process.cwd(), 'assets-promo');
const distDir = join(process.cwd(), 'dist');

for (const name of ['screen1.jpg', 'screen2.jpg', 'screen3.jpg']) {
  const src = join(promoDir, name);
  if (existsSync(src)) {
    copyFileSync(src, join(distDir, name));
  }
}

// Measure total dist/ size and verify < 20 MB constraint
function dirSize(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    total += st.isDirectory() ? dirSize(p) : st.size;
  }
  return total;
}

const bytes = dirSize(distDir);
const mb = (bytes / (1024 * 1024)).toFixed(2);
console.log(`[post-build] dist/ total size: ${mb} MB (limit: 20.00 MB)`);
if (bytes > 20 * 1024 * 1024) {
  console.error('ERROR: dist/ exceeds 20 MB limit!');
  process.exit(1);
}
