/**
 * Dai poteri del catalogo alle mosse dell'arena (D-092): ogni potere ha un elemento, che dà il colore, e qualche forma
 * possibile in ordine di preferenza. Le regole guardano l'id del potere, quindi valgono anche per gli eroi futuri.
 */
import type { PowerDefinition } from '../domain/types';
import type { DamageKind, Effect, Move } from './kits';

// --- Elementi --------------------------------------------------------------------------------------------------------

/** Colore delle scariche: la scena le disegna come saette, gli altri elementi no. */
export const ELECTRIC = 0xffd24a;
/** Colore degli effetti; il primo che corrisponde vince. Senza elemento si usa il colore dell'eroe. */
const ELEMENTS: [RegExp, number][] = [
  [/sangue|vampir/, 0xff3048],
  [/elettric|fulmin|elettromagn/, ELECTRIC],
  [/infernale/, 0xff4a1a],
  [/fuoco|calor|plasma|magma|esplo/, 0xff7a2a],
  [/ghiacc|fredd|neve|congel/, 0x9fe8ff],
  [/_acqu|subacque|umidita/, 0x4fb8ff],
  [/velen|acid|spore|_gas|contag|malatt|tossic|radiazion|gamma/, 0xa6ff4a],
  [/piant|veget|radic|liane|fungh|legno|ecosist/, 0x6fdc5a],
  [/cristall|vetro/, 0xffa8e8],
  [/rocci|pietr|terra(_|$)|terremot|sabbi|scavo/, 0xd9a866],
  [/tempo|_temporal|precogn/, 0xffcf6a],
  [/suon|sonic|udito|vibraz|ecoloc|voce|onde_d_urto/, 0x7df0d8],
  [/luce|solar|olograf|laser|bioluminesc/, 0xfff0a8],
  [/ombr|oscur|incub|paur|panico|maledi|disperaz/, 0x9a6cff],
  [/metall|magnet/, 0xb9c8e0],
  [/dimension|spazi|portal|teletrasp|buchi|gravit|massa|distanz|interstell/, 0xb48cff],
  [/(^|_)aria(_|$)|vento|tornado|(^|_)volo|nuvol|clima|atmosferica|nebbia|fumo|respiro/, 0xd6ecff],
  [/guarig|resurrez|rigener|vitale/, 0x8dffb0],
];
const CATEGORY_COLOR: Record<string, number> = { mental: 0xff7ae0, emotions: 0xff8fb0, extrasensory: 0xc9a2ff, magic_supernatural: 0x5dffb0, technology_cognition: 0x4fe3ff, animals_plants: 0x9ddc5a, healing_longevity: 0x8dffb0 };

export const elementColor = (p: Pick<PowerDefinition, 'id' | 'categoryId'>): number | undefined => ELEMENTS.find(([r]) => r.test(p.id))?.[1] ?? CATEGORY_COLOR[p.categoryId];

// --- Forme -----------------------------------------------------------------------------------------------------------

type Form = Omit<Move, 'powerId' | 'name' | 'kind'>;
const form = (icon: string, help: string, cooldown: number, clip: string, rate: number, duration: number, at: number, effect: Effect): Form => ({ icon, help, cooldown, clip, rate, duration, at, effect });

