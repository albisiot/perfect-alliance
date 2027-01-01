import { defineConfig } from 'vitest/config';
import { catalogBundlePlugin } from './scripts/lib/catalog-bundle-plugin.ts';
import { ARENA_DIR, ON_DEMAND_DIR, serviceWorkerPlugin } from './scripts/lib/service-worker-plugin.ts';

const ARENA_FILES = /(^|[\\/])src[\\/]arena[\\/]/;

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
    // Solo l'arena 3D supera i 500 kB, e si scarica a parte (D-091).
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'catalogo', test: /[\\/]src[\\/]data[\\/].+\.json$/ }],
        },
        // Arena 3D (D-091): codice, stile e modelli in una cartella a parte, scaricati solo entrando nell'arena.
        chunkFileNames: (chunk) => (chunk.moduleIds.some((id) => ARENA_FILES.test(id)) ? `${ARENA_DIR}[name]-[hash].js` : 'assets/[name]-[hash].js'),
        // Ritratti grandi (D-076) in una cartella a parte: il service worker li riconosce e non li scarica tutti
        // alla prima apertura (vedi isOnDemand in scripts/lib/service-worker-plugin.ts).
        assetFileNames: (asset) =>
          asset.originalFileNames.some((f) => /(^|[\\/])src[\\/]ui[\\/]portraits-grandi[\\/]/.test(f))
            ? `${ON_DEMAND_DIR}[name]-[hash][extname]`
            : asset.originalFileNames.some((f) => ARENA_FILES.test(f)) || asset.names.some((n) => n.endsWith('.css') && !n.startsWith('index'))
              ? `${ARENA_DIR}[name]-[hash][extname]`
              : 'assets/[name]-[hash][extname]',
      },
    },
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
