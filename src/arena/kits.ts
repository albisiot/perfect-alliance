/**
 * Chi combatte nell'arena (D-091, D-092, D-096): qualsiasi eroe del catalogo, gli sgherri e il boss.
 *
 * Tutto parte dal catalogo: l'attacco base viene dal ruolo avuto nel draft, le tre mosse dai poteri dell'eroe
 * (`moves.ts`), la mossa finale dalla sua abilità speciale; vita, velocità e danni dalle statistiche. Le mosse sono
 * combinazioni di pochi effetti (`Effect`). Tre eroi hanno le mosse scritte a mano, tutti gli altri le ricavano.
 */
import type { GameData } from '../domain/catalog';
import type { HeroVariant, Role, StatKey, Stats } from '../domain/types';
import { chooseForms, ELECTRIC, elementColor, FORMS, kindOf } from './moves';

export type Effect =
  /** Fulmine sul nemico più vicino, che salta ai vicini. */
  | { type: 'chain'; range: number; jumps: number; damage: number }
  /** Onda tutto intorno. */
  | { type: 'nova'; radius: number; damage: number; stun: number; knock: number }
  /** Scatto che attraversa i nemici; con `seek` va verso il più vicino, con `slow` dopo rallenta tutti. */
  | { type: 'dash'; distance: number; time: number; damage: number; stun: number; seek?: boolean; slow?: { factor: number; time: number } }
  /** Striscia davanti all'eroe: rocce o punte che buttano a terra, oppure un raggio. */
  | { type: 'line'; look: 'rocks' | 'spikes' | 'beam'; length: number; width: number; damage: number; down: number }
  | { type: 'shield'; factor: number; time: number }
  /** Recupera una parte della vita massima, un po' alla volta; con `team` la recupera tutta la squadra. */
  | { type: 'regen'; share: number; time: number; team?: boolean }
  /** Invisibile: i nemici perdono il bersaglio e il primo colpo vale di più. */
  | { type: 'vanish'; time: number; bonus: number }
  /** I nemici vicini subiscono più danni. */
  | { type: 'mark'; radius: number; time: number; bonus: number }
  /** Compare alle spalle del nemico più vicino e travolge chi c'è intorno. */
  | { type: 'warp'; range: number; radius: number; damage: number; stun: number }
  /** Trascina i nemici verso l'eroe. */
  | { type: 'pull'; radius: number; damage: number; stun: number }
  /** I nemici più vicini combattono per la squadra. */
  | { type: 'charm'; range: number; targets: number; time: number }
  /** Zona che resta a terra: `damage` ogni mezzo secondo a chi ci sta dentro. */
  | { type: 'field'; range: number; radius: number; time: number; damage: number; slow: number }
  /** Aiutanti che colpiscono da soli e restano anche se si cambia eroe. */
  | { type: 'helpers'; time: number; every: number; radius: number; damage: number }
  /** Danno intorno, di cui una parte torna come vita. */
  | { type: 'drain'; radius: number; damage: number; heal: number }
  | { type: 'boost'; time: number; bonus: number }
  | { type: 'slow'; factor: number; time: number }
  /** Finale di chi sostiene la squadra: onda che colpisce i nemici e cura tutti. */
  | { type: 'rescue'; radius: number; damage: number; stun: number; share: number }
  /** Più colpi in sequenza su nemici diversi: dal cielo (`bolts`) o comparendo accanto a loro (`blades`). */
  | { type: 'flurry'; style: 'bolts' | 'blades'; strikes: number; every: number; radius: number; damage: number };

export type DamageKind = 'physical' | 'power';

export type Move = {
  /** Potere del catalogo da cui viene la mossa; null per la finale, che è l'abilità speciale. */
  powerId: string | null;
  name: string;
  icon: string;
  help: string;
  /** Secondi di ricarica (0 per la finale, che si carica combattendo). */
  cooldown: number;
  clip: string;
  /** Velocità dell'animazione. */
  rate: number;
  duration: number;
  /** Istante in cui parte l'effetto. */
  at: number;
  kind: DamageKind;
  /** Quanto pesa la statistica del potere; se manca si usa la forza o l'energia dell'eroe, secondo `kind`. */
  strength?: number;
  /** Colore dell'elemento; se manca, quello dell'eroe. */
  color?: number;
  effect: Effect;
};

