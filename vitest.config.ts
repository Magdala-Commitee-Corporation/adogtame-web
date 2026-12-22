import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      // Solo la lógica sin interfaz. Las páginas y componentes se prueban de extremo a extremo (e2e/).
      include: ['src/api/{carga,cliente,errores}.ts', 'src/util/**/*.ts', 'src/sesion/salida.ts'],
      thresholds: { lines: 90, branches: 90, functions: 85 },
    },
  },
})
