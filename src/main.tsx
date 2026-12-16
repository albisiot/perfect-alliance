import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
// Font dello stile Neon Eclipse, inclusi nel bundle (nessuna risorsa esterna): solo alfabeto latino e pesi usati.
import '@fontsource/exo-2/latin-400.css';
import '@fontsource/exo-2/latin-600.css';
import '@fontsource/exo-2/latin-700.css';
import '@fontsource/exo-2/latin-800.css';
import '@fontsource/orbitron/latin-600.css';
import '@fontsource/orbitron/latin-800.css';
import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/press-start-2p/latin-400.css';
import './ui/styles/app.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Gioco disponibile anche senza connessione (D-040): il service worker (dist/sw.js) salva i file sul dispositivo.
// Solo nella versione pubblicata: in sviluppo i file cambiano di continuo.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e: unknown) => console.warn('Uso offline non disponibile:', e));
  });
}
