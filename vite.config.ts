import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

// Automatically injects all built hashed JS/CSS assets & WebP portraits + content-hashed CACHE_NAME into dist/sw.js!
function cinderwakeSwPrecache(): Plugin {
  return {
    name: 'cinderwake-sw-precache',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const collect = (subDir: string): string[] => {
        const full = path.join(distDir, subDir);
        if (!fs.existsSync(full)) return [];
        return fs
          .readdirSync(full)
          .filter((f) => !f.startsWith('.'))
          .sort()
          .map((f) => `./${subDir}/${f}`);
      };

      const extraUrls = [...collect('assets'), ...collect('portraits')];
      const buildHash = crypto.createHash('sha256').update(extraUrls.join('|')).digest('hex').slice(0, 8);
      let swSrc = fs.readFileSync(swPath, 'utf-8');
      swSrc = swSrc.replace(/const CACHE_NAME = 'cinderwake:[^']+';/, `const CACHE_NAME = 'cinderwake:cache-${buildHash}';`);
      const marker = '  /*__BUILD_PRECACHE__*/';
      if (swSrc.includes(marker)) {
        const injected = extraUrls.map((u) => `  '${u}',`).join('\n');
        swSrc = swSrc.replace(marker, injected);
      }
      fs.writeFileSync(swPath, swSrc, 'utf-8');
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: 'public',
  plugins: [cinderwakeSwPrecache()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          net: ['trystero/torrent'],
        },
      },
    },
  },
  server: {
    port: 4173,
    host: true,
  },
});
