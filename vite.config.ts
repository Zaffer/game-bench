import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'esnext',
    sourcemap: false,
    assetsInlineLimit: 4096,
  },
  server: {
    port: 4173,
    host: true,
  },
});
