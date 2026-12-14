/**
 * Lettore XLSX minimale (solo lettura di valori di cella), basato su fflate.
 * Supporta stringhe condivise, stringhe inline, numeri, booleani e valori in cache delle formule.
 * Sufficiente per il master database: nessuna formattazione, nessuna data.
 */
import { unzipSync, strFromU8 } from 'fflate';

export type CellValue = string | number | boolean | null;
export type SheetRows = CellValue[][];

function decodeXml(text: string): string {
  return text
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#x([0-9A-Fa-f]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function textOfRuns(xml: string): string {
  const withoutPhonetic = xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '');
  let out = '';
  for (const m of withoutPhonetic.matchAll(/<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>|<(?:\w+:)?t\b[^>]*\/>/g)) out += m[1] ?? '';
  return decodeXml(out);
}

function attr(attrs: string, name: string): string | undefined {
  const m = new RegExp(`\\b${name}="([^"]*)"`).exec(attrs);
  return m ? decodeXml(m[1]) : undefined;
}

function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? 'A';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export class XlsxWorkbook {
  private files: Record<string, Uint8Array>;
  private sharedStrings: string[] = [];
  readonly sheetNames: string[] = [];
  private sheetTargets = new Map<string, string>();

  constructor(data: Uint8Array) {
    this.files = unzipSync(data);
    const ss = this.read('xl/sharedStrings.xml');
    if (ss) for (const m of ss.matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)) this.sharedStrings.push(textOfRuns(m[1]));

    const wb = this.read('xl/workbook.xml');
    const rels = this.read('xl/_rels/workbook.xml.rels');
    if (!wb || !rels) throw new Error('File XLSX non valido: workbook mancante');
    const relTargets = new Map<string, string>();
    for (const m of rels.matchAll(/<(?:\w+:)?Relationship\b([^>]*)\/?>/g)) {
      const id = attr(m[1], 'Id');
      const target = attr(m[1], 'Target');
      if (id && target) relTargets.set(id, target.replace(/^\/?xl\//, '').replace(/^\//, ''));
    }
    for (const m of wb.matchAll(/<(?:\w+:)?sheet\b([^>]*)\/?>/g)) {
      const name = attr(m[1], 'name');
      const rid = attr(m[1], 'r:id');
      if (!name || !rid) continue;
      const target = relTargets.get(rid);
      if (!target) continue;
      this.sheetNames.push(name);
      this.sheetTargets.set(name, `xl/${target}`);
    }
  }

  private read(path: string): string | null {
    const f = this.files[path];
    return f ? strFromU8(f) : null;
  }

  /** Righe del foglio come matrice densa (celle mancanti = null). */
  sheet(name: string): SheetRows {
    const path = this.sheetTargets.get(name);
    if (!path) throw new Error(`Foglio "${name}" non trovato. Fogli disponibili: ${this.sheetNames.join(', ')}`);
    const xml = this.read(path);
    if (!xml) throw new Error(`Contenuto del foglio "${name}" mancante (${path})`);
    const rows: SheetRows = [];
    for (const rowMatch of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?<!\/)>([\s\S]*?)<\/(?:\w+:)?row>|<(?:\w+:)?row\b([^>]*?)\/>/g)) {
      const rowAttrs = rowMatch[1] ?? rowMatch[3] ?? '';
      const rowIndex = Number(attr(rowAttrs, 'r') ?? rows.length + 1) - 1;
      const cells: CellValue[] = [];
      const body = rowMatch[2] ?? '';
      let fallbackCol = 0;
      for (const c of body.matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const cAttrs = c[1];
        const inner = c[2] ?? '';
        const ref = attr(cAttrs, 'r');
        const col = ref ? columnIndex(ref) : fallbackCol;
        fallbackCol = col + 1;
        const type = attr(cAttrs, 't');
        const v = /<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/.exec(inner)?.[1];
        let value: CellValue = null;
        if (type === 's') value = v !== undefined ? (this.sharedStrings[Number(v)] ?? null) : null;
        else if (type === 'inlineStr') value = textOfRuns(/<(?:\w+:)?is>([\s\S]*?)<\/(?:\w+:)?is>/.exec(inner)?.[1] ?? '');
        else if (type === 'str' || type === 'e') value = v !== undefined ? decodeXml(v) : null;
        else if (type === 'b') value = v === '1';
        else if (v !== undefined) value = Number(v);
        while (cells.length < col) cells.push(null);
        cells[col] = value;
      }
      while (rows.length < rowIndex) rows.push([]);
      rows[rowIndex] = cells;
    }
    return rows;
  }
}
