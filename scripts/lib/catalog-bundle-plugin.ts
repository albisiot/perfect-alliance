/**
 * Plugin di Vite che alleggerisce il catalogo dei poteri nel file del gioco (D-042).
 *
 * src/data/powers.json resta completo (è generato dal master Excel e lo usano script e test), ma alcuni campi
 * servono solo come documentazione del master e il gioco non li mostra mai: nella build si tolgono.
 * Gli esempi Marvel/DC si tolgono solo se vuoti (lo sono sempre nel catalogo pubblicato, D-019), così una build
 * locale con `--include-editorial` li mostra ancora nel Catalogo.
 */
import type { Plugin } from 'vite';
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

/** Solo in build: in sviluppo e nei test si legge il file completo. */
export function catalogBundlePlugin(): Plugin {
  return {
    name: 'perfect-alliance-catalog-bundle',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.split('?')[0].replace(/\\/g, '/').endsWith('/src/data/powers.json')) return null;
      return { code: JSON.stringify(slimPowers(JSON.parse(code) as PowersFile)), map: null };
    },
  };
}
