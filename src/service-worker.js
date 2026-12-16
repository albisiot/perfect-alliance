/*
 * Service worker di Perfect Alliance (D-040): salva il gioco sul dispositivo, così si apre anche senza connessione.
 *
 * Non è usato così com'è: in `npm run build` scripts/lib/service-worker-plugin.ts lo copia in dist/sw.js
 * inserendo in VERSION l'impronta di tutti i file pubblicati e in PRECACHE l'elenco dei file da salvare.
 * In sviluppo non viene registrato.
 *
 * - Prima apertura con la rete: salva tutti i file del gioco in una cache con il nome della versione.
 * - Pagina del gioco: dalla rete se risponde entro NETWORK_TIMEOUT_MS (così online si vede subito l'ultima
 *   versione), altrimenti la copia salvata.
 * - Altri file (script, stili, caratteri, icone): dalla copia salvata, che corrisponde sempre alla versione
 *   installata; se mancano, dalla rete.
 * - Nuova pubblicazione: cambia la versione, quindi questo file; il browser installa la nuova versione in
 *   sottofondo e cancella le cache vecchie del gioco (non quelle di altri siti sullo stesso dominio).
 */
const VERSION = __VERSION__;
const PRECACHE = __PRECACHE__;

const PREFIX = 'perfect-alliance-';
const CACHE = PREFIX + VERSION;
const NETWORK_TIMEOUT_MS = 4000;

const scope = self.registration.scope;
const SHELL = new URL('./', scope).href;
// Alcuni server rispondono con «Vary: Origin»: senza ignoreVary script e stili salvati non verrebbero riconosciuti,
// perché la pagina li chiede in modalità crossorigin. È sicuro ignorarlo: sono sempre i nostri file statici.
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // cache: 'reload' salta la cache HTTP del browser, che potrebbe avere ancora un index.html della versione prima.
      await cache.addAll(PRECACHE.map((path) => new Request(new URL(path, scope).href, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  event.respondWith(request.mode === 'navigate' ? openGame(request) : fromCacheOrNetwork(event));
});

/** Pagina del gioco: dalla rete se risponde in tempo, altrimenti la copia salvata. */
async function openGame(request) {
  const network = fetch(request);
  network.catch(() => {}); // se vince la copia salvata, un errore di rete più tardi non va segnalato
  try {
    const response = await withTimeout(network, NETWORK_TIMEOUT_MS);
    if (response.ok) return response;
  } catch {
    // senza rete o rete troppo lenta: si apre la copia salvata
  }
  const cached = await (await caches.open(CACHE)).match(SHELL, MATCH);
  return cached ?? network;
}

/** File del gioco: dalla copia salvata; se manca, dalla rete, e lo si salva per la prossima volta. */
async function fromCacheOrNetwork(event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(event.request, MATCH);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (response.ok && response.type === 'basic') event.waitUntil(cache.put(event.request, response.clone()));
  return response;
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
