/**
 * Materiali dei personaggi di Cinema 3.0 (D-110). Ogni nome dice quanto la superficie è ruvida e metallica, quale trama
 * in rilievo porta (`scripts/personaggi/trame.py`) e quanto è fitta. I colori li sceglie ogni personaggio.
 */

/** Trame nell'ordine in cui stanno nel file `trame.webp`. */
export const WEAVES = ['liscio', 'pelle', 'tela', 'saia', 'esagoni', 'maglia', 'cuoio', 'spazzolato', 'graffiato', 'carbonio', 'squame', 'roccia', 'capelli', 'pelo', 'piume', 'corteccia', 'cristallo', 'ruvida', 'panno', 'piastre'] as const;
export type Weave = (typeof WEAVES)[number];

export type Matter = {
  rough: number;
  metal: number;
  weave: Weave;
  /** Ripetizioni della trama in un metro, e forza del rilievo. */
  tile: number;
  bump: number;
  /** Trasparenza: 1 è pieno. */
  solid?: number;
  /** Luce propria, in volte il colore. */
  glow?: number;
  /** Tinta che si mescola al colore del personaggio: l'oro resta oro. */
  tint?: number;
};
const list = <T extends Record<string, Matter>>(x: T): { [K in keyof T]: Matter } => x;

export const MATTER3 = list({
  pelle: { rough: 0.52, metal: 0, weave: 'pelle', tile: 26, bump: 0.35 },
  tecnico: { rough: 0.68, metal: 0, weave: 'saia', tile: 16, bump: 0.45 },
  elastico: { rough: 0.5, metal: 0, weave: 'tela', tile: 22, bump: 0.3 },
  kevlar: { rough: 0.58, metal: 0.05, weave: 'esagoni', tile: 9, bump: 0.8 },
  cuoio: { rough: 0.56, metal: 0, weave: 'cuoio', tile: 7, bump: 0.6 },
  gomma: { rough: 0.42, metal: 0, weave: 'liscio', tile: 6, bump: 0.5 },
  tessuto: { rough: 0.82, metal: 0, weave: 'tela', tile: 15, bump: 0.5 },
  panno: { rough: 0.92, metal: 0, weave: 'panno', tile: 7, bump: 0.55 },
  lana: { rough: 0.95, metal: 0, weave: 'maglia', tile: 7, bump: 1 },
  seta: { rough: 0.34, metal: 0, weave: 'tela', tile: 40, bump: 0.15 },
  satinato: { rough: 0.38, metal: 1, weave: 'spazzolato', tile: 4, bump: 0.5 },
  acciaio: { rough: 0.3, metal: 1, weave: 'graffiato', tile: 3, bump: 0.5 },
  ferro: { rough: 0.56, metal: 0.9, weave: 'graffiato', tile: 4, bump: 1 },
  titanio: { rough: 0.34, metal: 0.95, weave: 'spazzolato', tile: 6, bump: 0.3 },
  oro: { rough: 0.26, metal: 1, weave: 'graffiato', tile: 3, bump: 0.35 },
  argento: { rough: 0.2, metal: 1, weave: 'graffiato', tile: 3, bump: 0.3 },
  verniciato: { rough: 0.3, metal: 0.15, weave: 'liscio', tile: 5, bump: 0.3 },
  corazza: { rough: 0.36, metal: 0.55, weave: 'graffiato', tile: 3, bump: 0.6 },
  pannelli: { rough: 0.4, metal: 0.6, weave: 'piastre', tile: 3.2, bump: 0.8 },
  carbonio: { rough: 0.3, metal: 0.25, weave: 'carbonio', tile: 12, bump: 0.5 },
  ceramica: { rough: 0.16, metal: 0.02, weave: 'liscio', tile: 3, bump: 0.15 },
  plastica: { rough: 0.44, metal: 0, weave: 'liscio', tile: 5, bump: 0.3 },
  vetro: { rough: 0.06, metal: 0.1, weave: 'liscio', tile: 2, bump: 0.05, solid: 0.45 },
  iridato: { rough: 0.12, metal: 0.35, weave: 'liscio', tile: 2, bump: 0.05, solid: 0.3, glow: 0.1 },
  cristallo: { rough: 0.1, metal: 0.05, weave: 'cristallo', tile: 3, bump: 0.5, glow: 0.18 },
  pietra: { rough: 0.9, metal: 0, weave: 'roccia', tile: 2.2, bump: 1 },
  lava: { rough: 0.8, metal: 0, weave: 'ruvida', tile: 3, bump: 1.1 },
  ghiaccio: { rough: 0.14, metal: 0.02, weave: 'cristallo', tile: 2.4, bump: 0.6, glow: 0.08 },
  terra: { rough: 0.95, metal: 0, weave: 'ruvida', tile: 4, bump: 1 },
  legno: { rough: 0.72, metal: 0, weave: 'corteccia', tile: 4, bump: 0.35 },
  corteccia: { rough: 0.92, metal: 0, weave: 'corteccia', tile: 3, bump: 1.1 },
  muschio: { rough: 1, metal: 0, weave: 'panno', tile: 9, bump: 1.4 },
  foglia: { rough: 0.55, metal: 0, weave: 'cuoio', tile: 5, bump: 0.3 },
  squame: { rough: 0.4, metal: 0.08, weave: 'squame', tile: 7, bump: 0.9 },
  umida: { rough: 0.22, metal: 0, weave: 'ruvida', tile: 8, bump: 0.45 },
  pelo: { rough: 0.85, metal: 0, weave: 'pelo', tile: 5, bump: 1 },
  piume: { rough: 0.72, metal: 0, weave: 'piume', tile: 4.5, bump: 0.9 },
  capelli: { rough: 0.5, metal: 0, weave: 'capelli', tile: 30, bump: 0.6 },
  osso: { rough: 0.55, metal: 0, weave: 'ruvida', tile: 6, bump: 0.3 },
  carta: { rough: 0.9, metal: 0, weave: 'panno', tile: 5, bump: 0.25 },
  occhio: { rough: 0.07, metal: 0, weave: 'liscio', tile: 1, bump: 0 },
  energia: { rough: 0.4, metal: 0, weave: 'liscio', tile: 2, bump: 0, glow: 1.5 },
  plasma: { rough: 0.3, metal: 0, weave: 'cristallo', tile: 2, bump: 0.3, glow: 1.1, solid: 0.72 },
  aliena: { rough: 0.3, metal: 0.25, weave: 'squame', tile: 10, bump: 0.5 },
  oscura: { rough: 0.62, metal: 0.2, weave: 'ruvida', tile: 3, bump: 0.5 },
  fantasma: { rough: 0.5, metal: 0, weave: 'liscio', tile: 2, bump: 0, glow: 0.35, solid: 0.55 },
});
export type MatterName = keyof typeof MATTER3;
export const weaveAt = (m: Matter) => WEAVES.indexOf(m.weave);
