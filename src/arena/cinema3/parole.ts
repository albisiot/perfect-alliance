/**
 * Il sarto di Cinema 3.0 (D-110): legge la descrizione di un personaggio e sceglie corpo, volto, capelli, indumenti e
 * materiali. Le parole sono quelle di `looks.ts` (vocabolario in `parts.ts`), che valgono per tutte le grafiche; in più ci
 * sono quelle di `ritratti.ts`, scritte guardando il ritratto di ognuno:
 *
 * - `corpo:massiccio`, `volto:duro`, `eta:.7`, `origine:africa|asia|europa`, `pelle:c98f6c`
 * - `capelli:caschetto,321,654` (il secondo colore è quello del laccio o delle ciocche), `barba:piena,888`
 * - `forma:spalle=.3,pancia=.5` corregge i parametri del corpo e del viso, `umore:sorriso=.5` l'espressione
 * - `occhi:4a7,1.2` iride e luce; `efelidi:.6,a63,1`; `labbra:a33`; `trucco:.6,546`; `ciglia:1.3,-.2` sopracciglia
 * - `+veste-mantello:203040/panno,c9a24a/oro^.015*1.1` aggiunge o sostituisce un pezzo (colori nell'ordine a, b, c; poi
 *   `luce=…`, `metallo=…`), `-veste-cintura` lo toglie, `-arma*` toglie una famiglia
 * - `-parola` cancella una parola di `looks.ts`; `~saetta:fc4,guancia` aggiunge un disegno di `DISEGNI`
 *
 * È tutto deterministico: lo stesso personaggio esce sempre uguale.
 */
import * as THREE from 'three';
import type { BodyName } from './corpi';
import type { MatterName } from './matter';
import type { EyePaint, FacePaint, Layer } from './paint';
import { bodyFrom, type Recipe } from './ricetta';
import { SLOTS, type Slot, type Spec, type Tone, type Use } from './spec';
import { FACES, type FaceName } from './volti';

export type Token = { word: string; args: string[] };
const C = new THREE.Color(), H = { h: 0, s: 0, l: 0 };
const hex = (c: string) => parseInt(c.length === 3 ? [...c].map((d) => d + d).join('') : c, 16);
const isHex = (c: string) => /^([0-9a-f]{3}|[0-9a-f]{6})$/.test(c);
/** Colore più chiaro o più scuro. */
export const shade = (color: number, k: number) => C.set(color).multiplyScalar(k).getHex();
const blend = (a: number, b: number, t: number) => C.set(a).lerp(new THREE.Color(b), t).getHex();
const hsl = (color: number) => C.set(color).getHSL(H, THREE.SRGBColorSpace);
const light = (color: number) => hsl(color).l;
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
const SKINS = [0x4a2a1c, 0x643a27, 0x814f34, 0x9e6844, 0xba825b, 0xd19c78, 0xe2b194, 0xefcab3];
/** Carnagione umana: la tinta scritta in tre cifre si avvicina a una pelle vera di pari chiarezza. */
function humanSkin(color: number): { color: number; human: boolean } {
  const { h, s, l } = hsl(color);
  const human = h > 0.02 && h < 0.13 && s > 0.12 && l > 0.14 || l > 0.84 && s < 0.6 && h < 0.17;
  if (!human) return { color, human };
  const t = Math.min(6.99, Math.max(0, (l - 0.18) / 0.66 * 7)), i = Math.floor(t);
  return { color: blend(color, blend(SKINS[i], SKINS[i + 1], t - i), 0.62), human };
}
/** Il metallo che va con un colore: oro, rame, acciaio, oppure lamiera dipinta. */
export function metal(color: number): Tone {
  const { h, s, l } = hsl(color);
  if (s > 0.3 && h > 0.07 && h < 0.17 && l > 0.3) return { color, matter: 'oro' };
  if (s < 0.18) return l < 0.24 ? { color: shade(color, 1.3), matter: 'ferro' } : { color, matter: l > 0.72 ? 'argento' : 'satinato' };
  return { color, matter: 'corazza' };
}
const tone = (color: number, matter: MatterName, glow?: number): Tone => (glow ? { color, matter, glow } : { color, matter });

/** Nomi dei pezzi dei capelli per ogni parola, per uomini e donne: ne sceglie uno il personaggio. */
const HAIR: Record<string, [m: string[], f: string[]]> = {
  short: [['corti', 'corti-puliti', 'spazzolati', 'ciuffo'], ['corti', 'mossi-corti', 'ciuffo']], slick: [['indietro', 'piatti'], ['indietro']],
  swept: [['spazzolati', 'di-lato', 'ciuffo'], ['di-lato', 'mossi-corti']], curls: [['ricci', 'corti-ricci', 'mossi-corti'], ['ricci', 'ricci-bob', 'ricci-lunghi']],
  long: [['lunghi-indietro', 'lunghi'], ['lunghi', 'lunghi-mossi', 'lunghissimi']], bob: [['medi-mossi'], ['caschetto', 'medi-mossi']],
  braid: [['treccia'], ['treccia', 'treccia-alta']], braids: [['trecce'], ['trecce']], pony: [['coda-bassa'], ['coda-alta', 'coda-laterale', 'coda-bassa']],
  bun: [['crocchia-alta'], ['crocchia', 'chignon']], topknot: [['crocchia-alta'], ['crocchia-alta']], mohawk: [['cresta', 'cresta-lunga'], ['cresta-lunga', 'cresta']],
  locs: [['rasta', 'rasta-raccolti'], ['rasta', 'rasta-raccolti']], afro: [['afro'], ['afro']], wild: [['selvaggi', 'spettinati'], ['selvaggi']],
  blown: [['al-vento'], ['al-vento']], spikes: [['punte'], ['punte']], tails: [['codini'], ['codini']], tonsure: [['chierica'], ['chierica']], flattop: [['piatti'], ['piatti']],
  curls2: [['ricci'], ['ricci']], flames: [['fiamma'], ['fiamma']],
};
const BEARD: Record<string, string[]> = { beard: ['piena', 'corta', 'punta'], longbeard: ['lunga', 'vichinga'], goat: ['pizzetto', 'mosca'], stache: ['baffi', 'manubrio', 'tricheco'] };
const ORBIT: Record<string, [string, MatterName, MatterName, number?]> = {
  embers: ['braci', 'energia', 'energia'], shards: ['schegge', 'cristallo', 'cristallo'], water: ['acqua', 'vetro', 'vetro'], cubes: ['cubi', 'satinato', 'energia'], rocks: ['sassi', 'pietra', 'pietra'], stars: ['stelle', 'energia', 'energia'],
  wind: ['vento', 'fantasma', 'fantasma'], snow: ['neve', 'ghiaccio', 'ghiaccio'], drones: ['droni', 'satinato', 'energia'], bubbles: ['bolle', 'vetro', 'vetro'], papers: ['fogli', 'carta', 'carta'], sand: ['sabbia', 'terra', 'terra'],
  bolts: ['bulloni', 'ferro', 'satinato'], fire: ['fuochi', 'energia', 'energia'], ghosts: ['fantasmi', 'fantasma', 'fantasma'], leaves: ['foglie', 'foglia', 'foglia'], bees: ['api', 'pelo', 'pelo'], clubs: ['birilli', 'verniciato', 'verniciato'],
};
const WINGS: Record<string, [string, MatterName]> = { feather: ['piume', 'piume'], insect: ['insetto', 'fantasma'], stone: ['pietra', 'pietra'], glider: ['aliante', 'tessuto'], moth: ['falena', 'pelo'], sail: ['vela', 'plasma'], ribs: ['costole', 'osso'] };
/** Teste intere, per parola: pezzo e materiale delle parti a, b e c. */
const HEADS: Record<string, [string, MatterName, MatterName, MatterName]> = {
  angler: ['abisso', 'umida', 'umida', 'umida'], bear: ['orso', 'pelo', 'pelo', 'umida'], bell: ['campana', 'oro', 'satinato', 'ferro'], bird: ['corvo', 'piume', 'osso', 'osso'], block: ['golem', 'pietra', 'pietra', 'pietra'], bowl: ['tondo', 'umida', 'umida', 'umida'],
  cairn: ['sassi', 'pietra', 'pietra', 'pietra'], constellation: ['alieno', 'aliena', 'aliena', 'aliena'], dragon: ['drago', 'osso', 'squame', 'squame'], fish: ['pesce', 'squame', 'umida', 'umida'], frog: ['rospo', 'umida', 'umida', 'umida'], fusebox: ['fusibile', 'verniciato', 'satinato', 'satinato'],
  gargoyle: ['gargolla', 'pietra', 'pietra', 'pietra'], horse: ['cavallo', 'umida', 'plasma', 'umida'], hounds: ['cerberi', 'pelo', 'pelo', 'umida'], hull: ['scafo', 'ferro', 'verniciato', 'satinato'], jewel: ['gemma', 'cristallo', 'oro', 'oro'], loco: ['locomotiva', 'ferro', 'verniciato', 'satinato'],
  cat: ['gatto', 'pelo', 'pelo', 'umida'], mantis: ['mantide', 'aliena', 'aliena', 'aliena'], miner: ['minatore', 'ferro', 'verniciato', 'satinato'], moth: ['falena', 'pelo', 'pelo', 'pelo'], narwhal: ['narvalo', 'umida', 'umida', 'umida'], owl: ['gufo', 'piume', 'piume', 'piume'], paper: ['carta', 'carta', 'carta', 'carta'],
  plate3: ['maschera-tre', 'ceramica', 'oro', 'oro'], prism: ['prisma', 'cristallo', 'cristallo', 'cristallo'], radio: ['radio', 'legno', 'oro', 'tessuto'], rat: ['topo', 'pelo', 'umida', 'umida'], room: ['sala', 'cuoio', 'legno', 'legno'], safe: ['caveau', 'verniciato', 'oro', 'satinato'],
  signal: ['semaforo', 'verniciato', 'verniciato', 'verniciato'], snail: ['chiocciola', 'umida', 'ceramica', 'umida'], speakers: ['altoparlanti', 'verniciato', 'satinato', 'satinato'], tent: ['tenda', 'panno', 'panno', 'panno'], balloon: ['mongolfiera', 'seta', 'seta', 'seta'], trap: ['tagliola', 'ferro', 'satinato', 'ferro'],
  tunnel: ['galleria', 'pietra', 'pietra', 'pietra'], twig: ['vischio', 'foglia', 'corteccia', 'ceramica'], walrus: ['tricheco', 'umida', 'umida', 'umida'], weed: ['alghe', 'foglia', 'foglia', 'foglia'], wolf: ['lupo', 'pelo', 'pelo', 'umida'],
};
/** Teste che restano umane, con una pelle e un ornamento che umani non sono. */
const ODD: Record<string, { matter?: MatterName; add: (t: Tailor, a: number, b: number, c: number) => void }> = {
  arc: { matter: 'oscura', add: (t, a, b) => { t.wear('orna-quadrante', tone(b, 'oro'), tone(b, 'energia')); void a; } },
  drip: { matter: 'pietra', add: (t, a, b) => t.wear('orna-colate', tone(a, 'pietra'), tone(b, 'umida')) },
  eel: { matter: 'squame', add: (t, a, b) => { t.wear('orna-pinne', tone(a, 'squame'), tone(b, 'umida')); t.wear('orna-pinna-dorsale', tone(b, 'umida'), tone(a, 'squame')); } },
  flame: { matter: 'plasma', add: (t, a, b) => { t.wear('capelli-fiamma', tone(a, 'energia'), tone(b, 'energia')); } },
  glass: { matter: 'ghiaccio', add: (t, a, b) => t.wear('capelli-cristalli', tone(b, 'ghiaccio'), tone(a, 'ghiaccio')) },
  grass: { matter: 'foglia', add: (t, a, b) => t.wear('orna-erba', tone(a, 'foglia'), tone(b, 'foglia')) },
  harp: { matter: 'oscura', add: (t, _a, b) => t.wear('mano-arpa', tone(b, 'oro'), tone(b, 'energia')) },
  jelly: { matter: 'umida', add: () => {} },
  mushroom: { matter: 'umida', add: (t, a, b, c) => t.wear('orna-funghi', tone(a, 'umida'), tone(b, 'umida'), tone(c, 'umida')) },
  octopus: { matter: 'umida', add: (t, a, b) => t.wear('orna-tentacoli', tone(a, 'umida'), tone(b, 'umida')) },
  shadow: { matter: 'oscura', add: () => {} },
  skull: { matter: 'osso', add: (t, a, b) => t.wear('orna-maschera-teschio', tone(b, 'osso'), tone(a, 'umida')) },
  spark: { matter: 'plasma', add: (t, a, b) => t.wear('capelli-selvaggi', tone(a, 'energia'), tone(b, 'energia')) },
  static: { matter: 'fantasma', add: () => {} },
  thistle: { matter: 'foglia', add: (t, a, b) => { t.wear('orna-cardo', tone(b, 'foglia'), tone(a, 'pelo')); t.wear('orna-orecchie-elfo', tone(t.skin, 'foglia')); } },
  tree: { matter: 'corteccia', add: (t, a, b) => { t.wear('orna-foglie', tone(b, 'foglia'), tone(shade(b, 0.7), 'foglia'), tone(a, 'foglia')); } },
  water: { matter: 'plasma', add: () => {} },
};

