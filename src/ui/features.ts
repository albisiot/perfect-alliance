/**
 * Cosa vedono i giocatori (D-031).
 *
 * Per rendere il gioco semplice all'inizio, alcune funzioni già pronte restano nascoste: il codice c'è
 * ed è coperto dai test, per mostrarle basta cambiare il valore qui sotto. Le funzioni nascoste e quelle
 * ancora da costruire compaiono nella sezione «In arrivo» della home, che si aggiorna da sola.
 *
 * Con `?dev` nell'indirizzo (per esempio http://localhost:5173/?dev) si vede tutto, utile durante lo
 * sviluppo; senza, si vede la versione dei giocatori.
 */
import { GAME_MODES, type GameModeDefinition } from '../domain/modes';

export type FeatureSettings = {
  /** ID delle modalità mostrate (tra quelle con `available: true` in `modes.ts`). Con una sola, la home mostra un unico pulsante «Gioca». */
  modes: readonly string[];
  /** Seed personalizzato nella home, seed nelle intestazioni e nello storico, pulsante «Rigioca stesso seed», seed nel testo da condividere. */
  seeds: boolean;
  /** Nei risultati: successi attesi, 100-0 teorico, missioni quasi certe, contributi, tabella per categoria. Con false restano in una sezione chiusa «Statistiche avanzate». */
  advancedStats: boolean;
  /** Versioni di dati, regole e motore nel piè di pagina e nelle impostazioni. */
  versionInfo: boolean;
  /** Pagina «Catalogo» (eroi, poteri, missioni) raggiungibile dalla home. */
  catalog: boolean;
  /** Pulsante «Dettagli» sulle carte da scegliere nel draft (la scheda resta apribile dalla squadra in alto). */
  draftCardDetails: boolean;
  /** Arena 3D (D-091): prototipo, visibile solo con `?dev` e non annunciato in «In arrivo» finché non è deciso. */
  arena: boolean;
  /** Modellino 3D nella scheda dell'eroe (D-098): scarica grafica 3D e modelli (circa 1,3 MB) alla prima scheda aperta. */
  heroModel: boolean;
};

/** Versione dei giocatori: modificare qui per far uscire una funzione. */
export const PLAYER_FEATURES: FeatureSettings = {
  modes: ['classic', 'daily'],
  seeds: false,
  advancedStats: false,
  versionInfo: false,
  catalog: false,
  draftCardDetails: false,
  arena: false,
  heroModel: false,
};

/** Versione di sviluppo (`?dev`): tutto visibile. */
const DEV_FEATURES: FeatureSettings = {
  modes: GAME_MODES.filter((m) => m.available).map((m) => m.id),
  seeds: true,
  advancedStats: true,
  versionInfo: true,
  catalog: true,
  draftCardDetails: true,
  arena: true,
  heroModel: true,
};

/** `?dev`, `?dev=1` attivano la modalità sviluppo; `?dev=0` e `?dev=false` no. */
export function devFromSearch(search: string): boolean {
  const v = new URLSearchParams(search).get('dev');
  return v !== null && v !== '0' && v.toLowerCase() !== 'false';
}

export const DEV_MODE = typeof location !== 'undefined' && devFromSearch(location.search);

export const FEATURES: FeatureSettings = DEV_MODE ? DEV_FEATURES : PLAYER_FEATURES;

export function isModeVisible(id: string, features: FeatureSettings = FEATURES): boolean {
  return features.modes.includes(id) && GAME_MODES.some((m) => m.id === id && m.available);
}

export function visibleModes(features: FeatureSettings = FEATURES): GameModeDefinition[] {
  return GAME_MODES.filter((m) => isModeVisible(m.id, features));
}

/** Modalità di partenza quando quella di una partita salvata non è più visibile. */
export const DEFAULT_MODE_ID = 'classic';

// --- In arrivo ---------------------------------------------------------------

export type RoadmapEntry = { id: string; name: string; description: string };
export type Roadmap = { ready: RoadmapEntry[]; modes: RoadmapEntry[]; ideas: RoadmapEntry[] };

/**
 * Idee dal backlog della specifica (sezioni 9 e 13), non ancora progettate nel dettaglio.
 * Le modalità future stanno invece in `GAME_MODES` con `available: false`.
 */
export const ROADMAP_IDEAS: RoadmapEntry[] = [
  { id: 'jolly', name: 'Jolly', description: 'Ignora una delle due condizioni una volta per partita.' },
  { id: 'sixth', name: 'Sesto uomo', description: 'Un sesto round per scegliere una riserva.' },
  { id: 'equipment', name: 'Equipaggiamenti', description: 'Artefatti con bonus e condizioni specifiche.' },
  { id: 'base', name: 'Base operativa', description: 'Un quartier generale che dà un piccolo bonus.' },
  { id: 'events', name: 'Eventi', description: 'Condizioni temporanee che cambiano lo scenario.' },
  { id: 'leaderboard', name: 'Classifiche online', description: 'Confronta i risultati con gli altri giocatori.' },
];

const CATALOG_ENTRY: RoadmapEntry = {
  id: 'catalog',
  name: 'Catalogo',
  description: 'Sfoglia tutti i personaggi, i poteri e le missioni.',
};

const SEED_ENTRY: RoadmapEntry = {
  id: 'seeds',
  name: 'Seed personalizzati',
  description: 'Rigioca la stessa partita o sfida un amico con le stesse offerte e gli stessi tiri.',
};

/**
 * Contenuto della sezione «In arrivo», calcolato sulla versione dei giocatori (uguale anche con `?dev`):
 * - `ready`: funzioni già pronte ma nascoste; spariscono da qui quando vengono attivate in `PLAYER_FEATURES`;
 * - `modes`: modalità registrate ma non ancora realizzate;
 * - `ideas`: backlog.
 */
export function roadmap(features: FeatureSettings = PLAYER_FEATURES): Roadmap {
  const ready: RoadmapEntry[] = GAME_MODES.filter((m) => m.available && !isModeVisible(m.id, features)).map((m) => ({
    id: m.id,
    name: m.name,
    description: m.description,
  }));
  if (!features.seeds) ready.push(SEED_ENTRY);
  if (!features.catalog) ready.push(CATALOG_ENTRY);
  const modes = GAME_MODES.filter((m) => !m.available).map((m) => ({ id: m.id, name: m.name, description: m.description }));
  return { ready, modes, ideas: ROADMAP_IDEAS };
}
