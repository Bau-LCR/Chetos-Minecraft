import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' => rutas relativas: funciona en GitHub Pages bajo /<repositorio>/
// sin importar cómo se llame el repositorio. La navegación usa HashRouter.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 700 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