type Draw = (t: Tailor, a: number, b: number) => Layer[];
/** Disegni sulla pelle o sulla tuta, da richiamare con `~nome:colore,colore`. */
export const DISEGNI: Record<string, Draw> = {
  saetta: (_t, a) => [{ y: [1.57, 1.70], side: 1, front: 1, pattern: 'ramo', q: [1.632, 0.075, 2, 0.050], color: a, matter: 'energia', glow: 1.5, relief: 0.2 }, { y: [1.512, 1.60], side: 1, pattern: 'ramo', q: [1.56, 0.07, 6, 0.045], color: a, matter: 'energia', glow: 1.3, relief: 0.2 }],
  'saetta-petto': (_t, a) => [{ shape: 'zigzag', s: [-0.0, 7, 1.3, 0.016], y: [1.12, 1.42], front: 1, color: a, matter: 'energia', glow: 1.3, relief: 0.6 }],
  'vene-braccia': (_t, a) => [{ arm: [0.05, 0.7], pattern: 'saetta', q: [15, 0.03, 4], color: a, matter: 'energia', glow: 1.3, relief: 0.2 }],
  'circuiti-viso': (_t, a) => [{ y: [1.5, 1.8], side: 1, pattern: 'circuiti', q: [62, 0.07, 3], color: a, matter: 'energia', glow: 1.5, relief: 0.25 }],
  'circuiti-braccia': (_t, a) => [{ arm: [0.05, 0.6], pattern: 'circuiti', q: [26, 0.07, 3], color: a, matter: 'energia', glow: 1.3, relief: 0.3 }],
  'rune-fronte': (_t, a) => [{ y: [1.715, 1.755], shape: 'centro', s: [0.045, 0, 1.7], front: 1, pattern: 'rune', q: [44, 0.06, 2], color: a, matter: 'energia', glow: 1.5, relief: 0.4 }],
  'strisce-guerra': (_t, a) => [{ y: [1.63, 1.662], front: 1, pattern: 'righe', q: [70, 0], color: a, relief: 0.05 }],
  lacrime: (_t, a) => [{ y: [1.6, 1.68], shape: 'zigzag', s: [0.033, 0.1, 1.6, 0.004], front: 1, color: a, relief: 0.05 }],
  lentiggini: (_t, a) => [{ pattern: 'puntini', q: [125, 0.17, 5], color: a, matter: 'pelle', glow: 1.4, relief: 0 }],
  domino: (_t, a) => [{ shape: 'domino', s: [0.03], color: a, matter: 'cuoio', relief: 0.6, edge: [0.0015, shade(a, 0.6)] }],
  cicatrice: (_t, a) => [{ y: [1.62, 1.74], shape: 'zigzag', s: [-0.040, 2, 1.69, 0.0009], front: 1, color: a, relief: -0.6, matter: 'pelle' }],
};
/** Dove cade un disegno della tuta; sceglie il personaggio fra sei tagli diversi. */
function suitLayers(cut: number, a: number, b: number, t: number | undefined, cloth: MatterName): Layer[] {
  const line: [number, number, number?] = [0.004, t ?? shade(b, 1.5), t ? 1.1 : 0];
  const all: Layer = { y: [-1, 1.5], arm: [-1, 0.53], color: a, matter: cloth, relief: 0.6 };
  const second: MatterName = cloth === 'kevlar' ? 'elastico' : 'kevlar';
  const legs: Layer = { y: [-1, 0.52], arm: [-1, 0.02], color: b, matter: second, relief: 0.9, edge: line };
  const cuts: Layer[][] = [
    [{ y: [-1, 1.44], arm: [-1, 0.02], shape: 'fianchi', s: [0.088, 0.022, 1.3], color: b, matter: second, relief: 1, edge: line }, { arm: [0.25, 0.53], color: b, matter: second, relief: 0.9, edge: line }],
    [{ y: [1.0, 1.5], arm: [-1, 0.2], shape: 'scollo', s: [1.3, 0.75], color: b, matter: second, relief: 1, edge: line }, legs, { arm: [0.3, 0.53], color: b, matter: second, relief: 0.8, edge: line }],
    [{ y: [0.95, 1.5], arm: [-1, 0.02], shape: 'centro', s: [0.045, 0.22, 1.15], color: b, matter: second, relief: 1, edge: line }, { arm: [0.1, 0.16], color: b, relief: 0.8, edge: line }, legs],
    [{ shape: 'muscoli', s: [0.032], y: [0.15, 1.46], color: b, matter: second, relief: 1.1, edge: [0.002, shade(b, 0.6)] }, { shape: 'fascia', s: [0, 0.012, 1.335], y: [1.2, 1.5], arm: [-1, 0.3], color: t ?? shade(a, 1.4), glow: t ? 1.2 : 0, relief: 0.8 }],
    [{ y: [1.0, 1.5], arm: [-1, 0.3], shape: 'spalle', s: [1.38, 0.14], color: b, matter: second, relief: 1.1, edge: line }, { y: [-1, 0.95], arm: [-1, 0], shape: 'esterno', s: [0.55], color: b, matter: second, relief: 0.8, edge: line }],
    [{ shape: 'fascia', s: [0.55, 0.055, 1.27], y: [0.95, 1.46], arm: [-1, 0.02], color: b, matter: second, relief: 1, edge: line }, { arm: [0.2, 0.36], color: b, relief: 0.8, edge: line }, { y: [0.45, 0.62], arm: [-1, 0], color: b, relief: 0.9, edge: line }],
    // Liscia: i pannelli li aggiunge la riga del ritratto.
    [],
  ];
  return [all, ...cuts[cut % cuts.length], { y: [0.96, 1.48], shape: 'centro', s: [0.0022, 0, 1], front: -1, color: shade(a, 0.6), relief: -0.8 }];
}

