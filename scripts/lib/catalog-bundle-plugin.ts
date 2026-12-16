/**
 * Plugin di Vite che alleggerisce il catalogo nel file del gioco.
 *
 * - Poteri (D-042): src/data/powers.json resta completo (è generato dal master Excel e lo usano script e test),
 *   ma alcuni campi servono solo come documentazione del master e il gioco non li mostra mai: nella build si
 *   tolgono. Gli esempi Marvel/DC si tolgono solo se vuoti (lo sono sempre nel catalogo pubblicato, D-019), così
 *   una build locale con `--include-editorial` li mostra ancora nel Catalogo.
 * - Tutti i file del catalogo (D-044): scritti nel formato compatto di src/data/compact.ts, che il gioco
 *   riporta ai dati originali all'avvio (`expand` in src/data/index.ts).
 */
import type { Plugin } from 'vite';
import { compact } from '../../src/data/compact.ts';
import type { PowerDefinition, PowersFile } from '../../src/domain/types.ts';

/** Campi dei poteri che non entrano mai nel file del gioco. */
export const POWER_FIELDS_NOT_BUNDLED = ['origin', 'evidence', 'source', 'notes'] as const satisfies readonly (keyof PowerDefinition)[];

/** Campi tolti se vuoti. */
const POWER_FIELDS_DROPPED_IF_EMPTY = ['examplesMarvel', 'examplesDC'] as const satisfies readonly (keyof PowerDefinition)[];

export function slimPowers(file: PowersFile): PowersFile {
  return {
    ...file,
    powers: file.powers.map((p) => {
      const out: Partial<PowerDefinition> = { ...p };
      for (const k of POWER_FIELDS_NOT_BUNDLED) delete out[k];
      for (const k of POWER_FIELDS_DROPPED_IF_EMPTY) if (!out[k]) delete out[k];
      return out as PowerDefinition;
    }),
  };
}

/**
 * File del catalogo come entra nel gioco (ancora JSON: lo converte in modulo Vite stesso). Compatto se è più
 * corto; i file senza elenchi di oggetti uguali (es. le sinergie) restano com'erano.
 */
export function bundledCatalogFile(file: string, json: string): string {
  const parsed: unknown = JSON.parse(json);
  const data = file === 'powers.json' ? slimPowers(parsed as PowersFile) : parsed;
  const plain = JSON.stringify(data);
  const compacted = JSON.stringify(compact(data));
  return compacted.length < plain.length ? compacted : plain;
}

/** Solo in build: in sviluppo e nei test si leggono i file originali. */
export function catalogBundlePlugin(): Plugin {
  return {
    name: 'perfect-alliance-catalog-bundle',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      const m = /\/src\/data\/([^/]+\.json)$/.exec(id.split('?')[0].replace(/\\/g, '/'));
      return m ? { code: bundledCatalogFile(m[1], code), map: null } : null;
    },
  };
}