export const FORMS = {
  bolt: form('⚡︎', 'Colpisce il nemico più vicino e salta su altri tre.', 3.5, 'Spell_Simple_Shoot', 1.2, 0.35, 0.1, { type: 'chain', range: 11, jumps: 3, damage: 20 }),
  beam: form('⟫', 'Raggio dritto che attraversa tutti i nemici sulla linea.', 4, 'Spell_Simple_Shoot', 1, 0.45, 0.14, { type: 'line', look: 'beam', length: 12, width: 1.6, damage: 27, down: 0 }),
  ridge: form('⛰', 'Una fila di punte spunta da terra e butta giù chi trova.', 5.5, 'OverhandThrow', 1.65, 0.52, 0.27, { type: 'line', look: 'spikes', length: 9.5, width: 2.4, damage: 25, down: 1.6 }),
  burst: form('◎', 'Onda tutto intorno che stordisce.', 8, 'NinjaJump_Land', 1.5, 0.5, 0.16, { type: 'nova', radius: 4.6, damage: 15, stun: 1.7, knock: 3 }),
  blast: form('✹', 'Colpo a terra: danno forte ai vicini e li spinge via.', 5.5, 'OverhandThrow', 1.9, 0.46, 0.23, { type: 'nova', radius: 3.6, damage: 30, stun: 0.5, knock: 9 }),
  dash: form('➤', 'Scatta attraverso i nemici senza farsi toccare.', 5, 'Sprint_Loop', 1.6, 0.3, 0, { type: 'dash', distance: 7.5, time: 0.24, damage: 17, stun: 0.6 }),
  lunge: form('➶', 'Balza sul nemico più vicino e lo colpisce forte.', 4.5, 'Melee_Hook', 1.4, 0.36, 0, { type: 'dash', distance: 8, time: 0.2, damage: 32, stun: 0.7, seek: true }),
  reflex: form('➤', 'Scatta sul nemico più vicino e poi vede tutti al rallentatore.', 7, 'Sword_Regular_B', 1.6, 0.32, 0, { type: 'dash', distance: 7, time: 0.2, damage: 18, stun: 0.3, seek: true, slow: { factor: 0.35, time: 2.8 } }),
  warp: form('✧', 'Sparisce e ricompare alle spalle del nemico più vicino, travolgendo chi c’è intorno.', 6, 'Melee_Hook', 1.4, 0.42, 0.12, { type: 'warp', range: 13, radius: 2.6, damage: 26, stun: 0.9 }),
  armor: form('⬢', 'Per qualche secondo subisce pochissimi danni e niente lo ferma.', 11, 'Sword_Block', 1.4, 0.45, 0.15, { type: 'shield', factor: 0.2, time: 4.5 }),
  heal: form('✚', 'Recupera un terzo della vita, un po’ alla volta.', 16, 'Chest_Open', 2.4, 0.4, 0.2, { type: 'regen', share: 0.33, time: 4 }),
  rally: form('✚', 'Cura tutta la squadra, anche chi aspetta fuori.', 15, 'Spell_Simple_Enter', 2.4, 0.4, 0.2, { type: 'regen', share: 0.24, time: 4, team: true }),
  vanish: form('◌', 'Sparisce: i nemici perdono il bersaglio e il primo colpo vale quasi il triplo.', 9, 'Sword_Block', 2.2, 0.25, 0.08, { type: 'vanish', time: 3.5, bonus: 2.8 }),
  scan: form('◉', 'Scopre i punti deboli dei nemici intorno: subiscono metà danni in più.', 10, 'Spell_Simple_Enter', 1.8, 0.3, 0.15, { type: 'mark', radius: 11, time: 6, bonus: 1.5 }),
  pull: form('⊚', 'Trascina a sé i nemici intorno e li lascia storditi.', 8, 'Spell_Simple_Enter', 1.85, 0.4, 0.15, { type: 'pull', radius: 8, damage: 14, stun: 1.3 }),
  charm: form('❂', 'Tre nemici cambiano parte e combattono per te.', 12, 'Spell_Simple_Enter', 1.8, 0.42, 0.16, { type: 'charm', range: 11, targets: 3, time: 6 }),
  sleep: form('☾', 'Blocca a lungo tutti i nemici intorno.', 11, 'Spell_Simple_Enter', 1.8, 0.42, 0.16, { type: 'nova', radius: 7, damage: 6, stun: 3, knock: 0 }),
  fear: form('☠︎', 'I nemici intorno scappano terrorizzati.', 9, 'Chest_Open', 2.2, 0.42, 0.16, { type: 'nova', radius: 6.5, damage: 12, stun: 1.4, knock: 13 }),
  cloud: form('≋', 'Riempie una zona: chi ci sta dentro rallenta e perde vita.', 9, 'Spell_Simple_Shoot', 1, 0.45, 0.14, { type: 'field', range: 9, radius: 3.4, time: 5.5, damage: 9, slow: 0.5 }),
  allies: form('❖', 'Chiama aiutanti che colpiscono da soli per qualche secondo, anche se cambi eroe.', 14, 'Spell_Simple_Enter', 1.9, 0.42, 0.16, { type: 'helpers', time: 8, every: 0.55, radius: 11, damage: 10 }),
  drain: form('♥︎', 'Toglie vita ai nemici intorno e la fa sua.', 8, 'Chest_Open', 2.3, 0.42, 0.17, { type: 'drain', radius: 5.2, damage: 16, heal: 0.7 }),
  boost: form('▲', 'Per qualche secondo picchia più forte e corre di più.', 14, 'Chest_Open', 2.4, 0.36, 0.15, { type: 'boost', time: 7, bonus: 1.5 }),
  time: form('⧗', 'Rallenta tutti i nemici per qualche secondo.', 11, 'Spell_Simple_Enter', 1.6, 0.45, 0.18, { type: 'slow', factor: 0.3, time: 4 }),
} satisfies Record<string, Form>;
export type FormId = keyof typeof FORMS;