export class Tailor {
  sex: 'm' | 'f' | 'x' = 'm';
  size = 1;
  skin = 0xe2b394;
  human = true;
  matter: MatterName = 'pelle';
  body?: BodyName;
  face?: FaceName;
  age?: number;
  origin?: [number, number, number];
  shape: Record<string, number> = {};
  mood: Record<string, number> = {};
  hair?: number;
  hair2?: number;
  hairPieces: Use[] = [];
  iris?: number;
  eyeGlow = 0;
  eyeKind = 0;
  white = 0xe9e4de;
  glow = 0;
  alpha = 1;
  rim = 0xaa88ff;
  paintFace: Partial<FacePaint> = {};
  browFix: [number, number, number] = [1, 0, 0];
  layers: Layer[] = [];
  /** Disegni da stendere per ultimi, sopra tute e pelle. */
  late: Layer[] = [];
  uses: Use[] = [];
  bare = new Set<Spec['bare'][number]>();
  echo?: Spec['echo'];
  blade = false;
  hasHead = false;
  nohead = false;
  /** Il personaggio ha qualcosa addosso: senza abiti la pelle resta com'è. */
  dressed = false;
  legs = false;
  constructor(readonly id: string) {}
  /** Numero da 0 a n−1, sempre lo stesso per questo personaggio e questa scelta. */
  /** Scelte fissate dalla riga del ritratto, per nome. */
  forced: Record<string, number> = {};
  pick(n: number, what = '') { return this.forced[what] ?? hash(this.id + what) % n; }
  has(piece: string) { return this.uses.some((u) => u.piece.startsWith(piece)); }
  wear(piece: string, a: Tone, b?: Tone, c?: Tone, more: Partial<Use> & { tones?: Use['tones'] } = {}) {
    const tones: Use['tones'] = { a, b: b ?? { ...a, color: shade(a.color, 0.7) }, c: c ?? b ?? a, metallo: this.hardware, scuro: tone(0x1c1816, 'gomma'), luce: tone(this.rim, 'energia'), osso: tone(0xe0d6bc, 'osso'), occhi: tone(this.iris ?? this.rim, 'occhio', 0.9), pupilla: tone(0x060606, 'occhio'), ...more.tones };
    this.uses = this.uses.filter((u) => u.piece !== piece);
    this.uses.push({ piece, ...more, tones });
  }
  drop(name: string) {
    const all = name.endsWith('*');
    this.uses = this.uses.filter((u) => (all ? !u.piece.startsWith(name.slice(0, -1)) : u.piece !== name));
  }
  hardware: Tone = tone(0xb8bcc2, 'satinato');
  /** Stoffa esterna adatta al colore: cuoio per i bruni, panno e tessuto per gli altri. */
  cloth(color: number, kinds: MatterName[], what = ''): MatterName {
    const { h, s, l } = hsl(color);
    if (kinds.includes('cuoio') && (h < 0.12 && s > 0.2 && l < 0.34 || l < 0.16)) return 'cuoio';
    const rest = kinds.filter((k) => k !== 'cuoio');
    return rest[this.pick(rest.length, `stoffa${what}`)];
  }
  /** Calzoni e scarpe: tre modi di portarli. */
  lower(color: number, smart = false, boots?: number) {
    if (this.legs) return;
    this.legs = true;
    this.layers.push({ y: [-1, 1.03], arm: [-1, 0.02], color: shade(color, 0.8), matter: 'elastico', relief: 0 });
    const cloth = this.cloth(color, smart ? ['panno'] : ['tessuto', 'tecnico', 'cuoio'], 'calzoni');
    const leather = tone(boots ?? (light(color) < 0.2 ? 0x33251c : shade(0x3a2a20, 0.8 + this.pick(4, 'cuoio') * 0.15)), 'cuoio');
    const way = smart ? 0 : this.pick(4, 'gambe');
    if (way === 0) { this.wear('veste-calzoni-lunghi', tone(color, cloth)); this.wear('veste-scarpe', tone(0x241a15, 'cuoio'), undefined, undefined); }
    else if (way === 1) { this.wear('veste-calzoni', tone(color, cloth)); this.wear(this.sex === 'f' ? 'veste-stivali-alti' : 'veste-stivali', leather); }
    else if (way === 2) { this.wear('veste-calzoni-tattici', tone(color, 'tecnico'), undefined, tone(shade(color, 0.6), 'kevlar')); this.wear('veste-anfibi', leather); }
    else { this.wear('veste-calzoni', tone(color, cloth)); this.wear('veste-anfibi', leather); }
  }
  /** Maglia dipinta sul corpo, per chi porta la giacca aperta o le braccia nude. */
  shirt(color: number, sleeve = 0.1, matter: MatterName = 'tessuto') {
    this.layers.push({ y: [0.9, 1.475], arm: [-1, sleeve], color, matter, relief: 0.8, edge: [0.0035, shade(color, 0.75)] });
  }
}

type Word = (t: Tailor, a: number, b: number, c: number | undefined, args: string[]) => void;
/** Abiti: il primo che si incontra veste anche le gambe. */
const OUTFITS: Record<string, Word> = {
  suit(t, a, b, c) {
    t.legs = true;
    const cloth = (['elastico', 'tecnico', 'kevlar'] as const)[t.pick(3, 'tuta')];
    t.layers.push(...suitLayers(t.pick(6, 'taglio'), a, b, c, cloth));
    const trim = c ?? shade(b, 1.35);
    t.wear('veste-stivali-tuta', tone(b, 'cuoio'), tone(trim, 'gomma'));
    t.wear(t.pick(2, 'guanti') ? 'veste-guanti-lunghi' : 'veste-guanti', tone(b, 'cuoio'), tone(trim, 'gomma'), tone(trim, c ? 'energia' : 'gomma'));
    t.wear(t.pick(3, 'cinta') ? 'veste-cintura-tattica' : 'veste-cintura', tone(shade(b, 0.8), 'cuoio'), tone(b, 'cuoio'));
    if (t.pick(2, 'collo')) t.wear('veste-collo-alto', tone(b, 'tecnico'));
    if (t.pick(3, 'gin') === 0) t.wear('arma-ginocchiere', tone(b, 'gomma'), undefined, tone(trim, 'gomma'));
  },
  jacket(t, a, b, c) {
    const cloth = t.cloth(a, ['tecnico', 'tessuto', 'cuoio'], 'giacca'), dark = tone(shade(a, 0.62), cloth);
    const hooded = t.words.has('hooddown');
    if (hooded && t.pick(2, 'felpa') && !c) t.wear('veste-felpa', tone(a, 'panno'), tone(shade(a, 0.7), 'panno'), tone(shade(a, 0.8), 'panno'));
    else if (t.pick(5, 'aperta') < 2) { t.shirt(c !== undefined && light(c) < 0.9 ? blend(c, 0x22242a, 0.35) : shade(b, 1.4)); t.wear('veste-giacca-aperta', tone(a, cloth), dark, c === undefined ? dark : tone(c, cloth)); }
    else t.wear('veste-giacca', tone(a, cloth), tone(shade(a, 0.78), cloth), c === undefined ? dark : tone(c, cloth));
    t.lower(b);
    if (t.pick(3, 'cinta') === 0) t.wear('veste-cintura', tone(0x33251c, 'cuoio'));
  },
  coat(t, a, b, c) {
    const cloth = t.cloth(a, ['panno', 'tessuto', 'cuoio'], 'cappotto'), dark = tone(shade(a, 0.66), cloth), trim = c === undefined ? dark : tone(c, light(c) > 0.35 && hsl(c).s > 0.3 ? 'seta' : cloth);
    if (c !== undefined) t.hardware = metal(c);
    if (t.pick(5, 'chiuso') < 2) t.wear('veste-cappotto-chiuso', tone(a, cloth), dark, trim);
    else { t.shirt(shade(b, 1.25), 0.1, 'tessuto'); t.wear('veste-cappotto', tone(a, cloth), dark, trim); }
    t.lower(b);
  },
  robe(t, a, b) {
    t.layers.push({ y: [-1, 1.47], arm: [-1, 0.5], color: shade(a, 0.75), matter: 'tessuto', relief: 0 });
    t.wear('veste-tunica', tone(a, (['panno', 'lana', 'tessuto', 'seta'] as const)[t.pick(3, 'veste')]), tone(b, 'tessuto'));
    if (t.pick(2, 'fascia')) t.wear('veste-fascia', tone(b, 'seta')); else t.wear('veste-cintura', tone(shade(b, 0.6), 'cuoio'));
    t.wear('veste-scarpe', tone(0x33251c, 'cuoio')); t.legs = true;
  },
  dress(t, a, b) {
    t.layers.push({ y: [-1, 1.47], arm: [-1, 0.22], color: a, matter: 'seta', relief: 0.5 }, { y: [-1, 1.0], arm: [-1, 0.02], color: shade(b, 0.55), matter: 'elastico', relief: 0 });
    t.wear('veste-abito', tone(a, (['seta', 'tessuto', 'panno'] as const)[t.pick(3, 'abito')]), tone(b, 'seta'));
    if (t.pick(2, 'stivali')) t.wear('veste-stivali', tone(shade(b, 0.5), 'cuoio')); else t.wear('veste-scarpe', tone(shade(b, 0.5), 'cuoio'));
    t.wear('veste-cintura', tone(shade(b, 0.8), 'cuoio')); t.legs = true;
  },
  armor(t, a, b, c) {
    const plate = metal(a), edge = c === undefined ? metal(shade(a, 1.35)) : metal(c), under = tone(b, 'kevlar');
    const over = t.legs || t.dressed;
    if (!over) t.layers.push({ y: [-1, 1.5], arm: [-1, 0.53], color: b, matter: 'kevlar', relief: 0.7 }, { shape: 'muscoli', s: [0.03], y: [0.1, 1.4], color: shade(b, 1.25), matter: 'tecnico', relief: 0.8 });
    const modern = c !== undefined || t.pick(2, 'moderna') === 1;
    const glow = { tones: { luce: tone(c ?? t.rim, 'energia') } };
    if (modern) { t.wear('arma-corazza-tecno', plate, under, edge, glow); t.wear('arma-bracciali-tecno', plate, under, edge, glow); }
    else { t.wear('arma-corazza', plate, under, edge, glow); t.wear('arma-bracciali', plate, under, edge, glow); }
    t.wear(`arma-spallacci${['', '-tondi', '-punte', '-grandi'][t.pick(4, 'spalle')]}`, plate, under, edge, glow);
    if (!over) {
      t.legs = true;
      t.wear('veste-stivali-tuta', under, tone(shade(b, 0.7), 'gomma')); t.wear('arma-schinieri', plate, under, edge, glow); t.wear('veste-guanti', under, edge);
      if (t.pick(2, 'cosce')) t.wear('arma-cosciali', plate, under, edge); else t.wear('arma-gonnellino', plate, under, edge);
      if (!modern) t.wear('veste-cintura', tone(0x33251c, 'cuoio')); else t.wear('veste-cintura-tattica', under, under);
    }
  },
  vest(t, a, b, c) {
    t.shirt(c === undefined ? shade(a, 0.7) : c, 0.05);
    t.wear('veste-panciotto', tone(a, t.cloth(a, ['tecnico', 'tessuto', 'cuoio'], 'gilet')), tone(c ?? shade(a, 0.6), 'cuoio'));
    t.lower(b); t.wear('veste-cintura', tone(0x3a2a20, 'cuoio'));
    if (t.pick(2, 'polsi') && !t.words.has('gloves')) t.wear('arma-bracciali', tone(0x3f2c20, 'cuoio'), tone(0x2a1d15, 'cuoio'), tone(0x54402e, 'cuoio'));
  },
  gilet(t, a, b, c) {
    t.wear('veste-camicia', tone(c ?? 0xe8e6e0, 'tessuto')); t.wear('veste-panciotto', tone(a, 'panno'), tone(shade(a, 0.7), 'panno')); t.lower(b, true); t.wear('veste-cintura', tone(0x2a1d15, 'cuoio'));
    t.layers.push({ y: [0.9, 1.47], arm: [-1, 0.5], color: shade(c ?? 0xe8e6e0, 0.85), matter: 'tessuto', relief: 0 });
  },
  overall(t, a, b) { t.wear('veste-maglietta', tone(b, 'tessuto')); t.legs = true; t.layers.push({ y: [-1, 1.4], arm: [-1, 0.02], color: shade(a, 0.8), matter: 'tessuto', relief: 0 }); t.wear('veste-salopette', tone(a, 'tessuto')); t.wear('veste-anfibi', tone(0x3a2a20, 'cuoio')); },
  fancy(t, a, b, c) {
    t.shirt(b, 0.5); t.wear('veste-giacca-aperta', tone(a, (['panno', 'tessuto', 'satinato'] as const)[t.pick(2, 'completo')]), tone(shade(a, 0.7), 'panno'), tone(shade(a, 0.8), 'panno'));
    t.wear(t.pick(4, 'collo') ? 'veste-cravatta' : 'veste-papillon', tone(c ?? b, 'seta'), metal(0xc9a24a)); t.lower(a, true);
  },
  bare(t, a) { t.lower(a); t.wear('veste-cintura', tone(0x3a2a20, 'cuoio')); },
  nude(t, a) { const s = humanSkin(a); t.skin = s.human ? s.color : a; if (!s.human) t.human = false; },
};
const shoulders = (t: Tailor, a: Tone, b: Tone, c: Tone) => { t.drop('arma-spallacci*'); t.wear(`arma-spallacci${['-tondi', '', '-grandi'][t.pick(3, 'pads')]}`, a, b, c); };
const headgear = (name: string, ma: MatterName, mb: MatterName = ma): Word => (t, a, b) => t.wear(`copri-${name}`, tone(a, ma), tone(b, mb));
const spread = (name: string, ma: MatterName, mb: MatterName = ma): Word => (t, a, b) => t.wear(`sparsi-${name}`, tone(a, ma), tone(b, mb));
const held = (name: string, tones: (a: number, b: number) => [Tone, Tone?, Tone?]): Word => (t, a, b) => { const [x, y, z] = tones(a, b); t.blade = true; t.wear(`mano-${name}`, x, y, z, { tones: { scuro: tone(0x2a1d15, 'cuoio') } }); };
const leather = (c: number): MatterName => (hsl(c).s < 0.2 && light(c) > 0.5 ? 'tessuto' : 'cuoio');

