import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base relativo: funziona sia in locale sia su GitHub Pages (https://<utente>.github.io/<repo>/).
export default defineConfig({
  base: './',
  plugins: [react()],
  // Il catalogo (506 poteri) è incluso nel bundle: ~140 kB gzip, accettabile per un gioco offline.
  build: { chunkSizeWarningLimit: 1000 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
