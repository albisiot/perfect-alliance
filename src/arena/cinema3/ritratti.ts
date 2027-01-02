/**
 * Ritocchi a mano di Cinema 3.0 (D-110), uno per personaggio, scritti guardando il suo ritratto. Le parole sono spiegate in
 * `parole.ts`; chi non ha una riga esce solo dalla sua descrizione in `looks.ts` e resta «assemblato» nel registro.
 */
const TABLE = `
`;

export const PORTRAITS: Record<string, string> = Object.fromEntries(
  TABLE.trim().split('\n').filter(Boolean).map((line) => [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)]),
);