/** Forme che fanno danno da sole: ogni eroe ne ha almeno una. */
const ATTACKS: ReadonlySet<FormId> = new Set(['bolt', 'beam', 'ridge', 'burst', 'blast', 'dash', 'lunge', 'reflex', 'warp', 'pull', 'cloud', 'allies', 'drain']);

/** Id del potere → forme, dalla più adatta. La prima regola che corrisponde vince: le eccezioni stanno in alto. */
const RULES: [RegExp, FormId[]][] = [
  [/_altrui|guarigione_delle|vitale|fede|conferimento|collaborazione|numero_di_alleati/, ['rally', 'boost', 'burst']],
  [/^(guarigione|rigenerazione|autosostent|sospensione|fotosintesi)/, ['heal', 'armor', 'drain']],
  [/^trasformazione_in_(elettric|energia|luce)/, ['dash', 'burst', 'bolt']],
  [/^trasformazione_in_(gas|nebbia|ombra|sciame|sabbia|acqua|carta)/, ['vanish', 'cloud', 'dash']],
  [/^trasformazione_in_|densita/, ['armor', 'ridge', 'blast']],
  [/^trasformazione_(animale|elementale)|metamorfosi|licantropia|imitazione_delle|simbiosi/, ['lunge', 'boost', 'blast']],
  [/^(immunita|resisten|invulner|armatura|scheletro|sopravviv|respirazione_in|adattamento_amb|scudi|campi|esoscheletro|magia_di_prot)|deviazione|bolle/, ['armor', 'blast', 'heal']],
  [/^assorbimento|vampir|consumo|digestione|tocco_letale|eredita/, ['drain', 'armor', 'burst']],
  [/^(aumento_delle_dim|gonfiamento|superforza|superrespiro|scavo)|onde_d_urto|terremot|portali_tramite_pugni/, ['blast', 'ridge', 'boost']],
  [/superveloc|superrifl|superagil|equilibrio|corsa_|accelerazione|destrezza|percezione_del_tempo|senso_del_pericolo|movimenti/, ['reflex', 'dash', 'boost']],
  [/salto|ricochet|elasticita|allungamento|arti_supp|adesione/, ['lunge', 'dash', 'blast']],
  [/teletrasp|portal|^viaggio|transito|distorsione|proiezione_astrale|trasporto_/, ['warp', 'dash', 'vanish']],
  [/^volo|^ali_|levitaz|nuoto|camminare|respirazione_sub/, ['dash', 'blast', 'lunge']],
  [/invisib|mimet|occult|intangib|riduzione_delle_dim|ricordo_di_se|alterazione_parz|colori|copie_illus/, ['vanish', 'warp', 'scan']],
  [/duplica|clona|avatar|animazione_|^evocazione$|spiriti|defunti|negrom|rianima|ectoplasma|animali|insett|rettil|organismi|naniti|macchine|disegni|alveare|artificiali/, ['allies', 'drain', 'burst']],
  [/gravit|magnet|massa|pressione$|inerzia|buchi|telecin|dei_metalli|liane|ragnat|seta$|tentac|attrito|vincolo|tornado/, ['pull', 'burst', 'ridge']],
  [/tempo|temporal/, ['time', 'burst', 'warp']],
  [/sonno|sogni|incub|paralisi|pietrif|congelam|silenz|soppress|annull|neutral|dissol|esilio|intrappol|tascabili|cancellaz|in_metallo/, ['sleep', 'burst', 'pull']],
  [/paur|panico|maledi|giudizio|esorcismo|sfortun|fortuna/, ['fear', 'cloud', 'sleep']],
  [/ipnosi|controllo_mentale|a_distanza|fiducia|feromon|possess|personalita|felicita|compass|rabbia|emozioni|empatia|parole|contratti|spirituale/, ['charm', 'sleep', 'burst']],
  [/potenziam|amplific|copia_|apprend|adattamento_tat|autoprog|incantamento|invenzione/, ['boost', 'blast', 'rally']],
  [/vist|vision(e|i)_(not|ter|tel|a_)|udito|olfatto|radar|ecoloc|percez|chiarov|precogn|retrocog|psicom|consapev|lettura|rilevam|calcolo|comprens|eidetica|intellig|occhi|biolumin|condivis|lingue|traduz/, ['scan', 'boost', 'burst']],
  [/elettric|fulmin|elettromag/, ['bolt', 'burst', 'beam']],
  [/artigli|zanne|armi_|spine|tatuaggi/, ['lunge', 'ridge', 'boost']],
  [/velen|acid|spore|gas|contag|nebbia|fumo|nuvol|clima|umid|neve|fungh|del_fuoco|del_calore|infernale|microonde|radiazioni|magma/, ['cloud', 'beam', 'burst']],
  [/ghiacc|rocci|terra|cristal|sabbi|legno|piant|veget|radic|ossa|vetro|carta|cera|metalli|ecosist/, ['ridge', 'burst', 'cloud']],
  [/_aria|vento|suono|vibraz|atmosf|ultrasuoni|voce/, ['blast', 'beam', 'burst']],
  [/tecnopat|hacking|interfaccia|digitali/, ['burst', 'scan', 'allies']],
  [/telepat|psich|mental|illusion|ricordi|memoria|dolore|sensi/, ['burst', 'charm', 'sleep']],
  [/^(generazione|emissione|proiezione|urlo|disint|visione|creazione)|laser|esplos/, ['beam', 'bolt', 'burst']],
];
const BY_UTILITY: Record<string, FormId[]> = {
  offense: ['beam', 'bolt', 'burst'], defense: ['armor', 'blast', 'heal'], support: ['boost', 'rally', 'burst'],
  control: ['bolt', 'burst', 'cloud'], rescue: ['rally', 'dash', 'burst'], mobility: ['dash', 'lunge', 'reflex'],
};

