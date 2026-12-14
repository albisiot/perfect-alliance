/**
 * npm run import:powers [-- --source <file.xlsx>]
 *
 * Legge il master Excel (non lo modifica) e genera src/data/powers.json.
 * Conteggi attesi e versione dati sono in src/data/powers.import.json: aggiornarli
 * esplicitamente quando il master cresce.
 *
 * Gli esempi editoriali Marvel/DC vengono esclusi dal catalogo generato (che finisce nel sito
 * pubblico). Per un uso solo locale: npm run import:powers -- --include-editorial
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, basename } from 'node:path';
import { XlsxWorkbook } from './lib/xlsx.ts';
import { importPowerRows, redactEditorial } from './lib/powers-import.ts';
import type { PowersFile, Taxonomy } from '../src/domain/types.ts';

type ImportConfig = { sourceFile: string; sheet: string; dataVersion: string; expectedCount: number; expectedCategories: number };

const root = resolve(import.meta.dirname, '..');
const config = JSON.parse(readFileSync(resolve(root, 'src/data/powers.import.json'), 'utf8')) as ImportConfig;
const taxonomy = JSON.parse(readFileSync(resolve(root, 'src/data/taxonomy.json'), 'utf8')) as Taxonomy;

const argSource = process.argv.indexOf('--source');
const includeEditorial = process.argv.includes('--include-editorial');
const sourcePath = resolve(root, argSource > 0 ? process.argv[argSource + 1] : config.sourceFile);

if (!existsSync(sourcePath)) {
  console.error(`✖ Master non trovato: ${sourcePath}\n  Non viene generato alcun catalogo sostitutivo: fornire il file Excel.`);
  process.exit(1);
}

const bytes = readFileSync(sourcePath);
const sha256 = createHash('sha256').update(bytes).digest('hex');
const wb = new XlsxWorkbook(new Uint8Array(bytes));
const rows = wb.sheet(config.sheet);
const { powers, errors, warnings } = importPowerRows(rows, taxonomy);

const categories = new Set(powers.map((p) => p.categoryId).filter(Boolean));
if (powers.length !== config.expectedCount) {
  errors.push({ row: 0, message: `Conteggio poteri ${powers.length} diverso dall'atteso ${config.expectedCount} (aggiornare powers.import.json se il master è cambiato)` });
}
if (categories.size !== config.expectedCategories) {
  errors.push({ row: 0, message: `Categorie ${categories.size} diverse dall'atteso ${config.expectedCategories}` });
}

for (const w of warnings) console.warn(`⚠ riga ${w.row}${w.column ? ` [${w.column}]` : ''}: ${w.message}`);
if (errors.length) {
  for (const e of errors) console.error(`✖ riga ${e.row}${e.column ? ` [${e.column}]` : ''}: ${e.message}`);
  console.error(`\nImport bloccato: ${errors.length} errori. powers.json NON è stato modificato.`);
  process.exit(1);
}

const out: PowersFile = {
  meta: {
    dataVersion: config.dataVersion,
    sourceFile: basename(sourcePath),
    sourceSheet: config.sheet,
    sourceSha256: sha256,
    count: powers.length,
    categoryCount: categories.size,
    editorialExamples: includeEditorial ? 'included' : 'excluded',
  },
  powers: includeEditorial ? powers : redactEditorial(powers),
};
writeFileSync(resolve(root, 'src/data/powers.json'), JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log(`✔ Importati ${powers.length} poteri in ${categories.size} categorie (dati v${config.dataVersion}, sha256 ${sha256.slice(0, 12)}…)`);
