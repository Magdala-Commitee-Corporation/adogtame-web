import react from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'

// En desarrollo, /api y /fotos se envían al ambiente dev (mismo origen que en producción).
const DEV = 'https://dev.adogtame.vieerr.xyz'
const PROXY_DEV: Record<string, ProxyOptions> = {
  '/api': { target: DEV, changeOrigin: true, cookieDomainRewrite: '' },
  '/fotos': { target: DEV, changeOrigin: true },
}

// Con `npm run dev:local`, a los `local-run.ts --conectado` de cada microservicio. Igual que el Router
// de CloudFront, quita el prefijo `/api/<servicio>`. Cada servicio sirve las fotos que guardó.
const servicio = (nombre: string, puerto: number): ProxyOptions => ({
  target: `http://127.0.0.1:${puerto}`,
  rewrite: (ruta) => ruta.replace(new RegExp(`^/api/${nombre}/?`), '/'),
})
const PROXY_LOCAL: Record<string, ProxyOptions> = {
  '/api/auth': servicio('auth', 3001),
  '/api/dogs': servicio('dogs', 3002),
  '/api/requests': servicio('requests', 3003),
  '/api/recommendation': servicio('recommendation', 3004),
  '/fotos/perfiles': { target: 'http://127.0.0.1:3001' },
  '/fotos/perros': { target: 'http://127.0.0.1:3002' },
  '/fotos/solicitudes-refugio': { target: 'http://127.0.0.1:3003' },
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    // Los servicios solo aceptan cambios que vengan de http://localhost:5173.
    strictPort: mode === 'servicios',
    proxy: mode === 'servicios' ? PROXY_LOCAL : PROXY_DEV,
  },
}))