export function formsOf(p: Pick<PowerDefinition, 'id' | 'utility'>): FormId[] {
  const rule = RULES.find(([r]) => r.test(p.id));
  return rule?.[1] ?? BY_UTILITY[Object.entries(p.utility).sort((a, b) => b[1] - a[1])[0][0]];
}

/** Una forma diversa per ogni potere, con almeno un attacco. */
export function chooseForms(powers: Pick<PowerDefinition, 'id' | 'utility'>[]): FormId[] {
  const chosen: FormId[] = [];
  const spare: FormId[] = ['blast', 'boost', 'bolt', 'dash'];
  for (const p of powers) chosen.push([...formsOf(p), ...spare].find((f) => !chosen.includes(f))!);
  if (!chosen.some((f) => ATTACKS.has(f))) {
    const i = powers.findIndex((p) => formsOf(p).some((f) => ATTACKS.has(f)));
    chosen[Math.max(0, i)] = i < 0 ? 'blast' : formsOf(powers[i]).find((f) => ATTACKS.has(f))!;
  }
  return chosen;
}

const PHYSICAL_STATS = new Set(['FOR', 'RES', 'COM', 'VEL', 'FUR']);
export const kindOf = (p: Pick<PowerDefinition, 'primaryStat'>): DamageKind => (PHYSICAL_STATS.has(p.primaryStat) ? 'physical' : 'power');
