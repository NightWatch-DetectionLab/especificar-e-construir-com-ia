import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// A suíte de componentes (jsdom + Observatório) é pesada em CPU: com um worker por
// núcleo, qualquer carga externa leva os `waitFor` de 1 s e o timeout de 5 s ao limite.
// Limitar a 4 workers (nunca acima do padrão do Vitest, núcleos − 1) mantém folga.
const maxWorkers = Math.min(4, Math.max(1, availableParallelism() - 1))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    maxWorkers,
  },
})
