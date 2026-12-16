import { defineConfig } from 'vitest/config';
import { catalogBundlePlugin } from './scripts/lib/catalog-bundle-plugin.ts';
import { serviceWorkerPlugin } from './scripts/lib/service-worker-plugin.ts';

// base relativo: funziona sia in locale sia su GitHub Pages (https://<utente>.github.io/<repo>/).
export default defineConfig({
  base: './',
  // Interfaccia in Preact (D-043): Vite trasforma il JSX da solo, con le funzioni di Preact al posto di quelle di React.
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  // Poteri senza i campi di sola documentazione del master (D-042); service worker per l'uso offline (D-040).
  plugins: [catalogBundlePlugin(), serviceWorkerPlugin('src/service-worker.js')],
  // File separati (D-042): catalogo e codice del gioco (con Preact, D-043). Cambiano in momenti diversi, quindi a
  // ogni aggiornamento il service worker riscarica solo quelli cambiati (di solito il codice, il più piccolo).
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'catalogo', test: /[\\/]src[\\/]data[\\/].+\.json$/ }],
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
