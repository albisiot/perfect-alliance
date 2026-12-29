/*
 * Service worker di Perfect Alliance (D-040): salva il gioco sul dispositivo, così si apre anche senza connessione.
 *
 * Non è usato così com'è: in `npm run build` scripts/lib/service-worker-plugin.ts lo copia in dist/sw.js
 * inserendo in VERSION l'impronta di tutti i file pubblicati e in PRECACHE l'elenco dei file da salvare.
 * In sviluppo non viene registrato.
 *
 * - Prima apertura con la rete: salva tutti i file del gioco in una cache con il nome della versione. Quelli
 *   in assets/ appena caricati dalla pagina li prende dalla cache HTTP del browser, senza riscaricarli (D-045).
 * - Pagina del gioco: dalla rete se risponde entro NETWORK_TIMEOUT_MS (così online si vede subito l'ultima
 *   versione), altrimenti la copia salvata. Si chiede sempre al server se è cambiata: la copia che il browser
 *   tiene per 10 minuti può essere di una versione già sostituita, con script che non ci sono più (D-102).
 * - Altri file (script, stili, caratteri, icone): dalla copia salvata, che corrisponde sempre alla versione
 *   installata; se mancano, dalla rete.
 * - Nuova pubblicazione: cambia la versione, quindi questo file; il browser installa la nuova versione in
 *   sottofondo e cancella le cache vecchie del gioco (non quelle di altri siti sullo stesso dominio).
 *   I file in assets/ hanno l'impronta del contenuto nel nome: quelli già salvati dalla versione prima sono
 *   identici e si copiano invece di riscaricarli, così si scarica solo ciò che è cambiato (D-042).
 * - File scaricati quando servono (ON_DEMAND, i ritratti grandi, D-076): non si scaricano all'installazione;
 *   la prima volta che la pagina li chiede si salvano, e a ogni nuova versione si copiano quelli già salvati.
 */
const VERSION = __VERSION__;
const PRECACHE = __PRECACHE__;
const ON_DEMAND = __ON_DEMAND__;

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
      await Promise.all(ON_DEMAND.map((path) => keepSaved(cache, new URL(path, scope).href, previous)));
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

/**
 * Salva un file della versione. I file in assets/ (impronta del contenuto nel nome, quindi sempre uguali):
 * copiati da una versione precedente se c'è già, altrimenti dalla cache HTTP del browser, dove alla prima
 * apertura li ha appena messi la pagina (D-045); solo se mancano anche lì, dalla rete. Gli altri file (pagina,
 * icone, manifest) hanno sempre lo stesso nome: si saltano la cache HTTP, che potrebbe avere ancora un
 * index.html della versione prima.
 */
async function saveFile(cache, url, previous) {
  const immutable = url.startsWith(ASSETS);
  if (immutable) {
    for (const key of previous) {
      const saved = await (await caches.open(key)).match(url, MATCH);
      if (saved) return cache.put(url, saved);
    }
  }
  let response = await fetch(new Request(url, { cache: immutable ? 'default' : 'reload' }));
  // Un errore rimasto nella cache HTTP (es. un file chiesto prima che la pubblicazione fosse completa) non conta.
  if (!response.ok && immutable) response = await fetch(new Request(url, { cache: 'reload' }));
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  await cache.put(url, response);
}

/** File scaricato quando serve: se una versione precedente l'aveva già salvato lo si copia, senza usare la rete. */
async function keepSaved(cache, url, previous) {
  for (const key of previous) {
    const saved = await (await caches.open(key)).match(url, MATCH);
    if (saved) return cache.put(url, saved);
  }
}

/**
 * Pagina del gioco: dalla rete se risponde in tempo, altrimenti la copia salvata. Con 'no-cache' il browser chiede
 * al server se la pagina è cambiata e la riscarica solo in quel caso (D-102).
 */
async function openGame(request) {
  const network = fetch(request, { cache: 'no-cache' });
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
