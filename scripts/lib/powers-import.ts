/**
 * Trasformazione pura: righe del foglio "Database poteri" -> PowerDefinition[] (sezione 4.5).
 * Nessun valore inventato: ogni dato non valido produce un errore che blocca l'import.
 */
import type { CellValue, SheetRows } from './xlsx.ts';
import type { PowerDefinition, Rarity, StatKey, Taxonomy, UtilityKey } from '../../src/domain/types.ts';
import { STAT_KEYS } from '../../src/domain/types.ts';

/** Colonna Excel -> proprietà runtime (tabella della sezione 4.5). */
export const COLUMN_MAP = [
  ['ID potere', 'id'],
  ['Nome italiano', 'nameIt'],
  ['Nome inglese', 'nameEn'],
  ['Categoria', 'categoryId'],
  ['Sottocategoria funzionale', 'subcategory'],
  ['Descrizione', 'description'],
  ['Rarità proposta', 'rarity'],
  ['Offensiva', 'utility.offense'],
  ['Difensiva', 'utility.defense'],
  ['Supporto', 'utility.support'],
  ['Controllo', 'utility.control'],
  ['Salvataggio', 'utility.rescue'],
  ['Mobilità', 'utility.mobility'],
  ['Complementari (ID)', 'complementaryIds'],
  ['Antagonisti (ID)', 'antagonistIds'],
  ['Esempi Marvel', 'examplesMarvel'],
  ['Esempi DC', 'examplesDC'],
  ['Stat primaria proposta', 'primaryStat'],
  ['Origine voce', 'origin'],
  ['Stato evidenza', 'evidence'],
  ['Fonte indice / specifica', 'source'],
  ['Note per il motore', 'notes'],
] as const;

export type ImportIssue = { row: number; column?: string; message: string };
export type ImportResult = { powers: PowerDefinition[]; errors: ImportIssue[]; warnings: ImportIssue[] };

const EMPTY_MARKERS = new Set(['', '-', '—', '–']);

function asText(v: CellValue): string {
  if (v === null || v === undefined) return '';
  const s = String(v).trim();
  return EMPTY_MARKERS.has(s) ? '' : s;
}

function asIdList(v: CellValue): string[] {
  const s = asText(v);
  if (!s) return [];
  return s
    .split(';')
    .map((x) => x.trim())
    .filter((x) => x && !EMPTY_MARKERS.has(x));
}

/**
 * Gli esempi editoriali Marvel/DC del master sono materiale di riferimento interno
 * (sezione "Proprietà intellettuale"): per default non entrano nel catalogo distribuito.
 */
export function redactEditorial(powers: PowerDefinition[]): PowerDefinition[] {
  return powers.map((p) => ({ ...p, examplesMarvel: '', examplesDC: '' }));
}

export function importPowerRows(rows: SheetRows, taxonomy: Taxonomy): ImportResult {
  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];
  const header = (rows[0] ?? []).map((h) => asText(h));
  const colIndex = new Map<string, number>();
  for (const [excelName] of COLUMN_MAP) {
    const idx = header.indexOf(excelName);
    if (idx < 0) errors.push({ row: 1, column: excelName, message: `Colonna obbligatoria mancante: "${excelName}"` });
    else colIndex.set(excelName, idx);
  }
  const extra = header.filter((h) => h && !COLUMN_MAP.some(([n]) => n === h));
  if (extra.length) warnings.push({ row: 1, message: `Colonne non mappate ignorate: ${extra.join(', ')}` });
  if (errors.length) return { powers: [], errors, warnings };

  const categoryBySource = new Map(taxonomy.powerCategories.map((c) => [c.sourceName, c.id]));
  const rarityBySource = new Map(taxonomy.rarities.map((r) => [r.sourceName, r.id as Rarity]));
  const get = (row: CellValue[], name: string) => row[colIndex.get(name)!] ?? null;

  const powers: PowerDefinition[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const excelRow = r + 1;
    if (row.every((c) => asText(c) === '')) continue; // riga vuota
    const err = (column: string, message: string) => errors.push({ row: excelRow, column, message });

    const id = asText(get(row, 'ID potere'));
    if (!id) err('ID potere', 'ID mancante');
    else if (!/^[a-z0-9_]+$/.test(id)) err('ID potere', `ID non normalizzato: "${id}"`);

    const categoryName = asText(get(row, 'Categoria'));
    const categoryId = categoryBySource.get(categoryName);
    if (!categoryId) err('Categoria', `Categoria sconosciuta: "${categoryName}"`);

    const rarityName = asText(get(row, 'Rarità proposta'));
    const rarity = rarityBySource.get(rarityName);
    if (!rarity) err('Rarità proposta', `Rarità sconosciuta: "${rarityName}"`);

    const primaryStat = asText(get(row, 'Stat primaria proposta')) as StatKey;
    if (!STAT_KEYS.includes(primaryStat)) err('Stat primaria proposta', `Codice statistica non valido: "${primaryStat}"`);

    const utility = {} as Record<UtilityKey, number>;
    const utilityCols: [string, UtilityKey][] = [
      ['Offensiva', 'offense'],
      ['Difensiva', 'defense'],
      ['Supporto', 'support'],
      ['Controllo', 'control'],
      ['Salvataggio', 'rescue'],
      ['Mobilità', 'mobility'],
    ];
    for (const [col, key] of utilityCols) {
      const v = get(row, col);
      const n = typeof v === 'number' ? v : Number(asText(v));
      if (asText(v) === '' || !Number.isInteger(n) || n < 0 || n > 100) {
        err(col, `Utilità non valida (intero 0–100 atteso): "${String(v)}"`);
      }
      utility[key] = n;
    }

    const nameIt = asText(get(row, 'Nome italiano'));
    if (!nameIt) err('Nome italiano', 'Nome italiano mancante');

    powers.push({
      id,
      nameIt,
      nameEn: asText(get(row, 'Nome inglese')),
      categoryId: categoryId ?? '',
      subcategory: asText(get(row, 'Sottocategoria funzionale')),
      description: asText(get(row, 'Descrizione')),
      rarity: rarity ?? ('' as Rarity),
      utility,
      complementaryIds: asIdList(get(row, 'Complementari (ID)')),
      antagonistIds: asIdList(get(row, 'Antagonisti (ID)')),
      examplesMarvel: asText(get(row, 'Esempi Marvel')),
      examplesDC: asText(get(row, 'Esempi DC')),
      primaryStat,
      origin: asText(get(row, 'Origine voce')),
      evidence: asText(get(row, 'Stato evidenza')),
      source: asText(get(row, 'Fonte indice / specifica')),
      notes: asText(get(row, 'Note per il motore')),
    });
  }

  // Unicità e riferimenti
  const seen = new Map<string, number>();
  powers.forEach((p, i) => {
    if (!p.id) return;
    if (seen.has(p.id)) errors.push({ row: i + 2, column: 'ID potere', message: `ID duplicato: "${p.id}"` });
    else seen.set(p.id, i);
  });
  for (const p of powers) {
    for (const [field, list] of [
      ['Complementari (ID)', p.complementaryIds],
      ['Antagonisti (ID)', p.antagonistIds],
    ] as const) {
      for (const ref of list) {
        if (!seen.has(ref)) errors.push({ row: (seen.get(p.id) ?? 0) + 2, column: field, message: `Riferimento a potere inesistente: "${ref}" (in ${p.id})` });
        if (ref === p.id) warnings.push({ row: (seen.get(p.id) ?? 0) + 2, column: field, message: `Autoriferimento in ${p.id}` });
      }
    }
  }
  return { powers, errors, warnings };
}