const PARTS: Record<string, Word> = {
  // Testa
  glasses: (t, a) => t.wear(t.pick(3, 'lenti') ? 'volto-occhiali-quadri' : 'volto-occhiali', metal(a), tone(blend(a, 0xcfe0ea, 0.75), 'vetro')),
  goggles: (t, a, b) => t.wear(t.pick(2, 'occhialoni') ? 'volto-occhialoni-su' : 'volto-occhialoni', tone(b, 'cuoio'), tone(shade(b, 0.7), 'cuoio'), undefined, { tones: { luce: tone(a, 'vetro', 0.06) } }),
  lens: (t, a) => t.wear('volto-lente', tone(0x3a3f48, 'satinato'), undefined, undefined, { tones: { luce: tone(a, 'energia') } }),
  implant: (t, a) => t.wear('volto-impianto', tone(0x8b929c, 'satinato'), undefined, undefined, { tones: { luce: tone(a, 'energia') } }),
  patch: (t, a) => t.late.push({ y: [1.56, 1.84], shape: 'disco', s: [0.07, 1.72, 0.045], side: 1, color: a, matter: 'osso', relief: 0.4 }),
  visor: (t, a) => t.wear('volto-visore', tone(0x2a2e36, 'satinato'), undefined, undefined, { tones: { luce: tone(a, 'energia') } }),
  mask: (t, a, b) => t.wear('volto-maschera', metal(a), undefined, tone(b, 'oro')),
  paint: (t, a, b) => t.late.push({ y: [1.54, 1.765], front: 1, shape: 'tutto', color: a, matter: 'pelle', relief: 0 }, { y: [1.64, 1.73], shape: 'zigzag', s: [0.031, 0.1, 1.6, 0.004], front: 1, color: b, relief: 0 }),
  eye: (t, a) => { t.eyeRight = { iris: a, glow: 0.9 }; },
  third: (t, a) => t.wear('orna-terzo-occhio', tone(t.skin, t.matter), undefined, undefined, { tones: { occhi: tone(a, 'occhio', 1.5) } }),
  eyes4: (t, a) => t.wear('orna-quattro-occhi', tone(t.skin, t.matter), undefined, undefined, { tones: { occhi: tone(a, 'occhio', 1) } }),
  headset: (t, a, b) => t.wear('volto-cuffie', tone(a, 'plastica'), tone(b, 'gomma')),
  phones: (t, a) => t.wear('veste-cuffie-collo', tone(a, 'plastica'), tone(shade(a, 0.6), 'gomma')),
  band: (t, a) => t.wear('copri-fascia', tone(a, 'tessuto')),
  cap: headgear('berretto', 'panno'), peak: (t, a, b) => t.wear('copri-visiera', tone(a, 'panno'), tone(b, 'verniciato'), tone(shade(a, 0.55), 'panno')), beanie: headgear('berretta', 'lana'), hat: headgear('cappello', 'panno', 'cuoio'), tophat: headgear('cilindro', 'seta'),
  hard: (t, a) => t.wear('copri-elmetto', tone(a, 'plastica'), undefined, tone(shade(a, 0.7), 'gomma')),
  helmet: (t, a, b) => t.wear('copri-elmo', metal(a), undefined, metal(b)),
  crown: (t, a, b) => t.wear(t.pick(2, 'corona') ? 'copri-corona' : 'copri-corona-alta', metal(a), undefined, undefined, { tones: { luce: tone(b, 'cristallo', 0.5), metallo: metal(b) } }),
  hood: (t, a) => { t.drop('veste-cappuccio-giu'); t.wear('veste-cappuccio', tone(a, 'panno'), tone(shade(a, 0.55), 'panno')); },
  veil: (t, a, b) => t.wear('veste-cappuccio', tone(a, 'seta'), tone(b, 'seta')),
  hooddown: (t, a) => { if (!t.has('veste-felpa')) t.wear('veste-cappuccio-giu', tone(a, 'panno')); },
  halo: (t, a) => t.wear(t.pick(2, 'aureola') ? 'orna-aureola' : 'orna-aureola-raggi', tone(a, 'energia'), tone(shade(a, 1.2), 'energia')),
  halos: (t, a, b) => t.wear('orbita-anelli', tone(a, 'energia'), tone(b, 'energia')),
  curlers: (t, a) => t.wear('orna-bigodini', tone(a, 'plastica'), tone(0xe8e0d8, 'plastica')),
  dome: (t, a) => t.wear('copri-bolla', tone(0x8b929c, 'satinato'), tone(a, 'vetro')),
  prawn: (t, a, b) => t.wear('orna-gambero', tone(a, 'umida'), tone(b, 'umida')),
  pins: (t, a) => t.wear('copri-diadema', metal(a), undefined, undefined, { tones: { luce: tone(a, 'ceramica') } }),
  horns: (t, a) => t.wear(`orna-corna${['', '-montone', '-toro'][t.pick(3, 'corna')]}`, tone(a, 'osso'), tone(shade(a, 1.5), 'osso')),
  hornlets: (t, a) => t.wear('orna-cornetti', tone(a, 'osso')), antlers: (t, a) => t.wear('orna-palchi', tone(a, 'osso')),
  antennae: (t, a, b) => t.wear('orna-antenne', tone(a, 'aliena'), tone(b, 'energia')), crest: (t, a, b) => t.wear('orna-carapace', tone(a, 'aliena'), tone(b, 'aliena')),
  fins: (t, a, b) => { t.wear('orna-pinne', tone(a, 'umida'), tone(b, 'umida')); t.wear('orna-pinna-dorsale', tone(a, 'umida'), tone(b, 'umida')); },
  tentacles: (t, a, b) => t.wear('orna-tentacoli', tone(a, 'umida'), tone(b, 'umida')), medusa: (t, a, b) => t.wear('orna-medusa', tone(b, 'umida'), tone(a, 'umida'), tone(blend(b, 0xffffff, 0.35), 'plasma')),
  ears: (t, a, _b, _c, args) => { const kind = { elf: 'elfo', fin: 'elfo', round: 'tonde', long: 'lunghe', point: 'feline' }[args[0]] ?? 'feline'; if (args[0] === 'fin') t.wear('orna-pinne', tone(a, 'umida'), tone(shade(a, 0.7), 'umida')); else t.wear(`orna-orecchie-${kind}`, tone(a, args[0] === 'elf' ? t.matter : 'pelo'), tone(shade(a, 1.3), 'pelle')); },
  // Busto
  scarf: (t, a, b) => t.wear(t.pick(3, 'sciarpa') ? 'veste-sciarpa' : 'veste-sciarpa-avanti', tone(a, 'lana'), tone(b, 'lana')),
  cape: (t, a, b) => t.wear(t.pick(4, 'mantello') === 0 ? 'veste-mantello-corto' : 'veste-mantello', tone(a, (['panno', 'seta', 'tessuto'] as const)[t.pick(3, 'cappa')]), tone(b, 'seta'), undefined, { tones: { luce: t.hardware } }),
  capemantle: (t, a) => t.wear('veste-mantellina', tone(a, 'panno'), tone(shade(a, 0.7), 'seta'), undefined, { tones: { luce: t.hardware } }),
  pads: (t, a, b) => shoulders(t, metal(a), tone(shade(a, 0.5), 'cuoio'), metal(b)),
  fur: (t, a) => t.wear('veste-pelliccia', tone(a, 'pelo')),
  strap: (t, a, b, c) => (c === undefined && b === shade(a, 0.7) ? t.wear('veste-tracolla', tone(a, leather(a))) : t.wear('veste-bandoliera', tone(a, leather(a)), tone(0x8b929c, 'satinato'), undefined, { tones: { luce: tone(b, 'vetro', 0.7) } })),
  bag: (t, a) => t.wear('veste-borsa', tone(a, leather(a)), tone(shade(a, 0.7), 'cuoio')),
  apron: (t, a) => t.wear('veste-grembiule', tone(a, leather(a)), tone(shade(a, 0.7), 'cuoio')),
  gloves: (t, a) => { t.drop('veste-guanti*'); t.wear('veste-guanti', tone(a, hsl(a).l > 0.75 ? 'tessuto' : 'cuoio'), tone(shade(a, 0.75), 'cuoio')); },
  pack: (t, a) => t.wear('veste-zaino', tone(a, 'tecnico'), tone(shade(a, 0.65), 'cuoio')), jet: (t, a, b) => t.wear('arma-propulsori', metal(a), tone(shade(a, 0.6), 'satinato'), metal(b), { tones: { luce: tone(b, 'energia') } }),
  chain: (t, a) => t.wear('veste-catena', metal(a)), beads: (t, a) => t.wear('veste-perle', tone(a, light(a) > 0.75 ? 'ceramica' : 'vetro', 0.15), metal(0xc9a24a)), keys: (t, a) => t.wear('veste-chiavi', metal(a), metal(shade(a, 0.8))),
  sash: (t, a) => { t.drop('veste-cintura*'); t.wear('veste-fascia', tone(a, 'seta')); }, collar: (t, a) => t.wear('veste-collare', tone(0x3a3f48, 'satinato'), undefined, undefined, { tones: { luce: tone(a, 'energia') } }),
  buffers: (t, a, b) => t.wear('arma-respingenti', metal(a), tone(b, 'ferro')),
  stripe: (t, a) => { t.late.push({ shape: 'anelli', s: [0.34, 0.03, 0.2], arm: [0.02, 0.5], color: a, glow: 0.7, relief: 0.4 }); t.trim = a; },
  // Mani
  orbs: (t, a, b) => t.wear('mani-luce', tone(a, 'energia'), tone(b, 'energia')), orb: (t, a) => t.wear('mano-globo', metal(0xc9a24a), tone(a, 'plasma', 0.6)),
  sword: (t, a, b) => { t.blade = true; t.wear(b === shade(a, 0.7) ? 'mano-spada' : 'mano-spada-energia', tone(a, b === shade(a, 0.7) ? 'acciaio' : 'satinato'), tone(b, 'energia'), metal(0xc9a24a), { tones: { luce: tone(a, 'energia') } }); },
  saber: (t, a) => { t.blade = true; t.wear('mano-sciabola', metal(a)); }, staff: (t, a, b) => { t.blade = true; t.wear(b === shade(a, 0.7) ? 'mano-bastone-nodoso' : 'mano-bastone', tone(a, 'legno'), tone(b, 'energia')); },
  cane: held('bastone-passeggio', (a, b) => [tone(a, 'legno'), metal(b)]), hammer: held('martello', (a, b) => [metal(b), tone(a, 'legno')]), wrench: held('chiave-inglese', (a) => [metal(a)]), pick: held('piccone', (a, b) => [metal(b), tone(a, 'legno')]),
  scythe: held('falce', (a, b) => [metal(b), tone(a, 'legno')]), shovel: held('pala', (a, b) => [metal(b), tone(a, 'legno')]), pole: held('asta', (a, b) => [tone(a, 'legno'), tone(b, 'energia')]), gun: held('pistola', (a) => [metal(a)]), rifle: held('fucile', (a) => [metal(a)]), xbow: held('balestra', (a, b) => [tone(a, 'legno'), metal(b)]),
  lantern: (t, a, b) => t.wear('mano-lanterna', metal(a), tone(b, 'energia')), mega: (t, a) => t.wear('mano-megafono', metal(a), metal(a)), book: (t, a, b) => t.wear('mano-libro', tone(a, 'cuoio'), tone(b, 'carta')), fan: (t, a) => t.wear('mano-ventaglio', tone(a, 'osso'), tone(a, 'carta')),
  case: (t, a, b) => t.wear('mano-valigetta', tone(a, 'cuoio'), metal(b)), cup: (t, a, b) => t.wear('mano-tazza', tone(a, 'ceramica'), tone(b, 'vetro', 0.5)), shield: (t, a, b) => t.wear(t.pick(2, 'scudo') ? 'mano-scudo' : 'mano-scudo-tondo', light(a) > 0.55 ? tone(a, 'plasma') : metal(a), light(a) > 0.55 ? tone(b, 'energia') : metal(b)),
  girder: (t, a) => t.wear('mano-trave', metal(a), metal(shade(a, 0.8))), slab: (t, a) => t.wear('mano-lastra', tone(a, 'pietra')), bass: (t, a) => t.wear('mano-chitarra', tone(a, 'verniciato'), tone(0x3a2418, 'legno')), net: (t, a) => t.wear('mano-rete', tone(a, 'tessuto'), metal(0x888888)), anvil: (t, a) => t.wear('mano-incudine', metal(a)),
  claws: (t, a) => { t.drop('veste-guanti*'); t.wear('mani-artigli', tone(a, light(a) < 0.3 ? 'osso' : 'corazza')); }, drill: (t, a, b) => t.wear('mani-trapano', metal(a), metal(b)),
  fists: (t, a, b) => { t.drop('veste-guanti*'); const rocky = t.words.has('stones') || t.words.has('golem'); t.wear('mani-pugni', rocky ? tone(a, 'pietra') : metal(a), rocky ? tone(b, 'pietra') : metal(b)); }, armr: (t, a, b) => t.wear('mani-braccio-gigante', metal(a), metal(b)),
  sleeves: (t, a) => { t.late.push({ arm: [0.26, 0.56], pattern: 'esagoni', q: [34, 0.07, 1, 1], color: a, matter: 'energia', glow: 1.1, relief: 0.4 }); t.wear('arma-bracciali-tecno', tone(0x3a3f48, 'satinato'), tone(0x22262c, 'gomma'), metal(a), { tones: { luce: tone(a, 'energia') } }); },
  // Sulla pelle e sui vestiti
  tattoo: (t, a) => t.late.push({ arm: [0.06, 0.5], pattern: 'tatuaggio', q: [13, 0.16, 2], color: a, relief: 0, matter: t.matter, glow: light(a) > 0.45 ? 0.9 : 0 }, { y: [1.46, 1.57], pattern: 'tatuaggio', q: [22, 0.16, 3], color: a, relief: 0, matter: t.matter, glow: light(a) > 0.45 ? 0.9 : 0 }),
  spots: (t, a) => t.late.push({ pattern: 'puntini', q: [24, 0.34, 3], color: a, matter: 'umida', glow: 1.2, relief: 0.3 }), cracks: (t, a) => t.late.push({ pattern: 'crepe', q: [12, 0.026, 2, 0.06], color: a, matter: 'lava', glow: 1.5, relief: 1.2 }),
  stars: (t, a) => t.late.push({ pattern: 'stelle', q: [34, 1, 2], color: blend(a, 0xffffff, 0.3), glow: 1.6, relief: 0, matter: t.matter }), runes: (t, a) => t.late.push({ y: [1.08, 1.43], arm: [-1, 0.5], front: 1, pattern: 'rune', q: [20, 0.035, 2], color: a, matter: 'energia', glow: 0.8, relief: 0.6 }),
  scanlines: (t, a) => t.late.push({ pattern: 'righe', q: [46, 0], color: a, glow: 0.5, relief: 0, matter: 'fantasma' }), scales: (t, a, b) => { t.wear('sparsi-scaglie', tone(a, 'squame'), tone(b, 'squame')); t.scaly = true; },
  double: (t, a, _b, _c, args) => { t.echo = { color: a, two: args[0] === 'two' }; },
  fluff: spread('pelo', 'pelo'), feathers: spread('piume', 'piume'), crystals: spread('cristalli', 'cristallo'), stones: spread('sassi', 'pietra'), plates: (t, a, b) => t.wear('sparsi-placche', metal(a), metal(b)), coral: spread('corallo', 'osso'), vines: spread('viticci', 'corteccia', 'foglia'), leaves: spread('foglie', 'foglia'), flowers: spread('fiori', 'foglia'),
  moss: spread('muschio', 'muschio'), mushrooms: spread('funghi', 'umida', 'osso'), thorns: spread('spine', 'osso'), ice: spread('ghiaccio', 'ghiaccio'), drips: spread('gocce', 'umida'), bolts: (t, a) => t.wear('sparsi-bulloni', metal(a)), cables: spread('cavi', 'gomma'),
  mist: (t, a, b) => t.wear('orbita-nuvole', tone(a, 'fantasma'), tone(b, 'fantasma')), smoke: (t, a, b) => { if (!t.has('orbita-nuvole')) t.wear('orbita-nuvole', tone(a, 'fantasma'), tone(b, 'fantasma')); },
  arms4: (t, a) => t.wear('corpo-braccia', tone(a, t.matter)),
  wings: (t, a, b, c, args) => { const [name, matter] = WINGS[args[0]] ?? WINGS.feather; const col = args.filter(isHex).map(hex); void a; void b; void c; const [x, y = shade(x, 0.7), z = y] = col; if (name === 'falena') t.wear('ali-falena', tone(y, matter), tone(z, matter), tone(x, matter)); else if (name === 'insetto') t.wear('ali-insetto', tone(x, matter), tone(y, 'aliena')); else if (name === 'aliante') t.wear('ali-aliante', metal(y), tone(x, matter)); else if (name === 'vela') t.wear('ali-vela', tone(y, 'energia'), tone(x, matter)); else t.wear(`ali-${name}`, tone(x, matter), tone(y, matter), tone(z, matter)); },
  tail: (t, a, b, _c, args) => t.wear(args[0] === 'bushy' ? 'coda-folta' : 'coda-lunga', tone(a, args[0] === 'bushy' ? 'pelo' : t.matter === 'pelle' ? 'squame' : t.matter), tone(b, args[0] === 'bushy' ? 'pelo' : 'umida')),
  orbit: (t, _a, _b, _c, args) => { const o = ORBIT[args[0]]; if (!o) return; const [x, y = x] = args.filter(isHex).map(hex); t.wear(`orbita-${o[0]}`, tone(x, o[1]), tone(y, o[2])); },
  streak: (t, a) => { t.hair2 = a; t.streak = true; }, sidehair: (t, a) => t.comb('di-lato', a), chin: () => {},
};
/** Corpi interi che non sono di carne. */
const BODIES: Record<string, Word> = {
  golem: (t, a, b, c) => { t.stone(['pietre', 'ciottoli', 'blocchi'][t.pick(2, 'massi')], tone(a, 'pietra'), tone(b, 'pietra'), tone(c ?? shade(a, 1.2), 'pietra')); },
  robot: (t, a, b, c) => { t.stone('macchina', metal(a), metal(b), tone(c ?? t.rim, 'energia')); },
  trunk: (t, a, b) => { t.stone('corteccia', tone(a, 'corteccia'), tone(b, 'corteccia')); },
  swarm: (t, a, b, c) => {
    t.stone('sciame', tone(a, 'foglia'), tone(b, 'foglia'), tone(c ?? shade(a, 1.3), 'foglia'));
    if (!t.hasHead && !t.words.has('head')) { t.hasHead = true; t.bare.add('testa'); t.wear('testa-sciame', tone(a, 'foglia'), tone(c ?? shade(a, 1.3), 'foglia'), tone(b, 'foglia')); }
  },
  // Un corpo a botte con braccia e gambe vere, imbottite dello stesso materiale.
  blob: (t, a, b, c) => {
    const skin = tone(a, 'cuoio'), two = tone(b, 'cuoio'), edge = tone(c ?? b, 'satinato');
    t.legs = true; t.bare.add('mani');
    t.layers.push({ y: [-1, 1.6], arm: [-1, 0.9], color: a, matter: 'cuoio', relief: 0 });
    t.wear('corpo-palla', skin, two, edge, { tones: { scuro: two }, size: 1.06 });
    t.wear('veste-calzoni-larghi', skin, two); t.wear('veste-stivali', two, edge); t.wear('veste-guanti-lunghi', two, edge); t.wear('arma-ginocchiere', edge, two, edge);
  },
};

