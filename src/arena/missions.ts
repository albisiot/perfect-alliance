/**
 * Le missioni dell'arena (D-094) e le rivincite contro i superboss (D-101): solo dati. Le regole sono in `world.ts`, i
 * campi su cui si giocano in `maps.ts` e il loro aspetto in `scenery.ts`. I titoli sono di missioni del catalogo.
 */
import { inSentence } from '../application/selectors';
import { MARTELLO, SUPERBOSSES, type Foe, type SuperbossId } from './foes';
import { ASTRAL, ECLIPSE, RIFT, type ArenaMap } from './maps';

export type MissionId = 'deliver' | 'protect' | 'boss' | SuperbossId;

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
  /** Il boss e chi lo accompagna; dove il boss non c'è, solo gli altri. */
  foe: Foe;
  /** Rivincita contro un superboss: si apre dai risultati di una partita e finisce quando cade lui. */
  duel?: true;
  /** Colore del cielo, se è diverso da quello dell'universo. */
  sky?: number;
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

const FREE = {
  deliver: {
    id: 'deliver', title: 'Il convoglio dei cristalli', universe: 'rift', kind: 'Recupera e consegna', step: 'Tappa', won: 'Cristalli al sicuro!',
    brief: 'I mercenari del Cartello Cromo hanno assalito un convoglio. Raccogli i cristalli sparsi e portali al portale: un colpo pesante te li fa cadere di mano. I rinforzi arrivano finché non hai finito.',
    goal: 'Porta i cristalli al portale',
    map: RIFT, foe: MARTELLO,
    waves: [{ grunts: 6, chiefs: 0, items: 1 }, { grunts: 7, chiefs: 1, items: 2 }, { grunts: 8, chiefs: 2, items: 2 }, { grunts: 9, chiefs: 3, items: 3 }],
    more: { every: 8, count: 3 },
  },
  protect: {
    id: 'protect', title: 'Soccorso sulla stazione orbitale', universe: 'astral', kind: 'Proteggi qualcuno', step: 'Tappa', won: `${WARD_NAME} è salvo!`,
    brief: `La stazione è fuori orbita e ${WARD_NAME}, il suo tecnico, deve riparare quattro quadri. Tieni lontani i mercenari: con un nemico vicino smette di lavorare, se cade hai perso. Chi ha il segno rosso sta andando da lui: colpiscilo e se la prenderà con te.`,
    goal: `Proteggi ${WARD_NAME} mentre ripara`,
    map: ASTRAL, foe: MARTELLO,
    waves: [{ grunts: 8, chiefs: 0, work: 14 }, { grunts: 9, chiefs: 1, work: 16 }, { grunts: 10, chiefs: 2, work: 18 }, { grunts: 11, chiefs: 3, work: 20 }],
    more: { every: 5, count: 4 },
  },
  boss: {
    id: 'boss', title: "Duello nell'arena di Eclipse", universe: 'eclipse', kind: 'Batti il boss', step: 'Ondata', won: 'Arena ripulita!',
    brief: 'Quattro ondate di mercenari del Cartello Cromo sui tetti di Eclipse, sempre più dure, poi il loro campione.',
    goal: 'Batti tutte le ondate',
    map: ECLIPSE, foe: MARTELLO,
    waves: [{ grunts: 7, chiefs: 0 }, { grunts: 8, chiefs: 1 }, { grunts: 9, chiefs: 2 }, { grunts: 10, chiefs: 3 }, { grunts: 2, chiefs: 0, boss: true }],
  },
} satisfies Partial<Record<MissionId, Mission>>;
/** Le missioni che si scelgono entrando nell'arena. */
export const MISSION_IDS = Object.keys(FREE) as (keyof typeof FREE)[];

/** Lo stesso campo senza cristalli da portare né quadri da riparare. */
const bare = ({ gate, spots, ward, posts, ...rest }: ArenaMap): ArenaMap => rest;
const PLACES = { rift: bare(RIFT), astral: bare(ASTRAL), eclipse: bare(ECLIPSE) };

const duel = (id: SuperbossId, title: string, universe: Mission['universe'], sky: number, brief: string): Mission => ({
  id, title, universe, sky, brief, duel: true, kind: 'Superboss', step: 'Ondata', won: 'Rivincita!', goal: `Batti ${inSentence(title)}`, map: PLACES[universe], foe: SUPERBOSSES[id],
  // Più corta del duello con Martello: due ondate per prendere due potenziamenti, poi il superboss.
  waves: [{ grunts: 6, chiefs: 0 }, { grunts: 7, chiefs: 1 }, { grunts: 2, chiefs: 0, boss: true }],
});

export const MISSIONS: Record<MissionId, Mission> = {
  ...FREE,
  'superboss-01': duel('superboss-01', 'Il Tiranno di Ferro', 'eclipse', 0x1f0a0a, 'Due ondate dei suoi automi da guerra, poi scende in campo.'),
  'superboss-02': duel('superboss-02', 'La Regina degli Incubi', 'eclipse', 0x1c0630, 'Due ondate di ombre con gli artigli, poi si sveglia lei.'),
  'superboss-03': duel('superboss-03', "Il Sovrano dell'Abisso", 'rift', 0x3a0d10, 'Due ondate di demoni sulle isole in fiamme, poi esce dalla voragine.'),
  'superboss-04': duel('superboss-04', "L'Idra primordiale", 'rift', 0x1c4a2c, 'Due ondate di rettili fra le rovine, poi si alzano le tre teste.'),
  'superboss-05': duel('superboss-05', "L'ultima eclissi", 'eclipse', 0x120a02, 'Due ondate di frammenti di stella, poi il cielo si spegne.'),
  'superboss-06': duel('superboss-06', 'La Matrona dello Sciame', 'rift', 0x3c3a10, 'Due ondate del suo sciame, poi arriva lei.'),
  'superboss-07': duel('superboss-07', 'Il Re Spettrale', 'eclipse', 0x04201f, 'Due ondate di spettri, poi si alza dal trono.'),
  'superboss-08': duel('superboss-08', 'Il Colosso Senza Volto', 'eclipse', 0x2b1e14, 'Due ondate di macerie che camminano, poi trema tutto.'),
  'superboss-09': duel('superboss-09', 'La Mente Prima', 'astral', 0x1a0618, 'Due ondate di servitori senza volontà, poi si apre il suo occhio.'),
  'superboss-10': duel('superboss-10', 'Il Tessitore del Tempo', 'astral', 0x061226, 'Due ondate di automi a molla, poi si fermano gli orologi.'),
};
export const DUEL_IDS = Object.keys(SUPERBOSSES) as SuperbossId[];
export const isDuel = (id: string | null): id is SuperbossId => !!id && id in SUPERBOSSES;

/** Tappe da contare sullo schermo: il boss si annuncia per nome, non con un numero. */
export const countedWaves = (m: Mission) => m.waves.filter((w) => !w.boss).length;
