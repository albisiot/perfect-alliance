/**
 * Niente zoom durante il gioco (D-097): ingrandita, la pagina porta fuori dallo schermo pulsanti e comandi.
 * Su Android bastano `index.html` (viewport) e `app.css` (`touch-action`); Safari su iPhone e iPad ignora il limite del
 * viewport e va fermato qui, come il pizzico sul trackpad, che arriva come rotella con Ctrl. Restano gli ingrandimenti
 * scelti apposta: quello del sistema e quello del browser da menu o tastiera.
 */
export function blockZoom(target: Document = document) {
  const stop = (e: Event) => e.preventDefault();
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) target.addEventListener(type, stop, { passive: false });
  target.addEventListener('wheel', (e) => e.ctrlKey && e.preventDefault(), { passive: false });
}
