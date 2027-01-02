/**
 * Scrive `docs/CINEMA_3_REGISTRO.md`: a che punto è ogni personaggio di Cinema 3.0 (D-110).
 * I dati vengono da `src/arena/cinema3/registro.ts`, cioè dalle stesse schede che usa il gioco.
 *
 *   npm run personaggi:registro
 */
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const { rowOf, STATI } = (await server.ssrLoadModule('/src/arena/cinema3/registro.ts')) as typeof import('../src/arena/cinema3/registro');
const { CINEMA3_IDS } = (await server.ssrLoadModule('/src/arena/cinema3/scheda.ts')) as typeof import('../src/arena/cinema3/scheda');
const { default: file } = (await server.ssrLoadModule('/src/data/heroes.json')) as { default: { heroes: { id: string; name: string; variantName: string }[] } };
const heroes = new Map(file.heroes.map((h) => [h.id, h]));
const rows = CINEMA3_IDS.map((id) => ({ ...rowOf(id), name: heroes.get(id)?.name ?? '', variant: heroes.get(id)?.variantName ?? '', hero: heroes.has(id) }));
await server.close();

const cell = (x: string | string[]) => (Array.isArray(x) ? x.join(', ') : x).replace(/\|/g, '/') || '—';
const SEEN = { verificato: 'sì', 'da rivedere': 'sì, con difetti', 'su misura': 'no', assemblato: 'no' } as const;
const table = (list: typeof rows) => [
  '| ID | Nome | Variante | Corpo | Volto | Costume | Accessori | Materiali | Modellazione | Controllato a vista | Problemi |', '|---|---|---|---|---|---|---|---|---|---|---|',
  ...list.map((r) => `| ${[r.id, r.name, r.variant, r.body, r.face, r.costume, r.extras, r.matters, r.stato === 'assemblato' ? 'automatica' : 'su misura', SEEN[r.stato], r.note].map(cell).join(' | ')} |`),
].join('\n');
const count = (list: typeof rows) => Object.entries(STATI).map(([k, v]) => `| ${v} | ${list.filter((r) => r.stato === k).length} |`).join('\n');
const all = [rows.filter((r) => r.hero), rows.filter((r) => !r.hero)];
writeFileSync('docs/CINEMA_3_REGISTRO.md', `# Cinema 3.0: registro dei personaggi

Scritto da \`npm run personaggi:registro\`: non si modifica a mano. «Controllato a vista» vuol dire fotografato e confrontato con il suo ritratto, uno per uno.

## Eroi (${all[0].length})

| Stato | Quanti |
|---|---|
${count(all[0])}

${table(all[0])}

## Nemici, boss e personaggi di missione (${all[1].length})

| Stato | Quanti |
|---|---|
${count(all[1])}

${table(all[1])}
`);
console.log(`Registro scritto: ${rows.length} personaggi, ${rows.filter((r) => r.stato === 'verificato').length} verificati.`);
process.exit(0);
