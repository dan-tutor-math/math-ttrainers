import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rollupOptions: {
      input: { panel: 'index.html', schedule: 'schedule.html' },
    },
  },
})
