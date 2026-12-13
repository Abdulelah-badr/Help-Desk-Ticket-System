import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // API_PROXY_TARGET can be set in frontend/.env.local if the API isn't on port 5000.
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      // In development, /api calls go to the Express server.
      proxy: { '/api': env.API_PROXY_TARGET || 'http://localhost:5000' },
    },
  }
})