export interface Tailor {
  words: Set<string>;
  eyeRight?: { iris: number; glow: number };
  trim?: number;
  scaly?: boolean;
  streak?: boolean;
  comb(style: string, color: number, second?: number): void;
  stone(name: string, a: Tone, b: Tone, c?: Tone): void;
}
Tailor.prototype.comb = function (style, color, second) {
  this.hair = color;
  const b = second === undefined ? undefined : second;
  this.hairPieces = this.hairPieces.filter((u) => !u.piece.startsWith('capelli'));
  this.hairPieces.push({ piece: `capelli-${style}`, tones: { a: tone(color, 'capelli'), b: b === undefined ? tone(0x2a1d15, 'cuoio') : tone(b, 'capelli') } });
};
Tailor.prototype.stone = function (name, a, b, c) {
  this.bare.add('corpo').add('mani').add('piedi');
  this.legs = true;
  this.wear(`corpo-${name}`, a, b, c, name === 'macchina' ? { tones: { luce: c ?? a, scuro: tone(0x1e2024, 'gomma'), metallo: tone(0x9aa0a8, 'satinato') } } : name === 'palla' ? { tones: { scuro: b } } : {});
};

const PIECE = /^\+([a-z0-9-]+)(?::([^^*]*))?(?:\^(-?[\d.]+))?(?:\*([\d.]+))?$/;
/** Un pezzo scritto per esteso: `+veste-mantello:203040/panno,c9a24a/oro^.015`. */
function explicit(t: Tailor, text: string) {
  const m = PIECE.exec(text);
  if (!m) throw new Error(`Pezzo scritto male: ${text}`);
  const old = t.uses.find((u) => u.piece === m[1]);
  const list: Tone[] = [];
  const named: Partial<Record<Slot, Tone>> = {};
  for (const part of (m[2] ?? '').split(',').filter(Boolean)) {
    const [left, right] = part.includes('=') ? part.split('=') : ['', part];
    const [color, matter = '', glow] = right.split('/');
    if (!isHex(color)) throw new Error(`Colore scritto male in ${text}`);
    const v: Tone = tone(hex(color), (matter || 'tessuto') as MatterName, glow === undefined ? undefined : Number(glow));
    if (left) named[left as Slot] = v; else list.push(v);
  }
  const first = list[0] ?? old?.tones.a ?? tone(0x555555, 'tessuto');
  // Una testa o un corpo intero scritti a mano prendono il posto di quelli di carne.
  if (m[1].startsWith('testa-')) { t.hasHead = true; t.bare.add('testa'); }
  if (/^corpo-(?!palla|braccia|zampe)/.test(m[1])) { t.bare.add('corpo').add('mani').add('piedi'); t.legs = true; }
  t.wear(m[1], first, list[1] ?? (list.length ? undefined : old?.tones.b), list[2] ?? (list.length ? undefined : old?.tones.c), { ...(m[3] ? { push: Number(m[3]) } : {}), ...(m[4] ? { size: Number(m[4]) } : {}), tones: named });
}
/** Divide una riga in parole e colori. */
export const tokens = (line: string): Token[] => line.trim().split(/\s+/).filter(Boolean).map((x) => { const i = x.indexOf(':'); return { word: i < 0 ? x : x.slice(0, i), args: i < 0 ? [] : x.slice(i + 1).split(',') }; });
const pairs = (args: string[]) => Object.fromEntries(args.map((a) => a.split('=')).map(([k, v]) => [k, Number(v)]));
const ORIGINS: Record<string, [number, number, number]> = { africa: [1, 0, 0], asia: [0, 1, 0], europa: [0, 0, 1], medioriente: [0.3, 0.15, 0.55], india: [0.35, 0.3, 0.35], america: [0.1, 0.55, 0.35] };