export type Strike = { clip: string; rate: number; duration: number; at: number; damage: number; reach: number; arc: number; knock: number; stagger: number; ranged?: boolean };

/** Attacco base per ruolo: è il ruolo a dire come si combatte, i poteri aggiungono le mosse. */
export const BASICS: Record<Role, Strike[]> = {
  tank: [
    { clip: 'Melee_Hook', rate: 1, duration: 0.58, at: 0.3, damage: 15, reach: 2.7, arc: 130, knock: 5, stagger: 0.45 },
    { clip: 'OverhandThrow', rate: 1.35, duration: 0.68, at: 0.33, damage: 22, reach: 3, arc: 150, knock: 8, stagger: 0.6 },
  ],
  assault: [
    { clip: 'Punch_Jab', rate: 1.6, duration: 0.3, at: 0.12, damage: 9, reach: 2.1, arc: 100, knock: 2, stagger: 0.3 },
    { clip: 'Punch_Cross', rate: 1.6, duration: 0.36, at: 0.18, damage: 10, reach: 2.1, arc: 100, knock: 2, stagger: 0.3 },
    { clip: 'Melee_Hook', rate: 1.2, duration: 0.45, at: 0.23, damage: 16, reach: 2.3, arc: 130, knock: 6, stagger: 0.45 },
  ],
  specialist: [
    { clip: 'Sword_Regular_A', rate: 1.35, duration: 0.33, at: 0.17, damage: 11, reach: 2.5, arc: 140, knock: 1.5, stagger: 0.3 },
    { clip: 'Sword_Regular_B', rate: 1.45, duration: 0.36, at: 0.2, damage: 11, reach: 2.5, arc: 140, knock: 1.5, stagger: 0.3 },
    { clip: 'Sword_Attack', rate: 1.8, duration: 0.55, at: 0.28, damage: 19, reach: 2.7, arc: 150, knock: 5, stagger: 0.45 },
  ],
  // Colpisce da lontano; il terzo colpo segna il bersaglio per tutta la squadra.
  strategist: [
    { clip: 'Spell_Simple_Shoot', rate: 1.5, duration: 0.42, at: 0.12, damage: 10, reach: 8.5, arc: 360, knock: 1, stagger: 0.25, ranged: true },
    { clip: 'Spell_Simple_Shoot', rate: 1.5, duration: 0.42, at: 0.12, damage: 10, reach: 8.5, arc: 360, knock: 1, stagger: 0.25, ranged: true },
    { clip: 'Spell_Simple_Shoot', rate: 1.1, duration: 0.55, at: 0.16, damage: 17, reach: 8.5, arc: 360, knock: 3, stagger: 0.4, ranged: true },
  ],
  // Colpisce da media distanza; ogni colpo cura il compagno più ferito.
  support: [
    { clip: 'Spell_Simple_Shoot', rate: 1.4, duration: 0.42, at: 0.12, damage: 9, reach: 6.5, arc: 360, knock: 1.5, stagger: 0.3, ranged: true },
    { clip: 'Spell_Simple_Shoot', rate: 1.1, duration: 0.55, at: 0.16, damage: 14, reach: 6.5, arc: 360, knock: 4, stagger: 0.4, ranged: true },
  ],
};
/** Il terzo colpo dello stratega: il bersaglio subisce più danni per qualche secondo. */
export const TAG = { bonus: 1.3, time: 4 };
/** Quanta parte del danno del supporto torna come vita al compagno più ferito. */
export const MEND = 0.45;

/** Lo specialista colpisce più forte alle spalle. */
export const BACKSTAB = 1.5;

/** Come vola chi ha il volo fra i poteri: con le ali, spinto da un motore, da solo a braccio teso, sospeso a mezz'aria. */
export type Flight = 'wings' | 'jet' | 'soar' | 'float';
const FLIGHTS: Record<string, Flight> = {
  volo_alato: 'wings', ali_biologiche: 'wings', trasformazione_in_sciame: 'wings', volo_per_propulsione: 'jet', volo: 'soar', levitazione: 'float',
};
export const flightOf = (hero: Pick<HeroVariant, 'powers'>): Flight | undefined => hero.powers.map((p) => FLIGHTS[p.powerId]).find(Boolean);

