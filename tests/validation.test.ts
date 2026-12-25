import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { COLUMN_MAP, importPowerRows, redactEditorial } from '../scripts/lib/powers-import.ts';
import { XlsxWorkbook } from '../scripts/lib/xlsx.ts';
import { RAW_CATALOG } from '../src/data/index.ts';
import { DEFAULT_RULESET } from '../src/domain/config.ts';
import { UTILITY_KEYS, type PowerDefinition, type Taxonomy } from '../src/domain/types.ts';
import { loadGameData, validateCatalog } from '../src/domain/validation.ts';
import { rawCopy } from './helpers.ts';

const root = resolve(import.meta.dirname, '..');
const validate = (raw = rawCopy()) => validateCatalog(raw, DEFAULT_RULESET);
const hasError = (raw: ReturnType<typeof rawCopy>, re: RegExp) => validate(raw).errors.some((e) => re.test(e.message));

describe('Catalogo incluso', () => {
  it('è valido e caricabile', () => {
    const res = validate();
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
    const data = loadGameData(RAW_CATALOG, DEFAULT_RULESET);
    expect(data.missions).toHaveLength(200);
    expect(new Set(data.heroes.map((h) => h.characterId)).size).toBeGreaterThanOrEqual(30);
  });

  it("l'archivio ha almeno il doppio delle missioni che ogni partita pesca, in ogni categoria e fascia (D-077)", () => {
    const missions = RAW_CATALOG.missions.missions;
    const { difficultyBands, missionDraw } = DEFAULT_RULESET.classic;
    for (const m of missions) expect(difficultyBands.some((b) => m.difficulty >= b.min && m.difficulty <= b.max), m.id).toBe(true);
    for (const [type, perBand] of Object.entries(missionDraw)) {
      for (const [bandId, n] of Object.entries(perBand)) {
        const band = difficultyBands.find((b) => b.id === bandId)!;
        const available = missions.filter((m) => m.type === type && m.difficulty >= band.min && m.difficulty <= band.max).length;
        expect(available, `${type} ${bandId}`).toBeGreaterThanOrEqual(2 * n);
      }
    }
  });

  it('i personaggi sono realmente differenti, non copie con nomi diversi', () => {
    const heroes = RAW_CATALOG.heroes.heroes;
    const keys = Object.keys(heroes[0].stats) as (keyof (typeof heroes)[0]['stats'])[];
    // Un nome per identità, e identità diverse hanno nomi diversi.
    const nameOf = new Map<string, string>();
    for (const h of heroes) {
      const prev = nameOf.get(h.characterId);
      expect(prev === undefined || prev === h.name, `${h.characterId}: nomi diversi tra varianti`).toBe(true);
      nameOf.set(h.characterId, h.name);
    }
    expect(new Set(nameOf.values()).size).toBe(nameOf.size);
    // Nessun insieme di poteri ripetuto e statistiche lontane tra identità diverse (somma |Δ| ≥ 40 su 12 statistiche).
    const powerSets = heroes.map((h) => h.powers.map((p) => p.powerId).sort().join('|'));
    expect(new Set(powerSets).size).toBe(heroes.length);
    for (let i = 0; i < heroes.length; i++) {
      for (let j = i + 1; j < heroes.length; j++) {
        const a = heroes[i];
        const b = heroes[j];
        if (a.characterId === b.characterId) continue;
        const dist = keys.reduce((s, k) => s + Math.abs(a.stats[k] - b.stats[k]), 0);
        expect(dist, `${a.id} e ${b.id} hanno statistiche quasi identiche`).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it('ogni fazione specifica ha almeno 3 identità (le sinergie di fazione sono raggiungibili)', () => {
    const tax = RAW_CATALOG.taxonomy;
    for (const f of tax.factions.filter((x) => !x.generic)) {
      const ids = new Set(RAW_CATALOG.heroes.heroes.filter((h) => h.factionIds.includes(f.id)).map((h) => h.characterId));
      expect(ids.size, f.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('loadGameData rifiuta un catalogo non valido con un messaggio leggibile', () => {
    const raw = rawCopy();
    raw.heroes.heroes[0].stats.FOR = 140;
    expect(() => loadGameData(raw, DEFAULT_RULESET)).toThrow(/FOR/);
  });
});

describe('V01 statistiche e pesi', () => {
  it('statistica fuori scala 0–99', () => {
    const raw = rawCopy();
    raw.heroes.heroes[0].stats.FOR = 100;
    expect(validate(raw).ok).toBe(false);
    const raw2 = rawCopy();
    raw2.heroes.heroes[0].stats.VEL = -1;
    expect(validate(raw2).ok).toBe(false);
  });

  it('statistica non intera', () => {
    const raw = rawCopy();
    raw.heroes.heroes[0].stats.INT = 50.5;
    expect(validate(raw).ok).toBe(false);
  });

  it('chiave extra nelle statistiche', () => {
    const raw = rawCopy();
    (raw.heroes.heroes[0].stats as Record<string, number>).AGI = 50;
    expect(validate(raw).ok).toBe(false);
  });

  it('pesi missione non normalizzati (tolleranza 1e-6)', () => {
    const raw = rawCopy();
    const m = raw.missions.missions[0];
    const k = Object.keys(m.statWeights)[0] as keyof typeof m.statWeights;
    m.statWeights[k] = (m.statWeights[k] ?? 0) + 0.01;
    expect(hasError(raw, /somma dei pesi/)).toBe(true);
    const ok = rawCopy();
    const m2 = ok.missions.missions[0];
    m2.statWeights[k] = (m2.statWeights[k] ?? 0) + 1e-8;
    expect(validate(ok).ok).toBe(true);
  });
});

describe("V07 archivio delle missioni e regola di estrazione (D-077)", () => {
  it("una casella con meno missioni di quante ne pesca una partita è un errore", () => {
    const raw = rawCopy();
    raw.missions.missions = raw.missions.missions.filter((m) => m.type !== 'superboss' || m.id === 'superboss-01');
    expect(hasError(raw, /servono 5 missioni a partita, l'archivio ne ha 1/)).toBe(true);
  });

  it('la regola di estrazione deve dare le missioni per categoria e per fascia', () => {
    const rs = structuredClone(DEFAULT_RULESET);
    rs.classic.missionDraw.combat = { easy: 9, medium: 11, hard: 6 };
    const errors = validateCatalog(rawCopy(), rs).errors.map((e) => e.message);
    expect(errors).toContain('Categoria combat: 26 missioni per partita, attese 25');
    expect(errors).toContain('Fascia easy: 31 missioni per partita, attese 30');
    expect(errors).toContain('101 missioni per partita, attese 100');
  });

  it('difficoltà fuori dalle fasce e superboss fuori posto sono errori', () => {
    const a = rawCopy();
    a.missions.missions[0].difficulty = 30;
    expect(hasError(a, /fuori da tutte le fasce/)).toBe(true);
    const b = rawCopy();
    b.missions.missions.find((m) => m.type === 'combat')!.difficulty = 84;
    expect(hasError(b, /fascia superboss contiene tutte e solo/)).toBe(true);
  });
});

describe('Esempi editoriali', () => {
  it('il catalogo distribuito non contiene esempi Marvel/DC', () => {
    expect(RAW_CATALOG.powers.meta.editorialExamples).toBe('excluded');
    expect(RAW_CATALOG.powers.powers.every((p) => !p.examplesMarvel && !p.examplesDC)).toBe(true);
  });
});

describe('V02 ID e riferimenti', () => {
  it('ID eroe duplicato', () => {
    const raw = rawCopy();
    raw.heroes.heroes[1].id = raw.heroes.heroes[0].id;
    expect(validate(raw).ok).toBe(false);
  });

  it("nome dell'abilità speciale mancante o ripetuto (D-087)", () => {
    const missing = rawCopy();
    missing.heroes.heroes[0].specialName = ' ';
    expect(hasError(missing, /abilità speciale mancante/)).toBe(true);
    const repeated = rawCopy();
    repeated.heroes.heroes[1].specialName = repeated.heroes.heroes[0].specialName.toUpperCase();
    expect(hasError(repeated, /abilità speciale ripetuto/)).toBe(true);
  });

  it('ID missione duplicato', () => {
    const raw = rawCopy();
    raw.missions.missions[1].id = raw.missions.missions[0].id;
    expect(validate(raw).ok).toBe(false);
  });

  it('riferimento mancante: fazione, partner, tag richiesto', () => {
    const a = rawCopy();
    a.heroes.heroes[0].factionIds = ['inesistente'];
    expect(validate(a).ok).toBe(false);
    const b = rawCopy();
    b.synergies.duos.push({ heroes: ['nessuno', b.heroes.heroes[0].characterId], move: 'Prova', missionTypes: ['combat'] });
    expect(validate(b).ok).toBe(false);
    const c = rawCopy();
    c.missions.missions[0].tags = ['tag_inesistente'];
    expect(validate(c).ok).toBe(false);
  });

  it('riferimenti tra poteri (complementari/antagonisti) inesistenti', () => {
    const raw = rawCopy();
    raw.powers.powers[0].complementaryIds = ['potere_che_non_esiste'];
    expect(validate(raw).ok).toBe(false);
  });
});

describe('V05 poteri dei personaggi', () => {
  it('padronanza fuori 1–100', () => {
    const raw = rawCopy();
    raw.heroes.heroes[0].powers[0].mastery = 0;
    expect(validate(raw).ok).toBe(false);
    const raw2 = rawCopy();
    raw2.heroes.heroes[0].powers[0].mastery = 101;
    expect(validate(raw2).ok).toBe(false);
  });

  it('potere inesistente', () => {
    const raw = rawCopy();
    raw.heroes.heroes[0].powers[0].powerId = 'potere_inventato';
    expect(hasError(raw, /inesistente/)).toBe(true);
  });

  it('potere duplicato per lo stesso eroe', () => {
    const raw = rawCopy();
    const h = raw.heroes.heroes[0];
    h.powers.push({ ...h.powers[0] });
    expect(hasError(raw, /duplicato/)).toBe(true);
  });
});

const xlsxPath = resolve(root, 'Hero_Draft_Master_Database_Superpoteri.xlsx');

// Il master resta nella cartella locale dell'autore (non è nel repository pubblico):
// senza il file questi test vengono saltati, quindi la lettura avviene solo in beforeAll.
describe.skipIf(!existsSync(xlsxPath))('V04 import del master Excel', () => {
  let powers: PowerDefinition[] = [];
  let errors: unknown[] = [];
  beforeAll(() => {
    const taxonomy = JSON.parse(readFileSync(resolve(root, 'src/data/taxonomy.json'), 'utf8')) as Taxonomy;
    const wb = new XlsxWorkbook(new Uint8Array(readFileSync(xlsxPath)));
    ({ powers, errors } = importPowerRows(wb.sheet('Database poteri'), taxonomy));
  });

  it('506 ID univoci, 20 categorie, nessun errore', () => {
    expect(errors).toEqual([]);
    expect(powers).toHaveLength(506);
    expect(new Set(powers.map((p) => p.id)).size).toBe(506);
    expect(new Set(powers.map((p) => p.categoryId)).size).toBe(20);
  });

  it('22 campi mappati e sei utilità intere 0–100', () => {
    expect(COLUMN_MAP).toHaveLength(22);
    for (const p of powers) {
      for (const k of UTILITY_KEYS) {
        expect(Number.isInteger(p.utility[k])).toBe(true);
        expect(p.utility[k]).toBeGreaterThanOrEqual(0);
        expect(p.utility[k]).toBeLessThanOrEqual(100);
      }
    }
  });

  it('riferimenti complementari e antagonisti validi', () => {
    const ids = new Set(powers.map((p) => p.id));
    for (const p of powers) for (const r of [...p.complementaryIds, ...p.antagonistIds]) expect(ids.has(r)).toBe(true);
  });

  it('powers.json è allineato al master (nessuna divergenza silenziosa)', () => {
    const expected = RAW_CATALOG.powers.meta.editorialExamples === 'included' ? powers : redactEditorial(powers);
    expect(RAW_CATALOG.powers.powers).toEqual(expected);
    expect(RAW_CATALOG.powers.meta.count).toBe(506);
  });
});
