/**
 * Registro delle modalità di gioco. Una modalità combina una strategia di offerta,
 * un insieme di missioni e regole di presentazione; aggiungerne una non richiede
 * modifiche al motore.
 */
export type GameModeDefinition = {
  id: string;
  name: string;
  description: string;
  offerStrategyId: string;
  missionSetId: string;
  priority: 'P0' | 'P1' | 'P2';
  available: boolean;
  experimental?: boolean;
  /** Hero IQ: nasconde statistiche e previsioni durante il draft. */
  hideStatsDuringDraft?: boolean;
  /** Seed derivata dalla data UTC (Daily Challenge). */
  dailySeed?: boolean;
};

export const GAME_MODES: GameModeDefinition[] = [
  {
    id: 'classic',
    name: 'Classic Draft',
    description: '5 estrazioni con due condizioni, 5 ruoli, 100 missioni. Statistiche visibili.',
    offerStrategyId: 'twoConditions',
    missionSetId: 'classic100',
    priority: 'P0',
    available: true,
  },
  {
    id: 'hero-iq',
    name: 'Hero IQ',
    description: 'Come Classic, ma statistiche, overall, affinità numeriche e previsioni restano nascosti fino al risultato.',
    offerStrategyId: 'twoConditions',
    missionSetId: 'classic100',
    priority: 'P1',
    available: true,
    hideStatsDuringDraft: true,
  },
  {
    id: 'daily',
    name: 'Daily Challenge',
    description: 'Seed comune del giorno (UTC): stesse offerte e stessi roll per tutti a parità di scelte.',
    offerStrategyId: 'twoConditions',
    missionSetId: 'classic100',
    priority: 'P1',
    available: true,
    dailySeed: true,
  },
  {
    id: 'pack',
    name: 'Pacchetto casuale',
    description: 'Sperimentale: a ogni round arrivano 5 eroi casuali senza condizioni. Utile per confrontare modi diversi di proporre i personaggi.',
    offerStrategyId: 'randomPack',
    missionSetId: 'classic100',
    priority: 'P1',
    available: true,
    experimental: true,
  },
  { id: 'power-cap', name: 'Power Cap', description: 'Somma degli overall dei cinque ≤ 400.', offerStrategyId: 'twoConditions', missionSetId: 'classic100', priority: 'P2', available: false },
  { id: 'boss-rush', name: 'Boss Rush', description: 'Serie di boss a difficoltà crescente.', offerStrategyId: 'twoConditions', missionSetId: 'classic100', priority: 'P2', available: false },
  { id: 'survival', name: 'Survival', description: 'Missioni senza fine fino al primo fallimento.', offerStrategyId: 'twoConditions', missionSetId: 'classic100', priority: 'P2', available: false },
  { id: 'reverse', name: 'Reverse Draft', description: 'Obiettivo: fallire più missioni possibile.', offerStrategyId: 'twoConditions', missionSetId: 'classic100', priority: 'P2', available: false },
  { id: 'pvp', name: 'Draft PvP', description: 'Due roster sulle stesse missioni.', offerStrategyId: 'twoConditions', missionSetId: 'classic100', priority: 'P2', available: false },
  { id: 'theme', name: 'Draft a tema', description: 'Filtri globali: soli mutanti, soli villain, soli cosmici, una fazione…', offerStrategyId: 'twoConditions', missionSetId: 'classic100', priority: 'P2', available: false },
];

export function getMode(id: string): GameModeDefinition {
  const m = GAME_MODES.find((x) => x.id === id);
  if (!m) throw new Error(`Modalità sconosciuta: ${id}`);
  return m;
}

/** Seed della Daily Challenge per una data ISO (UTC). */
export function dailySeedFor(dateIso: string): string {
  return `DAILY-${dateIso.slice(0, 10)}`;
}
