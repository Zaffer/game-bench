import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  resolve: {
    alias: [{ find: /^three$/, replacement: "three/webgpu" }],
  },
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false,
    target: "es2022",
    chunkSizeWarningLimit: 4000,
  },
  server: {
    host: true,
    port: 5173,
  },
});
