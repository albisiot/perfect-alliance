import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { serviceWorkerPlugin } from './scripts/lib/service-worker-plugin.ts';

// base relativo: funziona sia in locale sia su GitHub Pages (https://<utente>.github.io/<repo>/).
export default defineConfig({
  base: './',
  // Il service worker (dist/sw.js) rende il gioco disponibile anche senza connessione (D-040).
  plugins: [react(), serviceWorkerPlugin('src/service-worker.js')],
  // Il catalogo (506 poteri) è incluso nel bundle: ~140 kB gzip, accettabile per un gioco offline.
  build: { chunkSizeWarningLimit: 1000 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
