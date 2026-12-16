/**
 * Plugin di Vite che genera dist/sw.js (D-040) da src/service-worker.js: a build finita elenca i file pubblicati
 * (bundle più cartella public) e ne calcola l'impronta, che diventa la versione della cache. Ogni pubblicazione
 * che cambia anche un solo file cambia quindi sw.js, e il browser installa la nuova versione.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

export type BuiltFile = { name: string; content: string | Uint8Array };

/**
 * File da salvare per l'uso offline. Esclusi: il service worker stesso, le mappe dei sorgenti e i caratteri .woff
 * (i browser che registrano un service worker usano tutti i .woff2, che sono più leggeri).
 */
export function shouldPrecache(name: string): boolean {
  return name !== 'sw.js' && !/\.(woff|map)$/.test(name);
}

/** Sostituisce versione ed elenco dei file nel modello del service worker. */
export function renderServiceWorker(template: string, files: BuiltFile[]): { source: string; version: string; precache: string[] } {
  const kept = files.filter((f) => shouldPrecache(f.name)).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const hash = createHash('sha256').update(template);
  for (const f of kept) hash.update(`\0${f.name}\0`).update(f.content);
  const version = hash.digest('hex').slice(0, 12);
  // index.html si salva con l'indirizzo da cui si apre il gioco (la cartella), lo stesso che il telefono richiede.
  const precache = kept.map((f) => (f.name === 'index.html' ? './' : f.name));
  for (const marker of ['__VERSION__', '__PRECACHE__']) {
    if (template.split(marker).length !== 2) throw new Error(`service worker: ${marker} deve comparire una sola volta nel modello`);
  }
  const source = template.replace('__VERSION__', () => JSON.stringify(version)).replace('__PRECACHE__', () => JSON.stringify(precache, null, 2));
  return { source, version, precache };
}

function listFiles(dir: string): BuiltFile[] {
  let entries;
  try {
    entries = readdirSync(dir, { recursive: true, withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((e) => e.isFile())
    .map((e) => {
      const path = join(e.parentPath, e.name);
      return { name: relative(dir, path).split(sep).join('/'), content: readFileSync(path) };
    });
}

/** `templatePath` è relativo alla radice del progetto. */
export function serviceWorkerPlugin(templatePath: string): Plugin {
  let publicDir = '';
  let template = '';
  return {
    name: 'perfect-alliance-service-worker',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
      template = resolve(config.root, templatePath);
    },
    writeBundle(options, bundle) {
      const files: BuiltFile[] = Object.values(bundle).map((o) => ({ name: o.fileName, content: o.type === 'chunk' ? o.code : o.source }));
      const names = new Set(files.map((f) => f.name));
      for (const f of publicDir ? listFiles(publicDir) : []) if (!names.has(f.name)) files.push(f);
      const { source, version, precache } = renderServiceWorker(readFileSync(template, 'utf8'), files);
      writeFileSync(join(options.dir!, 'sw.js'), source);
      this.info(`sw.js: versione ${version}, ${precache.length} file salvati per l'uso offline`);
    },
  };
}
