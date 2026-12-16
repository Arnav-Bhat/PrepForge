import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  plugins: [react(), tailwind()],
  build: {
    rollupOptions: {
      output: { manualChunks: { database: ['dexie', 'dexie-react-hooks'], validation: ['zod'] } },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
})
