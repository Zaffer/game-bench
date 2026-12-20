import { copyFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Copy promo cover art & screenshots if generated into assets-promo/ so clean builds include them
const promoDir = join(process.cwd(), 'assets-promo');
const distDir = join(process.cwd(), 'dist');

for (const name of ['cover.jpg', 'screen1.jpg', 'screen2.jpg', 'screen3.jpg']) {
  const src = join(promoDir, name);
  if (existsSync(src)) {
    copyFileSync(src, join(distDir, name));
  }
}

// Auto-inject Vite's hashed JS & CSS bundles AND a build-unique CACHE_NAME into dist/sw.js so stale bundles purge cleanly on every deploy!
const swPath = join(distDir, 'sw.js');
const assetsDir = join(distDir, 'assets');
if (existsSync(swPath) && existsSync(assetsDir)) {
  const bundleFiles = readdirSync(assetsDir)
    .filter((f) => f.endsWith('.js') || f.endsWith('.css'))
    .sort();
  const hashedBundles = bundleFiles.map((f) => `  './assets/${f}',`);
  if (hashedBundles.length > 0) {
    let h = 2166136261;
    for (const ch of bundleFiles.join('|')) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const buildTag = h.toString(36).slice(0, 7);
    let swText = readFileSync(swPath, 'utf8');
    swText = swText.replace("'kindlefell:v2-shell'", `'kindlefell:v2-${buildTag}'`);
    swText = swText.replace(
      "  './assets/atlas.json',\n];",
      `  './assets/atlas.json',\n${hashedBundles.join('\n')}\n];`
    );
    writeFileSync(swPath, swText, 'utf8');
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
