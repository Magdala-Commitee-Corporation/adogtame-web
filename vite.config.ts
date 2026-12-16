import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En desarrollo, /api y /fotos se envían al ambiente dev (mismo origen que en producción).
const DEV = 'https://dev.adogtame.vieerr.xyz'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: DEV, changeOrigin: true, cookieDomainRewrite: '' },
      '/fotos': { target: DEV, changeOrigin: true },
    },
  },
})
