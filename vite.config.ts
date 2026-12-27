import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    // Three's renderer and shader graph share one lazy module. Keep this
    // separate from the menu and label it explicitly in build reports.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
        },
      },
    },
  },
})
