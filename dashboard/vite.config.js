import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  appType: 'spa',
  server: {
    // Dev: proxy /api to the local backend so no CORS setup is needed
    proxy: {
      '/api': 'http://localhost:3000',
      '/health': 'http://localhost:3000',
      '/analyze': 'http://localhost:3000',
      '/admin': 'http://localhost:3000',
    },
  },
})
