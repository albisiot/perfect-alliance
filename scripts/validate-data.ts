/**
 * npm run validate:data — valida l'intero catalogo; esce con codice 1 in caso di errori.
 * Viene eseguito anche prima di `npm run build`.
 */
import { RAW_CATALOG } from '../src/data/index.ts';
import { DEFAULT_RULESET } from '../src/domain/config.ts';
import { validateCatalog } from '../src/domain/validation.ts';
import { buildGameData } from '../src/domain/catalog.ts';

const result = validateCatalog(RAW_CATALOG, DEFAULT_RULESET);
const verbose = process.argv.includes('--verbose');

for (const w of result.warnings) console.warn(`⚠ ${w.path}: ${w.message}`);
if (verbose && result.untaggedPowers.length) console.warn(`  Poteri senza tag: ${result.untaggedPowers.join(', ')}`);
if (!result.ok) {
  for (const e of result.errors) console.error(`✖ ${e.path}: ${e.message}`);
  console.error(`\nValidazione fallita: ${result.errors.length} errori.`);
  process.exit(1);
}
const data = buildGameData(RAW_CATALOG, DEFAULT_RULESET);
const identities = new Set(data.heroes.map((h) => h.characterId)).size;
console.log(
  `✔ Catalogo valido: ${data.powers.length} poteri, ${data.heroes.length} varianti (${identities} identità), ` +
    `${data.missions.length} missioni, ${data.synergies.rules.length} regole di sinergia, ${result.untaggedPowers.length} poteri senza tag.`,
);