export type ArenaHero = {
  heroId: string;
  role: Role;
  /** Vola: passa sopra il vuoto e gli ostacoli bassi. */
  flies?: Flight;
  /** Danno dell'attacco base: con la forza o con il potere (Voltaria picchia con le scariche). */
  basicKind: DamageKind;
  radius: number;
  /** Quanto l'eroe è adatto al ruolo avuto nel draft: moltiplica vita e danni. */
  fit: number;
  tagline: string;
  moves: [Move, Move, Move];
  finisher: Move;
};

/** Mosse scritte a mano per i tre eroi del prototipo. */
const HAND_MADE: Omit<ArenaHero, 'fit' | 'role'>[] = [
  {
    heroId: 'voltaria-overload',
    basicKind: 'power',
    radius: 0.45,
    tagline: 'Veloce, colpisce da lontano, fragile',
    moves: [
      {
        powerId: 'generazione_di_elettricita', name: 'Fulmine', icon: '⚡︎', help: 'Colpisce il nemico più vicino e salta su altri tre.',
        cooldown: 3.5, clip: 'Spell_Simple_Shoot', rate: 1.2, duration: 0.35, at: 0.1, kind: 'power', color: ELECTRIC,
        effect: { type: 'chain', range: 11, jumps: 3, damage: 20 },
      },
      {
        powerId: 'controllo_dell_elettricita', name: 'Campo elettrico', icon: '◎', help: 'Scarica tutto intorno che stordisce.',
        cooldown: 8, clip: 'NinjaJump_Land', rate: 1.5, duration: 0.5, at: 0.16, kind: 'power', color: ELECTRIC,
        effect: { type: 'nova', radius: 4.6, damage: 14, stun: 1.7, knock: 3 },
      },
      {
        powerId: 'trasformazione_in_elettricita', name: 'Scatto folgore', icon: '➤', help: 'Diventa elettricità e attraversa i nemici senza farsi toccare.',
        cooldown: 5, clip: 'Sprint_Loop', rate: 1.6, duration: 0.3, at: 0, kind: 'power', color: ELECTRIC,
        effect: { type: 'dash', distance: 7.5, time: 0.24, damage: 16, stun: 0.6 },
      },
    ],
    finisher: {
      powerId: null, name: 'Oltre il limite', icon: '✸', help: 'Dodici fulmini dal cielo sui nemici intorno.',
      cooldown: 0, clip: 'Spell_Simple_Enter', rate: 0.6, duration: 2.1, at: 0.4, kind: 'power', color: ELECTRIC,
      effect: { type: 'flurry', style: 'bolts', strikes: 12, every: 0.14, radius: 13, damage: 22 },
    },
  },
  {
    heroId: 'golem-di-fonte',
    basicKind: 'physical',
    radius: 0.75,
    tagline: 'Lento, potentissimo, quasi indistruttibile',
    moves: [
      {
        powerId: 'controllo_della_roccia', name: 'Cresta di roccia', icon: '⛰', help: 'Fa spuntare una fila di rocce che butta a terra.',
        cooldown: 5.5, clip: 'OverhandThrow', rate: 1.65, duration: 0.52, at: 0.27, kind: 'physical',
        effect: { type: 'line', look: 'rocks', length: 9.5, width: 2.4, damage: 26, down: 1.6 },
      },
      {
        powerId: 'trasformazione_in_pietra', name: 'Corpo di granito', icon: '⬢', help: 'Per qualche secondo subisce pochissimi danni e niente lo ferma.',
        cooldown: 11, clip: 'Sword_Block', rate: 1.4, duration: 0.45, at: 0.15, kind: 'physical',
        effect: { type: 'shield', factor: 0.2, time: 4.5 },
      },
      {
        powerId: 'autosostentamento', name: 'Acqua di fonte', icon: '✚', help: 'Recupera un terzo della vita, un po’ alla volta.',
        cooldown: 16, clip: 'Chest_Open', rate: 2.4, duration: 0.4, at: 0.2, kind: 'physical',
        effect: { type: 'regen', share: 0.33, time: 4 },
      },
    ],
    finisher: {
      powerId: null, name: 'Mille anni di roccia', icon: '✸', help: 'Terremoto: colpisce e stordisce tutti in un’area enorme.',
      cooldown: 0, clip: 'OverhandThrow', rate: 0.88, duration: 0.9, at: 0.5, kind: 'physical',
      effect: { type: 'nova', radius: 10, damage: 75, stun: 2.6, knock: 7 },
    },
  },
  {
    heroId: 'lama-neon',
    basicKind: 'physical',
    radius: 0.45,
    tagline: 'Spada, invisibilità e colpi alle spalle',
    moves: [
      {
        powerId: 'superriflessi', name: 'Riflessi', icon: '➤', help: 'Scatta sul nemico più vicino e poi vede tutti al rallentatore.',
        cooldown: 7, clip: 'Sword_Regular_B', rate: 1.6, duration: 0.32, at: 0, kind: 'physical',
        effect: { type: 'dash', distance: 7, time: 0.2, damage: 18, stun: 0.3, seek: true, slow: { factor: 0.35, time: 2.8 } },
      },
      {
        powerId: 'mimetismo_visivo', name: 'Mantello ottico', icon: '◌', help: 'Sparisce: i nemici la perdono di vista e il primo colpo vale quasi il triplo.',
        cooldown: 9, clip: 'Sword_Block', rate: 2.2, duration: 0.25, at: 0.08, kind: 'physical',
        effect: { type: 'vanish', time: 3.5, bonus: 2.8 },
      },
      {
        powerId: 'visione_termografica', name: 'Vista termica', icon: '◉', help: 'Segna i nemici intorno: subiscono metà danni in più.',
        cooldown: 10, clip: 'Spell_Simple_Enter', rate: 1.8, duration: 0.3, at: 0.15, kind: 'physical',
        effect: { type: 'mark', radius: 11, time: 6, bonus: 1.5 },
      },
    ],
    finisher: {
      powerId: null, name: 'Fendente invisibile', icon: '✸', help: 'Compare accanto ai nemici, uno dopo l’altro, e li taglia.',
      cooldown: 0, clip: 'Sword_Regular_A', rate: 1.6, duration: 1.75, at: 0.2, kind: 'physical',
      effect: { type: 'flurry', style: 'blades', strikes: 9, every: 0.16, radius: 14, damage: 30 },
    },
  },
];