/** Mette insieme la scheda di un personaggio dalla sua riga di `looks.ts` e da quella di `ritratti.ts`. */
export function sew(id: string, look: string, portrait = '', fixed: { scale?: number; rim?: number; idle?: string; hover?: number; bones?: Record<string, number> } = {}): Spec {
  const t = new Tailor(id);
  const own = portrait.match(/\{\S+\}/g) ?? [], mine = tokens(portrait.replace(/\{\S+\}/g, ' ')), cut = new Set(mine.filter((x) => /^-[a-z0-9]+$/.test(x.word)).map((x) => x.word.slice(1)));
  // `=parola:…` riscrive una parola di `looks.ts`; `scelta:taglio=2` decide ciò che altrimenti esce a sorte.
  const again = mine.filter((x) => x.word.startsWith('=')).map((x) => ({ ...x, word: x.word.slice(1) }));
  const list = [...tokens(look).filter((x) => !cut.has(x.word) && !again.some((y) => y.word === x.word)), ...again];
  Object.assign(t.forced, pairs(mine.find((x) => x.word === 'scelta')?.args ?? []));
  t.words = new Set(list.map((x) => x.word));
  const get = (w: string) => list.find((x) => x.word === w)?.args;
  const [first] = list;
  if (['m', 'f', 'x'].includes(first.word)) { t.sex = first.word as 'm' | 'f' | 'x'; t.size = Number(first.args[0] ?? 1); }
  if (get('fx')) t.rim = hex(get('fx')![0]);
  if (fixed.rim !== undefined) t.rim = fixed.rim;
  t.hardware = (light(t.rim) > 0.5 && hsl(t.rim).h < 0.17) || t.pick(3, 'metallo') === 0 ? tone(0xc9a24a, 'oro') : tone(0xb8bcc2, 'satinato');
  if (get('s')) { const s = humanSkin(hex(get('s')![0])); t.skin = s.color; t.human = s.human; }
  // Prima gli abiti e il corpo, che servono agli altri pezzi.
  const colors = (x: Token) => x.args.filter(isHex).map(hex);
  const run = (w: Word, x: Token) => { const [a = t.rim, b, c] = colors(x); w(t, a, b ?? shade(a, 0.7), c, x.args); };
  const first2 = list.filter((x) => x.word in OUTFITS).sort((x, y) => rank(x.word) - rank(y.word));
  for (const x of first2) { run(OUTFITS[x.word], x); if (x.word !== 'nude') t.dressed = true; }
  for (const x of list) if (x.word in BODIES) run(BODIES[x.word], x);
  for (const { word, args } of list) {
    if (word === 'iris') t.iris = hex(args[0]);
    else if (word === 'eyes') { t.iris = hex(args[0]); t.eyeGlow = 0.55; }
    else if (word === 'glow') t.glow = Number(args[0]);
    else if (word === 'alpha') t.alpha = Number(args[0]);
    else if (word === 'smile') t.mood = { sorriso: 0.55, sorrisoAperto: t.pick(3, 'riso') === 0 ? 0.5 : 0.15 };
    else if (word === 'grim') t.mood = { cigliaGiu: 0.55, stretta: 0.35, occhiStretti: 0.1 };
    else if (word === 'nohead') t.nohead = true;
    else if (word === 'half') t.late.push({ shape: 'meta', s: [0, 1], color: hex(args[0]), matter: t.matter, glow: args[1] ? 0.7 : 0, relief: 0 });
    else if (word === 'head') {
      // Il terzo colore è quello degli occhi, come in `parts.ts`; l'interno di bocca e orecchie viene dai primi due.
      const [name, ...rest] = args, [a = t.skin, b = shade(a, 0.7), d = t.rim, e] = rest.filter(isHex).map(hex), c = e ?? (/pelo|umida|squame/.test(HEADS[name]?.[3] ?? '') ? blend(shade(b, 0.55), 0x7a4038, 0.35) : shade(b, 0.75));
      const whole = HEADS[name];
      if (whole) { t.hasHead = true; t.bare.add('testa'); t.wear(`testa-${whole[0]}`, tone(a, whole[1]), tone(b, whole[2]), tone(c, whole[3]), { tones: { occhi: tone(d, 'occhio', 0.8), luce: tone(d, 'energia') } }); }
      else if (ODD[name]) { const o = ODD[name]; t.skin = a; t.human = false; t.matter = o.matter ?? 'pelle'; t.iris = d; t.eyeGlow = 0.7; o.add(t, a, b, c); }
    }
  }
  for (const x of list) {
    const [a = 0x2a1a14, b] = colors(x);
    if (x.word in HAIR) { const set = HAIR[x.word][t.sex === 'f' ? 1 : 0]; if (x.word === 'long' && t.hairPieces.length) continue; const fringe = x.word === 'bob' && t.words.has('fringe') ? 'caschetto-frangia' : set[t.pick(set.length, 'capelli')]; t.comb(fringe, a, x.word === 'curls2' ? b : undefined); if (b !== undefined) t.hair2 ??= b; }
    else if (x.word === 'buzz') t.hair = a;
    else if (x.word === 'fringe' && !t.words.has('bob') && !t.hairPieces.length) t.comb('frangia', a);
    else if (x.word in BEARD) { if (x.word === 'stache' && (t.words.has('beard') || t.words.has('longbeard') || t.words.has('goat'))) continue; const s = BEARD[x.word]; t.hairPieces.push({ piece: `barba-${s[t.pick(s.length, 'barba')]}`, tones: { a: tone(a, 'capelli'), b: tone(0xc9a24a, 'oro') } }); t.hair ??= a; }
    else if (x.word in PARTS) run(PARTS[x.word], x);
  }
  // Le parole del ritratto hanno l'ultima parola.
  for (const x of mine) {
    const { word, args } = x;
    if (word.startsWith('=') || word === 'scelta') continue;
    if (word.startsWith('+')) explicit(t, args.length ? `${word}:${args.join(',')}` : word);
    else if (word.startsWith('-')) t.drop(word.slice(1));
    else if (word.startsWith('~')) { const d = DISEGNI[word.slice(1)]; if (!d) throw new Error(`Disegno sconosciuto: ${word}`); const [a = t.rim, b = a] = colors(x); t.late.push(...d(t, a, b)); }
    else if (word === 'corpo') t.body = args[0] as BodyName;
    else if (word === 'volto') t.face = args[0] as FaceName;
    else if (word === 'eta') t.age = Number(args[0]);
    else if (word === 'origine') t.origin = ORIGINS[args[0]];
    else if (word === 'pelle') { const c = hex(args[0]), l = light(c); t.skin = l < 0.5 && args[2] !== 'no' ? shade(c, 1 + (0.5 - l) * 1.5) : c; if (args[1]) t.matter = args[1] as MatterName; if (args[2]) t.human = args[2] === 'umana'; }
    else if (word === 'forma') Object.assign(t.shape, pairs(args));
    else if (word === 'umore') t.mood = pairs(args);
    else if (word === 'capelli') { if (args[0] === 'rasati') { t.hairPieces = t.hairPieces.filter((u) => !u.piece.startsWith('capelli')); t.hair = hex(args[1]); } else if (args[0] === 'nessuno') { t.hairPieces = t.hairPieces.filter((u) => !u.piece.startsWith('capelli')); t.hair = undefined; } else { t.comb(args[0], args[1] ? hex(args[1]) : t.hair ?? 0x2a1a14, args[2] ? hex(args[2]) : undefined); if (args[2]) t.hair2 = hex(args[2]); } }
    else if (word === 'barba') { t.hairPieces = t.hairPieces.filter((u) => !u.piece.startsWith('barba')); if (args[0] !== 'nessuna') t.hairPieces.push({ piece: `barba-${args[0]}`, tones: { a: tone(args[1] ? hex(args[1]) : t.hair ?? 0x2a1a14, 'capelli'), b: tone(0xc9a24a, 'oro') } }); }
    else if (word === 'ombra') { t.paintFace.stubble = Number(args[0]); }
    else if (word === 'occhi') { t.iris = hex(args[0]); t.eyeGlow = Number(args[1] ?? 0); t.eyeKind = Number(args[2] ?? t.eyeKind); if (args[3]) t.white = hex(args[3]); }
    else if (word === 'occhio') t.eyeRight = { iris: hex(args[0]), glow: Number(args[1] ?? 1.5) };
    else if (word === 'efelidi') { t.paintFace.freckles = Number(args[0]); if (args[1]) t.paintFace.freckleColor = hex(args[1]); if (args[2]) t.paintFace.freckleGlow = Number(args[2]); }
    else if (word === 'labbra') { t.paintFace.lips = hex(args[0]); t.paintFace.lipstick = Number(args[1] ?? 0.8); }
    else if (word === 'trucco') { t.paintFace.shadow = Number(args[0]); if (args[1]) t.paintFace.shadowColor = hex(args[1]); t.paintFace.liner = 0.9; }
    else if (word === 'ciglia') t.browFix = [Number(args[0]), Number(args[1] ?? 0), Number(args[2] ?? 0)];
    else throw new Error(`Parola sconosciuta in ritratti.ts: ${word} (${id})`);
  }
  for (const text of own) t.late.push(layerOf(text, id));
  return finish(t, fixed);
}
/** Un disegno scritto per intero, `{"y":[1,1.4],"color":"c87a3a",…}`, con i colori in esadecimale. */
function layerOf(text: string, id: string): Layer {
  try {
    const l = JSON.parse(text) as Omit<Layer, 'color' | 'edge'> & { color: string; edge?: [number, string, number?] };
    return { ...l, color: hex(l.color), ...(l.edge ? { edge: [l.edge[0], hex(l.edge[1]), l.edge[2] ?? 0] } : {}) } as Layer;
  } catch { throw new Error(`Disegno scritto male in ritratti.ts (${id}): ${text}`); }
}
const rank = (w: string) => ['nude', 'suit', 'bare', 'overall', 'vest', 'gilet', 'fancy', 'jacket', 'dress', 'robe', 'coat', 'armor'].indexOf(w);

