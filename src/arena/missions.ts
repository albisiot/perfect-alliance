/**
 * Le missioni dell'arena (D-094): solo dati. Le regole sono in `world.ts`, i campi su cui si giocano in `maps.ts` e il
 * loro aspetto in `scenery.ts`. I titoli sono di missioni del catalogo, ambientate nello stesso universo.
 */
import { ASTRAL, ECLIPSE, RIFT, type ArenaMap } from './maps';

export type MissionId = 'deliver' | 'protect' | 'boss';

/** Una tappa: i nemici che arrivano all'inizio e che cosa serve per superarla. */
export type Wave = {
  grunts: number;
  /** I capisquadra insegnano a schivare le zone rosse prima che a usarle sia il boss. */
  chiefs: number;
  boss?: true;
  /** Cristalli da consegnare. */
  items?: number;
  /** Secondi di riparazione. */
  work?: number;
};

export type Mission = {
  id: MissionId;
  title: string;
  /** Universo del catalogo in cui si svolge. */
  universe: 'rift' | 'astral' | 'eclipse';
  kind: string;
  brief: string;
  /** Che cosa fare, in poche parole: compare all'inizio e in pausa. */
  goal: string;
  /** Come si chiama una tappa. */
  step: 'Tappa' | 'Ondata';
  won: string;
  map: ArenaMap;
  waves: Wave[];
  /**
   * Rinforzi finché la tappa non è finita: ogni quanti secondi e quanti.
   * Senza, la tappa finisce quando cadono tutti.
   */
  more?: { every: number; count: number };
};

/** Chi si protegge nella missione sulla stazione. */
export const WARD_NAME = 'Zik';
export const GATE_RADIUS = 2.3;
export const POST_RADIUS = 0.7;

export const MISSIONS: Record<MissionId, Mission> = {
  deliver: {
    id: 'deliver', title: 'Il convoglio dei cristalli', universe: 'rift', kind: 'Recupera e consegna', step: 'Tappa', won: 'Cristalli al sicuro!',
    brief: 'I mercenari del Cartello Cromo hanno assalito un convoglio. Raccogli i cristalli sparsi e portali al portale: un colpo pesante te li fa cadere di mano. I rinforzi arrivano finché non hai finito.',
    goal: 'Porta i cristalli al portale',
    map: RIFT,
    waves: [{ grunts: 6, chiefs: 0, items: 1 }, { grunts: 7, chiefs: 1, items: 2 }, { grunts: 8, chiefs: 2, items: 2 }, { grunts: 9, chiefs: 3, items: 3 }],
    more: { every: 8, count: 3 },
  },
  protect: {
    id: 'protect', title: 'Soccorso sulla stazione orbitale', universe: 'astral', kind: 'Proteggi qualcuno', step: 'Tappa', won: `${WARD_NAME} è salvo!`,
    brief: `La stazione è fuori orbita e ${WARD_NAME}, il suo tecnico, deve riparare quattro quadri. Tieni lontani i mercenari: con un nemico vicino smette di lavorare, se cade hai perso. Chi ha il segno rosso sta andando da lui: colpiscilo e se la prenderà con te.`,
    goal: `Proteggi ${WARD_NAME} mentre ripara`,
    map: ASTRAL,
    waves: [{ grunts: 8, chiefs: 0, work: 14 }, { grunts: 9, chiefs: 1, work: 16 }, { grunts: 10, chiefs: 2, work: 18 }, { grunts: 11, chiefs: 3, work: 20 }],
    more: { every: 5, count: 4 },
  },
  boss: {
    id: 'boss', title: "Duello nell'arena di Eclipse", universe: 'eclipse', kind: 'Batti il boss', step: 'Ondata', won: 'Arena ripulita!',
    brief: 'Quattro ondate di mercenari del Cartello Cromo sui tetti di Eclipse, sempre più dure, poi il loro campione.',
    goal: 'Batti tutte le ondate',
    map: ECLIPSE,
    waves: [{ grunts: 7, chiefs: 0 }, { grunts: 8, chiefs: 1 }, { grunts: 9, chiefs: 2 }, { grunts: 10, chiefs: 3 }, { grunts: 2, chiefs: 0, boss: true }],
  },
};
export const MISSION_IDS = Object.keys(MISSIONS) as MissionId[];

/** Tappe da contare sullo schermo: il boss si annuncia per nome, non con un numero. */
export const countedWaves = (m: Mission) => m.waves.filter((w) => !w.boss).length;
