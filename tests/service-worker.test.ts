/**
 * Uso senza connessione (D-040): generazione di dist/sw.js e comportamento del service worker,
 * eseguito in un ambiente finto (eventi, cache e rete simulati).
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isOnDemand, renderServiceWorker, shouldPrecache, type BuiltFile } from '../scripts/lib/service-worker-plugin.ts';

const TEMPLATE = readFileSync(new URL('../src/service-worker.js', import.meta.url), 'utf8');
const SCOPE = 'https://example.test/perfect-alliance/';
const FILES: BuiltFile[] = [
  { name: 'index.html', content: '<html>v1</html>' },
  { name: 'assets/index-abc123.js', content: 'console.log(1)' },
  { name: 'assets/font-xyz.woff2', content: 'woff2' },
  { name: 'assets/font-xyz.woff', content: 'woff' },
  { name: 'icons/icon-192.png', content: new Uint8Array([1, 2, 3]) },
];
/** Ritratto grande (D-076): si scarica solo quando la pagina lo chiede. */
const BIG: BuiltFile = { name: 'assets/grandi/abissa-big111.webp', content: 'grande' };

/** Rete finta; `cache` è la modalità chiesta dal service worker (es. 'reload' salta la cache HTTP del browser). */
type Network = (url: string, cache?: string) => Promise<Response>;
type FakeEvent = { waitUntil: (p: Promise<unknown>) => void; respondWith?: (r: Promise<Response>) => void; request?: unknown };

/** Risposta come la darebbe il browser per un file dello stesso sito. */
function page(body: string, status = 200, headers: Record<string, string> = {}): Response {
  const r = new Response(body, { status, headers });
  Object.defineProperty(r, 'type', { value: 'basic' });
  return r;
}

function siteNetwork(files: Record<string, string>, headers: Record<string, string> = {}): Network {
  return async (url) => (url in files ? page(files[url], 200, headers) : page('non trovato', 404));
}

/** Carica sw.js in un ambiente minimo e restituisce gli strumenti per pilotarlo; `stores` sono le cache già sul dispositivo. */
function loadWorker(source: string, network: Network, stores = new Map<string, Map<string, Response>>()) {
  const listeners = new Map<string, (e: FakeEvent) => void>();
  const requests: { url: string; cache?: string }[] = [];
  type FakeRequest = { url: string; headers?: Record<string, string> };
  const keyOf = (r: Request | string | FakeRequest) => (typeof r === 'string' ? r : r.url);
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        // Come il browser: con «Vary» la richiesta deve avere le stesse intestazioni di quella salvata (che non ne ha).
        match: async (r: string | FakeRequest, opts?: { ignoreVary?: boolean }) => {
          const res = store.get(keyOf(r));
          const varies = (res?.headers.get('vary') ?? '').split(',').map((h) => h.trim().toLowerCase());
          const sent = typeof r === 'string' ? {} : (r.headers ?? {});
          if (!opts?.ignoreVary && varies.some((h) => h in sent)) return undefined;
          return res?.clone();
        },
        put: async (r: Request | string, res: Response) => void store.set(keyOf(r), res),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const self = {
    registration: { scope: SCOPE },
    addEventListener: (type: string, fn: (e: FakeEvent) => void) => listeners.set(type, fn),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };
  const fetchFn = (r: Request | FakeRequest | string, init?: { cache?: string }) => {
    const cache = init?.cache ?? (typeof r === 'string' ? undefined : (r as Request).cache);
    requests.push(cache ? { url: keyOf(r), cache } : { url: keyOf(r) });
    return network(keyOf(r), cache);
  };
  new Function('self', 'caches', 'fetch', source)(self, caches, fetchFn);

  async function lifecycle(type: 'install' | 'activate') {
    let done: Promise<unknown> = Promise.resolve();
    listeners.get(type)!({ waitUntil: (p) => (done = p) });
    await done;
  }

  /** Simula una richiesta della pagina; undefined se il service worker la lascia al browser. */
  async function request(url: string, opts: { mode?: string; method?: string; headers?: Record<string, string> } = {}) {
    let response: Promise<Response> | undefined;
    const pending: Promise<unknown>[] = [];
    listeners.get('fetch')!({
      request: { url, method: opts.method ?? 'GET', mode: opts.mode ?? 'no-cors', headers: opts.headers },
      respondWith: (r) => (response = r),
      waitUntil: (p) => pending.push(p),
    });
    const res = response && (await response);
    await Promise.all(pending);
    return res;
  }

  return { stores, requests, self, lifecycle, request };
}