const DEFAULT_BODY = (t: Tailor): BodyName => {
  if (t.has('corpo-palla')) return 'massiccio';
  if (t.bare.has('corpo')) return t.has('corpo-macchina') ? 'corazzato' : t.size > 1.3 ? 'gigante' : 'guerriero';
  const pool: BodyName[] = t.size >= 1.35 ? ['gigante', 'massiccio'] : t.size >= 1.18 ? ['guerriero', 'muscoloso', 'massiccio'] : t.size >= 1.08 ? ['muscoloso', 'corazzato', 'atletico'] : t.size < 0.9 ? ['minuto'] : t.sex === 'f' ? ['snello', 'atletico', 'acrobata', 'marziale'] : ['atletico', 'snello', 'velocista', 'marziale'];
  return pool[t.pick(pool.length, 'corpo')];
};
const MEN: FaceName[] = ['classico', 'eroe', 'duro', 'spigoloso', 'tondo', 'regale', 'aquilino', 'largo', 'malinconico'], WOMEN: FaceName[] = ['classico', 'delicato', 'cuore', 'felino', 'regale', 'atletica', 'spigoloso', 'pieno'];
const IRIDES = [0x5a3a1c, 0x3a2414, 0x4a7a4a, 0x4a78a8, 0x7a6a3a, 0x5c6c74];

