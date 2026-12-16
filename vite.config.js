import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'
import { fileURLToPath, URL } from 'url'

// The Cloudflare plugin runs worker/index.js (from wrangler.jsonc) in the Workers
// runtime during `vite dev`, so local /api/* requests hit the same code as production.
// Local secrets go in .dev.vars (gitignored).
export default defineConfig({
  plugins: [react(), cloudflare()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