const ONLINE_V1 = siteNetwork({
  [SCOPE]: '<html>v1</html>',
  [`${SCOPE}assets/index-abc123.js`]: 'console.log(1)',
  [`${SCOPE}assets/font-xyz.woff2`]: 'woff2',
  [`${SCOPE}assets/font-xyz.woff`]: 'woff',
  [`${SCOPE}icons/icon-192.png`]: 'png',
});

async function installed(network: Network = ONLINE_V1) {
  const { source, version } = renderServiceWorker(TEMPLATE, FILES);
  const w = loadWorker(source, network);
  await w.lifecycle('install');
  await w.lifecycle('activate');
  w.requests.length = 0;
  return { ...w, cache: w.stores.get(`perfect-alliance-${version}`)! };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('generazione di sw.js', () => {
  it('salva tutti i file del gioco tranne sw.js, le mappe, i .woff e quelli da scaricare quando servono', () => {
    expect(['index.html', 'assets/a.js', 'assets/a.css', 'assets/f.woff2', 'assets/abissa-1.webp', 'icons/i.png', 'manifest.webmanifest'].every(shouldPrecache)).toBe(true);
    expect(['sw.js', 'assets/a.js.map', 'assets/f.woff', 'assets/grandi/abissa-2.webp'].some(shouldPrecache)).toBe(false);
    expect(isOnDemand('assets/grandi/abissa-2.webp')).toBe(true);
    expect(isOnDemand('assets/abissa-1.webp')).toBe(false);
    // Arena 3D (D-091): codice e modelli non si scaricano con il resto del gioco.
    expect(shouldPrecache('assets/arena/ArenaScreen-1.js')).toBe(false);
    expect(shouldPrecache('assets/arena/personaggi-1.glb')).toBe(false);
  });

  it('inserisce versione ed elenchi; index.html diventa la cartella del gioco', () => {
    const { source, precache, onDemand, version } = renderServiceWorker(TEMPLATE, [...FILES, BIG]);
    expect(precache).toEqual(['assets/font-xyz.woff2', 'assets/index-abc123.js', 'icons/icon-192.png', './']);
    expect(onDemand).toEqual([BIG.name]);
    expect(version).toMatch(/^[0-9a-f]{12}$/);
    expect(source).toContain(`const VERSION = "${version}";`);
    expect(source).not.toMatch(/__VERSION__|__PRECACHE__|__ON_DEMAND__/);
    expect(() => new Function(source)).not.toThrow();
  });

  it('la versione cambia se cambia un file e resta uguale altrimenti', () => {
    const v = (files: BuiltFile[]) => renderServiceWorker(TEMPLATE, files).version;
    expect(v(FILES)).toBe(v([...FILES].reverse()));
    expect(v(FILES.map((f) => (f.name === 'index.html' ? { ...f, content: '<html>v2</html>' } : f)))).not.toBe(v(FILES));
    expect(v(FILES.filter((f) => !f.name.endsWith('.woff')))).toBe(v(FILES));
    expect(v([...FILES, BIG])).not.toBe(v(FILES));
  });

  it('rifiuta un modello con segnaposto mancanti o ripetuti', () => {
    expect(() => renderServiceWorker('const VERSION = __VERSION__;', FILES)).toThrow(/__PRECACHE__/);
    expect(() => renderServiceWorker(`// __VERSION__\n${TEMPLATE}`, FILES)).toThrow(/__VERSION__/);
  });
});

describe('service worker', () => {
  it('all’installazione salva tutti i file: quelli in assets/ anche dalla cache HTTP del browser, gli altri dalla rete', async () => {
    const { source, version, precache } = renderServiceWorker(TEMPLATE, FILES);
    const w = loadWorker(source, ONLINE_V1);
    await w.lifecycle('install');
    // Alla prima apertura la pagina ha appena scaricato script, stili e caratteri: 'default' li riprende da lì.
    const mode = (p: string) => (p.startsWith('assets/') ? 'default' : 'reload');
    expect(w.requests).toEqual(precache.map((p) => ({ url: new URL(p, SCOPE).href, cache: mode(p) })));
    expect([...w.stores.get(`perfect-alliance-${version}`)!.keys()].sort()).toEqual(precache.map((p) => new URL(p, SCOPE).href).sort());
    expect(w.self.skipWaiting).toHaveBeenCalled();
  });

  it('all’attivazione cancella solo le versioni vecchie del gioco', async () => {
    const { source, version } = renderServiceWorker(TEMPLATE, FILES);
    const w = loadWorker(source, ONLINE_V1);
    w.stores.set('perfect-alliance-vecchia', new Map());
    w.stores.set('altro-sito', new Map());
    await w.lifecycle('install');
    await w.lifecycle('activate');
    expect([...w.stores.keys()].sort()).toEqual(['altro-sito', `perfect-alliance-${version}`]);
    expect(w.self.clients.claim).toHaveBeenCalled();
  });

  it('con la rete apre la versione più recente della pagina', async () => {
    let online = ONLINE_V1;
    const w = await installed((url) => online(url));
    online = siteNetwork({ [SCOPE]: '<html>v2</html>' });
    expect(await (await w.request(SCOPE, { mode: 'navigate' }))!.text()).toBe('<html>v2</html>');
  });

  it('dopo una pubblicazione non apre la pagina vecchia rimasta nella cache HTTP del browser (D-102)', async () => {
    // GitHub Pages dice al browser di tenere la pagina 10 minuti: `?dev`, aperto poco prima della pubblicazione,
    // darebbe ancora la pagina v1, che chiede uno script cancellato insieme alla versione vecchia: schermo bianco.
    let published = ONLINE_V1;
    const w = await installed((url, cache) => {
      if (url !== `${SCOPE}?dev`) return published(url);
      const asksServer = cache === 'no-cache' || cache === 'reload' || cache === 'no-store';
      return Promise.resolve(page(asksServer ? '<html>v2</html>' : '<html>v1</html>'));
    });
    published = siteNetwork({ [SCOPE]: '<html>v2</html>' });
    expect(await (await w.request(`${SCOPE}?dev`, { mode: 'navigate' }))!.text()).toBe('<html>v2</html>');
    // 'no-cache' chiede al server se la pagina è cambiata; se è uguale non la riscarica (a differenza di 'reload').
    expect(w.requests).toEqual([{ url: `${SCOPE}?dev`, cache: 'no-cache' }]);
  });

  it('senza rete apre la copia salvata, anche con ?dev o index.html nell’indirizzo', async () => {
    let online = true;
    const w = await installed((url) => (online ? ONLINE_V1(url) : Promise.reject(new TypeError('Failed to fetch'))));
    online = false;
    for (const url of [SCOPE, `${SCOPE}?dev`, `${SCOPE}index.html`]) {
      expect(await (await w.request(url, { mode: 'navigate' }))!.text()).toBe('<html>v1</html>');
    }
    expect(await (await w.request(`${SCOPE}assets/index-abc123.js`))!.text()).toBe('console.log(1)');
  });

  it('riconosce i file salvati anche se il server risponde con «Vary: Origin»', async () => {
    let online = true;
    const files = { [SCOPE]: '<html>v1</html>', [`${SCOPE}assets/index-abc123.js`]: 'console.log(1)', [`${SCOPE}assets/font-xyz.woff2`]: 'woff2', [`${SCOPE}icons/icon-192.png`]: 'png' };
    const withVary = siteNetwork(files, { vary: 'Origin' });
    const w = await installed((url) => (online ? withVary(url) : Promise.reject(new TypeError('Failed to fetch'))));
    online = false;
    // La pagina chiede script e stili in modalità crossorigin, con l'intestazione Origin.
    const js = await w.request(`${SCOPE}assets/index-abc123.js`, { mode: 'cors', headers: { origin: 'https://example.test' } });
    expect(await js!.text()).toBe('console.log(1)');
  });

  it('se il server risponde con un errore apre la copia salvata', async () => {
    let status = 200;
    const w = await installed((url) => (status === 200 ? ONLINE_V1(url) : Promise.resolve(page('errore', status))));
    status = 503;
    expect(await (await w.request(SCOPE, { mode: 'navigate' }))!.text()).toBe('<html>v1</html>');
  });

  it('se la rete non risponde entro 4 secondi apre la copia salvata', async () => {
    let hang = false;
    const w = await installed((url) => (hang ? new Promise<Response>(() => {}) : ONLINE_V1(url)));
    hang = true;
    vi.useFakeTimers();
    const pending = w.request(SCOPE, { mode: 'navigate' });
    await vi.advanceTimersByTimeAsync(4000);
    expect(await (await pending)!.text()).toBe('<html>v1</html>');
  });

  it('i file salvati non passano dalla rete; quelli mancanti si scaricano e si salvano', async () => {
    const w = await installed();
    await w.request(`${SCOPE}assets/index-abc123.js`);
    expect(w.requests).toEqual([]);
    const woff = `${SCOPE}assets/font-xyz.woff`;
    expect(await (await w.request(woff))!.text()).toBe('woff');
    expect(w.requests).toEqual([{ url: woff }]);
    expect(w.cache.has(woff)).toBe(true);
  });

  // Seconda pubblicazione: cambiano la pagina e lo script; carattere e icona restano uguali.
  const FILES_V2: BuiltFile[] = [{ name: 'index.html', content: '<html>v2</html>' }, { name: 'assets/index-def456.js', content: 'console.log(2)' }, ...FILES.slice(2)];
  const V2 = { [SCOPE]: '<html>v2</html>', [`${SCOPE}assets/index-def456.js`]: 'console.log(2)', [`${SCOPE}assets/font-xyz.woff2`]: 'woff2', [`${SCOPE}icons/icon-192.png`]: 'png' };

  it('a un aggiornamento riscarica solo i file cambiati e copia quelli in assets/ già salvati', async () => {
    const v1 = await installed();
    const { source, version } = renderServiceWorker(TEMPLATE, FILES_V2);
    const w = loadWorker(source, siteNetwork(V2), v1.stores);
    await w.lifecycle('install');
    // L'icona è fuori da assets/ (nome senza impronta): si riscarica anche se è uguale.
    expect(w.requests.sort((a, b) => (a.url < b.url ? -1 : 1))).toEqual([
      { url: SCOPE, cache: 'reload' },
      { url: `${SCOPE}assets/index-def456.js`, cache: 'default' },
      { url: `${SCOPE}icons/icon-192.png`, cache: 'reload' },
    ]);
    const cache = w.stores.get(`perfect-alliance-${version}`)!;
    expect([...cache.keys()].sort()).toEqual(Object.keys(V2).sort());
    expect(await cache.get(`${SCOPE}assets/font-xyz.woff2`)!.text()).toBe('woff2');
    await w.lifecycle('activate');
    expect([...w.stores.keys()]).toEqual([`perfect-alliance-${version}`]);
  });

  it('se la cache HTTP del browser ha un errore per un file in assets/, lo riscarica dalla rete', async () => {
    // Es. un 404 salvato dal browser chiedendo il file prima che la pubblicazione fosse completa.
    const js = `${SCOPE}assets/index-abc123.js`;
    const network: Network = (url, cache) => (url === js && cache === 'default' ? Promise.resolve(page('non trovato', 404)) : ONLINE_V1(url));
    const { source, version } = renderServiceWorker(TEMPLATE, FILES);
    const w = loadWorker(source, network);
    await w.lifecycle('install');
    expect(w.requests.filter((r) => r.url === js)).toEqual([
      { url: js, cache: 'default' },
      { url: js, cache: 'reload' },
    ]);
    expect(await w.stores.get(`perfect-alliance-${version}`)!.get(js)!.text()).toBe('console.log(1)');
  });

  it('se un file non si scarica l’aggiornamento non si installa e resta la versione di prima', async () => {
    const v1 = await installed();
    const before = [...v1.stores.keys()];
    const { source } = renderServiceWorker(TEMPLATE, FILES_V2);
    const { [`${SCOPE}assets/index-def456.js`]: _missing, ...partial } = V2;
    const w = loadWorker(source, siteNetwork(partial), v1.stores);
    await expect(w.lifecycle('install')).rejects.toThrow(/index-def456\.js: 404/);
    expect([...w.stores.keys()]).toEqual(before);
    expect(w.self.skipWaiting).not.toHaveBeenCalled();
  });

  it('i ritratti grandi si scaricano solo quando servono e restano salvati anche nelle versioni successive', async () => {
    const big = `${SCOPE}${BIG.name}`;
    const other = `${SCOPE}assets/grandi/nox-big222.webp`;
    const network = siteNetwork({ ...V2, [`${SCOPE}assets/index-abc123.js`]: 'console.log(1)', [big]: 'grande', [other]: 'nox' });
    const v1 = renderServiceWorker(TEMPLATE, [...FILES, BIG, { name: 'assets/grandi/nox-big222.webp', content: 'nox' }]);
    const w1 = loadWorker(v1.source, network);
    await w1.lifecycle('install');
    expect(w1.requests.map((r) => r.url)).not.toContain(big);
    await w1.lifecycle('activate');
    // La pagina mostra il ritratto grande: si scarica e si salva.
    expect(await (await w1.request(big))!.text()).toBe('grande');
    expect(w1.stores.get(`perfect-alliance-${v1.version}`)!.has(big)).toBe(true);

    // Nuova versione con lo stesso ritratto: si copia senza rete; quello mai visto resta da scaricare.
    const v2 = renderServiceWorker(TEMPLATE, [...FILES_V2, BIG, { name: 'assets/grandi/nox-big222.webp', content: 'nox' }]);
    const w2 = loadWorker(v2.source, network, w1.stores);
    await w2.lifecycle('install');
    expect(w2.requests.map((r) => r.url)).not.toContain(big);
    const cache = w2.stores.get(`perfect-alliance-${v2.version}`)!;
    expect(await cache.get(big)!.clone().text()).toBe('grande');
    expect(cache.has(other)).toBe(false);

    // Senza rete il ritratto grande già visto si apre dalla copia salvata.
    await w2.lifecycle('activate');
    const offline = loadWorker(v2.source, () => Promise.reject(new TypeError('Failed to fetch')), w2.stores);
    expect(await (await offline.request(big))!.text()).toBe('grande');
  });

  it('un ritratto grande che non c’è più nella nuova versione non viene copiato', async () => {
    const big = `${SCOPE}${BIG.name}`;
    const network = siteNetwork({ ...V2, [`${SCOPE}assets/index-abc123.js`]: 'console.log(1)', [big]: 'grande' });
    const v1 = renderServiceWorker(TEMPLATE, [...FILES, BIG]);
    const w1 = loadWorker(v1.source, network);
    await w1.lifecycle('install');
    await w1.lifecycle('activate');
    await w1.request(big);
    const v2 = renderServiceWorker(TEMPLATE, FILES_V2);
    const w2 = loadWorker(v2.source, network, w1.stores);
    await w2.lifecycle('install');
    expect(w2.stores.get(`perfect-alliance-${v2.version}`)!.has(big)).toBe(false);
  });

  it('lascia al browser le richieste fuori dal gioco e quelle che non sono letture', async () => {
    const w = await installed();
    expect(await w.request('https://example.test/altro-progetto/', { mode: 'navigate' })).toBeUndefined();
    expect(await w.request('https://altro.test/perfect-alliance/x.js')).toBeUndefined();
    expect(await w.request(`${SCOPE}assets/index-abc123.js`, { method: 'POST' })).toBeUndefined();
  });
});