/** Quanto un pezzo si allontana dal corpo per stare sopra a quelli che ha sotto. */
function spacing(t: Tailor) {
  const has = (re: RegExp) => t.uses.some((u) => re.test(u.piece));
  const coat = has(/^veste-(cappotto|tunica)/), jacket = has(/^veste-(giacca|felpa|maglione)/), plate = has(/^arma-corazza/), vest = has(/^veste-panciotto/), shirt = has(/^veste-(camicia|abito|maglietta)/);
  const top = coat ? 0.007 : jacket ? 0.006 : shirt ? 0.003 : 0;
  for (const u of t.uses) {
    if (u.push !== undefined) continue;
    const p = u.piece;
    if (/^arma-(corazza|addome|spallacci|bracciali|emblema|propulsori|respingenti)/.test(p)) u.push = top;
    else if (/^veste-(cintura|fascia|grembiule|tracolla|bandoliera|borsa|zaino|catena|perle|collana|cravatta|papillon|chiavi)/.test(p)) u.push = top + (plate && !/cintura|cravatta|papillon|perle|collana/.test(p) ? 0.012 : 0) + (/cintura/.test(p) ? (coat ? 0.006 : vest ? 0.008 : 0) : /fascia/.test(p) ? 0.008 : 0);
    else if (/^veste-(mantello|mantellina|pelliccia)/.test(p)) u.push = plate ? 0.02 : top ? 0.013 : 0;
    else if (/^veste-scialle/.test(p)) u.push = plate || vest ? 0.018 : top ? 0.01 : 0;
    else if (/^veste-(sciarpa|cappuccio)/.test(p)) u.push = plate ? 0.014 : top ? 0.006 : 0;
    else if (/^veste-panciotto/.test(p)) u.push = shirt ? 0.009 : 0;
    else if (/^veste-(giacca|felpa)/.test(p)) u.push = has(/^veste-maglione/) ? 0.009 : 0;
    else if (/^veste-(guanti|stivali|anfibi)/.test(p)) u.push = has(/^veste-calzoni/) && !/guanti/.test(p) ? 0.003 : coat || jacket ? 0.002 : 0;
    else if (/^sparsi-/.test(p)) u.push = /-(pelo|piume|scaglie|placche)/.test(p) ? 0 : top;
    else if (/^arma-(schinieri|ginocchiere|cosciali)/.test(p)) u.push = has(/^veste-calzoni/) ? 0.008 : 0;
    if (!u.push) delete u.push;
  }
}

function finish(t: Tailor, fixed: { scale?: number; idle?: string; hover?: number; bones?: Record<string, number> }): Spec {
  const faceName = t.face ?? (t.sex === 'f' ? WOMEN[t.pick(WOMEN.length, 'volto')] : MEN[t.pick(MEN.length, 'volto')]);
  const face = FACES[faceName];
  const grey = t.hair !== undefined && hsl(t.hair).s < 0.2 && light(t.hair) > 0.42;
  const age = t.age ?? (t.human && grey && t.pick(4, 'eta') ? 0.65 : 0);
  const dark = light(t.skin);
  const origin = t.origin ?? (!t.human || dark > 0.62 ? [0, 0, 1] : dark < 0.36 ? [1, 0, 0] : [0.45, 0.15, 0.4]) as [number, number, number];
  const name = t.body ?? DEFAULT_BODY(t);
  // Il corpo cresce con la statura del personaggio, non due volte.
  const big = t.size >= 1.25 || fixed.scale !== undefined;
  // Senza capelli il cranio vero sembra un uovo: nei ritratti i calvi hanno la testa più bassa e più larga.
  if (t.human && !t.hasHead && !t.hairPieces.some((u) => u.piece.startsWith('capelli'))) { t.shape.testaAlta = (t.shape.testaAlta ?? 0) - 0.35; t.shape.testaLarga = (t.shape.testaLarga ?? 0) + 0.25; }
  const recipe: Recipe = { body: name, face: faceName, sex: t.sex, age, origin, shape: t.shape, ...(big ? { height: t.sex === 'f' ? 1.78 : 1.84 } : {}) };
  const hair = t.hair ?? 0x2a1a14;
  // Un paio di scarpe a chi ha i calzoni, e niente pelle in vista dove c'è una tuta.
  const nudeSkin = !t.dressed && !t.legs && !t.bare.has('corpo');
  if (nudeSkin && (t.scaly || t.matter !== 'pelle' || !t.human)) t.layers.unshift({ shape: 'muscoli', s: [0.026], color: shade(t.skin, 0.82), matter: t.matter === 'pelle' ? 'umida' : t.matter, relief: 0.8 });
  if (nudeSkin && !t.has('veste-') && !t.has('arma-') && t.forced.brache !== 0) {
    t.layers.push({ y: [0.62, 1.05], arm: [-1, 0], color: shade(t.skin, 0.4), matter: 'cuoio', relief: 1.4, edge: [0.006, shade(t.rim, 0.7)] });
    t.wear('veste-cintura', tone(shade(t.skin, 0.35), 'cuoio'));
  }
  spacing(t);
  // Sotto maniche e schiena di una giacca il corpo prende il colore della stoffa: se spunta in una piega non si nota.
  const outer = t.uses.find((u) => /^veste-(cappotto|tunica)/.test(u.piece)) ?? t.uses.find((u) => /^veste-(giacca|felpa|maglione)/.test(u.piece));
  if (outer?.tones.a && !t.bare.has('corpo')) {
    const { color, matter } = outer.tones.a;
    t.late.push({ arm: [0, 0.43], color, matter, relief: 0 }, { y: [1, 1.46], arm: [-1, 0.02], front: -1, color, matter, relief: 0 });
  }
  // Sotto un cappuccio alzato restano solo i capelli lunghi, e il cappuccio si allarga per contenerli.
  const hood = t.uses.find((u) => u.piece === 'veste-cappuccio');
  if (hood) { const kept = t.hairPieces.filter((u) => !u.piece.startsWith('capelli') || /lunghi|medi|trecc|caschetto|ariosi/.test(u.piece)); if (kept.some((u) => u.piece.startsWith('capelli'))) { hood.size ??= 1.07; } t.hairPieces = kept; }
  const scalp = t.hairPieces.some((u) => u.piece.startsWith('capelli')) ? 1.5 : t.hair !== undefined && !t.hasHead ? 0.95 : 0;
  const [thick, lift, tilt] = face.brow;
  const f = t.sex === 'f';
  const paint: FacePaint = {
    skin: t.skin, human: t.human ? 1 : 0.25, blush: 0.55, age: age * 0.9, freckles: 0, brow: blend(hair, 0x1a100c, 0.4), browThick: thick * (f ? 1 : 1.3) * t.browFix[0], browLift: lift + (f ? 0.001 : 0) + t.browFix[1] * 0.004, browTilt: tilt + t.browFix[2],
    stubble: !f && t.human && !t.hairPieces.some((u) => u.piece.startsWith('barba')) && t.pick(3, 'barba') === 0 ? 0.55 : t.hairPieces.some((u) => /^barba-(corta|piena|lunga|vichinga|punta)/.test(u.piece)) ? 1.5 : 0, stubbleColor: t.hairPieces.find((u) => u.piece.startsWith('barba'))?.tones.a?.color ?? hair, scalp, scalpColor: shade(hair, light(hair) > 0.45 ? 0.82 : 0.62),
    shadow: f && t.human ? 0.3 : 0, shadowColor: 0x553322, liner: f ? 0.55 : 0.2, glow: t.glow * 0.8, ...(t.matter === 'pelle' ? {} : { matter: t.matter }), ...t.paintFace,
  };
  const iris = t.iris ?? IRIDES[dark < 0.4 ? t.pick(2, 'iride') : t.pick(IRIDES.length, 'iride')];
  const eye = (i: number, glow: number): EyePaint => ({ iris: i, white: t.human ? t.white : t.white === 0xe9e4de ? blend(t.skin, 0xe9e4de, 0.55) : t.white, pupil: 0x050505, pupilSize: glow > 1 ? 0.28 : 0.38, kind: t.eyeKind, glow, size: t.human ? 0.4 : 0.46 });
  const left = eye(iris, t.eyeGlow);
  const mood: Record<string, number> = { ...face.rest };
  for (const [k, v] of Object.entries(t.mood)) mood[k] = Math.min(1, (mood[k] ?? 0) + v * 1.35);
  const spec: Spec = {
    id: t.id, body: bodyFrom(recipe), recipe, paint: { face: paint, eyes: [left, t.eyeRight ? eye(t.eyeRight.iris, t.eyeRight.glow) : left], layers: [...t.layers, ...t.late], seed: t.pick(97, 'seme') }, uses: [...t.hairPieces, ...t.uses], mood,
    bare: [...t.bare], scale: fixed.scale ?? 1.06 * t.size, rim: t.rim, alpha: t.alpha, idle: fixed.idle ?? (t.blade ? 'Sword_Idle' : 'Idle_Loop'), lashes: t.human ? blend(hair, 0x120c0a, 0.7) : shade(t.skin, 0.3), teeth: 0xe8e0d0,
  };
  if (t.streak && t.hair2 !== undefined) for (const u of spec.uses) if (u.piece.startsWith('capelli')) u.tones.b = tone(t.hair2, 'capelli');
  if (t.echo) spec.echo = t.echo;
  if (fixed.hover) spec.hover = fixed.hover;
  // Una testa appena più grande del vero si legge meglio dall'alto, e nei ritratti è così.
  spec.bones = { Head: big ? 1 : 1.07, ...fixed.bones };
  for (const u of spec.uses) for (const s of SLOTS) if (!u.tones[s]) delete u.tones[s];
  return spec;
}
