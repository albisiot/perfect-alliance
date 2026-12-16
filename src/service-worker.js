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
 *   I file in assets/ hanno l'impronta del contenuto nel nome: quelli già salvati dalla versione prima sono
 *   identici e si copiano invece di riscaricarli, così si scarica solo ciò che è cambiato (D-042).
 */
const VERSION = __VERSION__;
const PRECACHE = __PRECACHE__;

const PREFIX = 'perfect-alliance-';
const CACHE = PREFIX + VERSION;
const NETWORK_TIMEOUT_MS = 4000;

const scope = self.registration.scope;
const SHELL = new URL('./', scope).href;
// Cartella dei file generati da Vite, tutti con l'impronta nel nome (in public/ non c'è una cartella assets).
const ASSETS = new URL('./assets/', scope).href;
// Alcuni server rispondono con «Vary: Origin»: senza ignoreVary script e stili salvati non verrebbero riconosciuti,
// perché la pagina li chiede in modalità crossorigin. È sicuro ignorarlo: sono sempre i nostri file statici.
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const previous = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
      const cache = await caches.open(CACHE);
      try {
        await Promise.all(PRECACHE.map((path) => saveFile(cache, new URL(path, scope).href, previous)));
      } catch (error) {
        await caches.delete(CACHE); // niente versioni a metà: resta quella di prima e si riproverà
        throw error;
      }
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

/** Salva un file della versione: copiato da una versione precedente se è in assets/ e c'è già, altrimenti dalla rete. */
async function saveFile(cache, url, previous) {
  if (url.startsWith(ASSETS)) {
    for (const key of previous) {
      const saved = await (await caches.open(key)).match(url, MATCH);
      if (saved) return cache.put(url, saved);
    }
  }
  // cache: 'reload' salta la cache HTTP del browser, che potrebbe avere ancora un index.html della versione prima.
  const response = await fetch(new Request(url, { cache: 'reload' }));
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  await cache.put(url, response);
}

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