/** Boss del prototipo: un cattivo del catalogo. «Colpo restituito», la sua abilità: più vita perde, più picchia. */
export const BOSS_ID = 'martello';

const scale = (v: number, from: number, to: number) => from + ((to - from) * v) / 99;

export type Body = { maxHp: number; speed: number; physical: number; power: number };

const best = (s: Stats, keys: StatKey[]) => Math.max(...keys.map((k) => s[k]));
const strengthOf = (v: number) => scale(v, 0.5, 1.6);

/**
 * Dalle statistiche 0–99 ai numeri del combattimento. Le statistiche del catalogo vanno da 5 a 99: usate così come
 * sono renderebbero ingiocabili gli eroi lenti, quindi ognuna si muove in un intervallo più stretto.
 */
export function bodyFromStats(s: Stats): Body {
  return {
    maxHp: Math.round(scale(s.RES, 40, 220)),
    speed: scale(s.VEL, 4, 7.2),
    physical: strengthOf(best(s, ['FOR', 'COM'])),
    power: strengthOf(best(s, ['ENE', 'MAG', 'PSI', 'TEC'])),
  };
}

// --- Dal draft all'arena ---------------------------------------------------------------------------------------------

/** Mossa in più per i pochi eroi con due soli poteri. */
const THIRD: Record<Role, { name: string; form: keyof typeof FORMS }> = {
  tank: { name: 'Spallata', form: 'dash' }, assault: { name: 'Scatto', form: 'dash' }, specialist: { name: 'Affondo', form: 'lunge' },
  strategist: { name: 'Punto debole', form: 'scan' }, support: { name: 'Incoraggiamento', form: 'rally' },
};

