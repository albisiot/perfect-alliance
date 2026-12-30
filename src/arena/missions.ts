/**
 * Le missioni dell'arena (D-094, D-106) e le rivincite contro i superboss (D-101): solo dati. Come si combatte è in
 * `world.ts`, che cosa bisogna fare in `objectives.ts`, i campi in `maps.ts` e il loro aspetto in `scenery.ts`. I titoli sono di missioni del catalogo. Quale
 * esce dopo un draft lo decide `src/application/field.ts`.
 */
import { FREE_MISSIONS } from '../application/field';
import { inSentence } from '../application/selectors';
import { MARTELLO, SUPERBOSSES, type Foe, type SuperbossId } from './foes';
import { ASTRAL, BRIDGE, ECLIPSE, PARK, RIFT, VOLCANO, type ArenaMap } from './maps';

export type FreeId = keyof typeof FREE_MISSIONS;
export type MissionId = FreeId | SuperbossId;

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
  /** Zone da conquistare, macchine da distruggere o bersagli da battere. */
  count?: number;
  /** Secondi per conquistare una zona. */
  hold?: number;
};

export type Mission = {
  id: MissionId;
  title: string;
  /** Dove si svolge: decide l'aspetto del campo. */
  place: 'rift' | 'astral' | 'eclipse' | 'volcano' | 'bridge' | 'park';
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
  /** Chi si protegge o si scorta, e che cosa si legge se non ce la fa. */
  ward?: { name: string; lost: string };
  /** Rivincita contro un superboss: si apre dai risultati di una partita e finisce quando cade lui. */
  duel?: true;
  /** Colore del cielo, se è diverso da quello del posto. */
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

/** Lo stesso campo con le sole cose da fare che servono: su uno stesso posto si giocano missioni diverse. */
const only = ({ gate, spots, ward, posts, zones, machines, hideouts, route, shelters, slides, ...rest }: ArenaMap, keep: Partial<ArenaMap> = {}): ArenaMap => ({ ...rest, ...keep });

const FREE = {
  deliver: {
    id: 'deliver', ...FREE_MISSIONS.deliver, place: 'rift', step: 'Tappa', won: 'Cristalli al sicuro!',
    brief: 'I mercenari del Cartello Cromo hanno assalito un convoglio. Raccogli i cristalli sparsi e portali al portale: un colpo pesante te li fa cadere di mano. I rinforzi arrivano finché non hai finito.',
    goal: 'Porta i cristalli al portale',
    map: only(RIFT, { gate: RIFT.gate, spots: RIFT.spots }), foe: MARTELLO,
    waves: [{ grunts: 6, chiefs: 0, items: 1 }, { grunts: 7, chiefs: 1, items: 2 }, { grunts: 7, chiefs: 2, items: 2 }, { grunts: 8, chiefs: 3, items: 3 }],
    more: { every: 8.5, count: 3 },
  },
  protect: {
    id: 'protect', ...FREE_MISSIONS.protect, place: 'astral', step: 'Tappa', won: `${WARD_NAME} è salvo!`,
    brief: `La stazione è fuori orbita e ${WARD_NAME}, il suo tecnico, deve riparare quattro quadri. Tieni lontani i mercenari: con un nemico vicino smette di lavorare, se cade hai perso. Chi ha il segno rosso sta andando da lui: colpiscilo e se la prenderà con te.`,
    goal: `Proteggi ${WARD_NAME} mentre ripara`,
    ward: { name: WARD_NAME, lost: `${WARD_NAME} è caduto` },
    map: only(ASTRAL, { ward: ASTRAL.ward, posts: ASTRAL.posts }), foe: MARTELLO,
    waves: [{ grunts: 8, chiefs: 0, work: 14 }, { grunts: 9, chiefs: 1, work: 16 }, { grunts: 10, chiefs: 2, work: 18 }, { grunts: 11, chiefs: 3, work: 20 }],
    more: { every: 5, count: 4 },
  },
  boss: {
    id: 'boss', ...FREE_MISSIONS.boss, place: 'eclipse', step: 'Ondata', won: 'Arena ripulita!',
    brief: 'Quattro ondate di mercenari del Cartello Cromo sui tetti di Eclipse, sempre più dure, poi il loro campione.',
    goal: 'Batti tutte le ondate',
    map: ECLIPSE, foe: MARTELLO,
    waves: [{ grunts: 7, chiefs: 0 }, { grunts: 8, chiefs: 1 }, { grunts: 9, chiefs: 2 }, { grunts: 10, chiefs: 3 }, { grunts: 2, chiefs: 0, boss: true }],
  },
  escape: {
    id: 'escape', ...FREE_MISSIONS.escape, place: 'volcano', step: 'Tappa', won: 'In salvo sulla cima!',
    brief: 'Il vulcano si è svegliato e dal cratere escono demoni. Sali di rifugio in rifugio con la lava alle spalle: abbatti le frane che sbarrano la strada e non farti raggiungere. La lava brucia anche i nemici.',
    goal: 'Raggiungi il rifugio prima della lava',
    map: only(VOLCANO, { shelters: VOLCANO.shelters, slides: VOLCANO.slides }), foe: SUPERBOSSES['superboss-03'],
    waves: [{ grunts: 6, chiefs: 0 }, { grunts: 7, chiefs: 1 }, { grunts: 8, chiefs: 2 }, { grunts: 9, chiefs: 3 }],
    more: { every: 6, count: 3 },
  },
  capture: {
    id: 'capture', ...FREE_MISSIONS.capture, place: 'park', step: 'Tappa', won: 'Il luna park è libero!',
    brief: 'I mercenari del Cartello Cromo hanno occupato il luna park sul molo. Entra nelle zone segnate e restaci finché il cerchio non è pieno: con un nemico dentro si ferma, ma quello che hai fatto resta.',
    goal: 'Conquista le zone segnate',
    map: only(PARK, { zones: PARK.zones }), foe: MARTELLO,
    waves: [{ grunts: 6, chiefs: 0, count: 1, hold: 7 }, { grunts: 7, chiefs: 1, count: 2, hold: 6 }, { grunts: 8, chiefs: 2, count: 2, hold: 7 }, { grunts: 8, chiefs: 3, count: 3, hold: 6 }],
    more: { every: 7, count: 3 },
  },
  sabotage: {
    id: 'sabotage', ...FREE_MISSIONS.sabotage, place: 'astral', sky: 0x06231c, step: 'Tappa', won: 'La nave è fuori uso!',
    brief: 'Siete a bordo della nave madre. Colpisci le macchine finché vanno in sovraccarico, poi allontanati: esplodono, e fanno male anche ai nemici che ci stanno intorno. Da vicino si difendono con una scarica.',
    goal: 'Distruggi le macchine segnate',
    map: only(ASTRAL, { machines: ASTRAL.machines }), foe: SUPERBOSSES['superboss-06'],
    waves: [{ grunts: 6, chiefs: 0, count: 1 }, { grunts: 7, chiefs: 1, count: 1 }, { grunts: 7, chiefs: 2, count: 2 }, { grunts: 8, chiefs: 2, count: 2 }],
    more: { every: 8.5, count: 3 },
  },
  escort: {
    id: 'escort', ...FREE_MISSIONS.escort, place: 'bridge', step: 'Tappa', won: 'Lo scuolabus è arrivato!',
    brief: 'Uno scuolabus deve attraversare il ponte e gli spettri del gelo lo vogliono fermare. Va avanti solo se gli stai vicino e non ha nemici davanti: libera la strada. Chi ha il segno rosso sta andando da lui.',
    goal: 'Accompagna lo scuolabus dall’altra parte',
    ward: { name: 'Scuolabus', lost: 'Lo scuolabus è fuori uso' },
    map: only(BRIDGE, { route: BRIDGE.route }), foe: SUPERBOSSES['superboss-07'],
    waves: [{ grunts: 7, chiefs: 0 }, { grunts: 8, chiefs: 1 }, { grunts: 9, chiefs: 2 }, { grunts: 10, chiefs: 3 }],
    more: { every: 5, count: 4 },
  },
  hunt: {
    id: 'hunt', ...FREE_MISSIONS.hunt, place: 'rift', sky: 0x1a1030, step: 'Tappa', won: 'Nessun cavaliere è rimasto!',
    brief: 'I cavalieri dell’ombra si nascondono fra le isole: la freccia porta al più vicino. A metà vita scappano una volta verso un altro nascondiglio, quindi inseguili. Le altre ombre arrivano finché non li hai battuti tutti.',
    goal: 'Trova e batti i cavalieri segnati',
    map: only(RIFT, { hideouts: RIFT.hideouts }), foe: SUPERBOSSES['superboss-02'],
    waves: [{ grunts: 6, chiefs: 0, count: 1 }, { grunts: 7, chiefs: 0, count: 1 }, { grunts: 8, chiefs: 1, count: 2 }, { grunts: 9, chiefs: 2, count: 2 }],
    more: { every: 7.5, count: 3 },
  },
} satisfies Record<FreeId, Mission>;
/** Le missioni che si scelgono entrando nell'arena. */
export const MISSION_IDS = Object.keys(FREE) as (keyof typeof FREE)[];

/** I campi delle rivincite: c'è solo da combattere. */
const PLACES = { rift: only(RIFT), astral: only(ASTRAL), eclipse: only(ECLIPSE) };

const duel = (id: SuperbossId, title: string, place: keyof typeof PLACES, sky: number, brief: string): Mission => ({
  id, title, place, sky, brief, duel: true, kind: 'Superboss', step: 'Ondata', won: 'Rivincita!', goal: `Batti ${inSentence(title)}`, map: PLACES[place], foe: SUPERBOSSES[id],
  // Più corta del duello con Martello: due ondate per prendere due potenziamenti, poi il superboss.
  waves: [{ grunts: 6, chiefs: 0 }, { grunts: 6, chiefs: 1 }, { grunts: 2, chiefs: 0, boss: true }],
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
