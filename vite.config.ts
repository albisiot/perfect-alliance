import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { catalogBundlePlugin } from './scripts/lib/catalog-bundle-plugin.ts';
import { serviceWorkerPlugin } from './scripts/lib/service-worker-plugin.ts';

// base relativo: funziona sia in locale sia su GitHub Pages (https://<utente>.github.io/<repo>/).
export default defineConfig({
  base: './',
  // Poteri senza i campi di sola documentazione del master (D-042); service worker per l'uso offline (D-040).
  plugins: [react(), catalogBundlePlugin(), serviceWorkerPlugin('src/service-worker.js')],
  // Tre file invece di uno (D-042): React, catalogo e codice del gioco. Cambiano in momenti diversi, quindi a
  // ogni aggiornamento il service worker riscarica solo quelli cambiati (di solito il codice, il più piccolo).
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 2 },
            { name: 'catalogo', test: /[\\/]src[\\/]data[\\/].+\.json$/, priority: 1 },
          ],
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