const FINISHERS: Record<'nova' | 'bolts' | 'blades' | 'storm' | 'rescue', Pick<Move, 'help' | 'clip' | 'rate' | 'duration' | 'at' | 'effect'>> = {
  nova: { help: 'Colpisce e stordisce tutti in un’area enorme.', clip: 'OverhandThrow', rate: 0.88, duration: 0.9, at: 0.5, effect: { type: 'nova', radius: 10, damage: 75, stun: 2.6, knock: 7 } },
  bolts: { help: 'Dodici colpi dal cielo sui nemici intorno.', clip: 'Spell_Simple_Enter', rate: 0.6, duration: 2.1, at: 0.4, effect: { type: 'flurry', style: 'bolts', strikes: 12, every: 0.14, radius: 13, damage: 22 } },
  blades: { help: 'Compare accanto ai nemici, uno dopo l’altro, e li colpisce.', clip: 'Sword_Regular_A', rate: 1.6, duration: 1.75, at: 0.2, effect: { type: 'flurry', style: 'blades', strikes: 9, every: 0.16, radius: 14, damage: 30 } },
  storm: { help: 'Ferma a lungo tutti i nemici dell’arena.', clip: 'Spell_Simple_Enter', rate: 1.2, duration: 0.8, at: 0.4, effect: { type: 'nova', radius: 15, damage: 55, stun: 4.2, knock: 0 } },
  rescue: { help: 'Respinge i nemici, cura tutta la squadra e rialza chi è a terra.', clip: 'Spell_Simple_Enter', rate: 1.2, duration: 0.8, at: 0.4, effect: { type: 'rescue', radius: 9, damage: 45, stun: 2, share: 0.45 } },
};

const words = (b: Body, strength: number, flies?: Flight) =>
  [flies && 'vola', b.speed > 6.3 ? 'veloce' : b.speed < 5.1 ? 'lento' : null, strength > 1.25 ? 'potentissimo' : strength < 0.95 ? 'colpisce piano' : null, b.maxHp > 180 ? 'resistentissimo' : b.maxHp < 125 ? 'fragile' : null]
    .filter(Boolean)
    .join(', ');

/** Come combatte un eroe del catalogo nel ruolo avuto in squadra. */
export function arenaHero(data: GameData, hero: HeroVariant, role: Role): ArenaHero {
  const fit = 0.1 + (0.97 * hero.roleAffinity[role]) / 100;
  const body = bodyFromStats(hero.stats);
  const own = HAND_MADE.find((k) => k.heroId === hero.id);
  const flies = flightOf(hero);
  if (own) return { ...own, role, fit, flies };

  const powers = hero.powers.map((p) => ({ ...data.powersById.get(p.powerId)!, mastery: p.mastery }));
  const forms = chooseForms(powers);
  const moves: Move[] = powers.map((p, i) => ({
    ...FORMS[forms[i]], powerId: p.id, name: p.nameIt, kind: kindOf(p), color: elementColor(p), strength: strengthOf(hero.stats[p.primaryStat]) * (0.85 + (0.3 * p.mastery) / 100),
  }));
  while (moves.length < 3) {
    // Se i poteri danno già quella forma, prende quella di un altro ruolo.
    const { name, form } = [THIRD[role], THIRD.specialist, THIRD.support].find((t) => !forms.includes(t.form))!;
    forms.push(form);
    moves.push({ ...FORMS[form], powerId: null, name, kind: 'physical' });
  }
  const basicKind: DamageKind = body.power > body.physical ? 'power' : 'physical';
  const distant = basicKind === 'power' || forms.some((f) => f === 'bolt' || f === 'beam');
  const finisher = FINISHERS[role === 'tank' ? 'nova' : role === 'strategist' ? 'storm' : role === 'support' ? 'rescue' : distant ? 'bolts' : 'blades'];
  return {
    heroId: hero.id, role, flies, basicKind, fit, radius: 0.45, tagline: words(body, Math.max(body.physical, body.power), flies), moves: moves.slice(0, 3) as [Move, Move, Move],
    finisher: { ...finisher, powerId: null, name: hero.specialName, icon: '✸', cooldown: 0, kind: basicKind, color: moves.find((m) => m.color)?.color },
  };
}

/** I poteri di questo eroe che la missione richiede: sono quelli che il superboss teme (D-101). */
export const fearedOf = (data: GameData, missionId: string, heroId: string): string[] => {
  const wanted = data.missionsById.get(missionId)?.requiredPowerTags ?? [];
  return data.derived.get(heroId)!.powerTags.filter((t) => wanted.includes(t));
};

/** Squadra di prova per chi entra dalla home senza aver finito un draft: due volano. */
export const DEMO_TEAM: { heroId: string; role: Role }[] = [
  { heroId: 'voltaria-overload', role: 'assault' },
  { heroId: 'golem-di-fonte', role: 'tank' },
  { heroId: 'lama-neon', role: 'specialist' },
  { heroId: 'barbagianni', role: 'strategist' },
  { heroId: 'lucerna', role: 'support' },
];
