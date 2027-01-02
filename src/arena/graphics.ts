/**
 * Grafica dell'arena scelta dal giocatore (D-107, D-109): la Classica, quattro qualità di Cinema 2.0 e l'Automatica, che si
 * adatta al dispositivo; in più ogni voce si può forzare da sola. Sta in un file a parte e senza three.js perché la usano
 * anche le impostazioni della home, che non devono scaricare la grafica 3D.
 */
import type { StorageLike } from '../application/persistence';

export const GRAPHICS = ['auto', 'ultra', 'high', 'medium', 'low', 'classic'] as const;
/** `one` è la Cinema di prima (1.0): si sceglie solo nel Graphics Lab, per il confronto. */
export type Graphics = (typeof GRAPHICS)[number] | 'one';
export const GRAPHICS_NAMES: Record<Graphics, string> = { auto: 'Automatica', ultra: 'Cinema ultra', high: 'Cinema alta', medium: 'Cinema media', low: 'Cinema bassa', classic: 'Classica', one: 'Cinema 1.0' };
export const GRAPHICS_TIPS: Record<Graphics, string> = {
  auto: 'Sceglie la qualità e la cambia da sola secondo quanto regge il dispositivo.',
  ultra: 'Tutto al massimo: per computer con una scheda grafica potente.',
  high: 'Materiali dettagliati, ombre ed effetti avanzati.',
  medium: 'Un buon compromesso fra qualità e fluidità.',
  low: 'Per dispositivi meno potenti.',
  classic: 'La grafica originale, a campiture, vista dall’alto.',
  one: 'La prima versione della grafica Cinema.',
};
export const isCinema2 = (g: Graphics) => g !== 'classic' && g !== 'one';

/** Ciò che si disegna davvero. Lo decidono la qualità scelta e le voci forzate. */
export type Detail = {
  /** Pixel disegnati per pixel dello schermo, per lato. */
  scale: number;
  textures: 512 | 1024;
  /** Campioni per pixel sui bordi. */
  samples: 0 | 2 | 4;
  /** Lato dell'immagine delle ombre (0: niente ombre) e ogni quanti fotogrammi si rifà. */
  shadow: 0 | 512 | 1024 | 2048;
  beat: 1 | 2;
  /** Metri a cui spariscono i dettagli minuti. */
  far: number;
  /** Erba e fiori, granelli nell'aria: da 0 a 1. */
  green: number;
  dust: number;
  bloom: boolean;
  ao: boolean;
  /** Riflessi: niente, il luogo ripreso una volta, ciò che si vede davvero. */
  mirror: 0 | 1 | 2;
  /** Raggi di sole, fumo, foschia bassa, aria calda. */
  air: boolean;
  blur: boolean;
  shake: boolean;
  /** Fotogrammi al secondo al massimo; 0: quanti ne regge lo schermo. */
  fps: 0 | 30 | 60;
  /** Mostra i fotogrammi al secondo. */
  meter: boolean;
  /** Milioni di pixel al massimo, per gli schermi molto fitti. */
  most: number;
  /** Personaggi di Cinema 3.0 (D-110), o quelli di prima. */
  people: boolean;
  /** Quanto si muovono mantelli, capelli e code: niente, da soli, senza attraversare il corpo. */
  cloth: 0 | 1 | 2;
  /** Quanto dettaglio hanno i personaggi, a parità di grandezza sullo schermo. */
  lod: number;
};
export type Quality = 'ultra' | 'high' | 'medium' | 'low';
export const QUALITY: Record<Quality, Detail> = {
  ultra: { scale: 1, textures: 1024, samples: 4, shadow: 2048, beat: 1, far: 70, green: 1, dust: 1, bloom: true, ao: true, mirror: 2, air: true, blur: false, shake: true, fps: 0, meter: false, most: 8.5, people: true, cloth: 2, lod: 1.3 },
  high: { scale: 1, textures: 1024, samples: 4, shadow: 1024, beat: 1, far: 44, green: 0.75, dust: 0.8, bloom: true, ao: true, mirror: 2, air: true, blur: false, shake: true, fps: 0, meter: false, most: 3.7, people: true, cloth: 2, lod: 0.9 },
  medium: { scale: 0.85, textures: 512, samples: 2, shadow: 1024, beat: 2, far: 30, green: 0.45, dust: 0.55, bloom: true, ao: false, mirror: 1, air: true, blur: false, shake: true, fps: 0, meter: false, most: 2.1, people: true, cloth: 1, lod: 0.7 },
  low: { scale: 0.7, textures: 512, samples: 0, shadow: 512, beat: 2, far: 20, green: 0.18, dust: 0.25, bloom: true, ao: false, mirror: 1, air: false, blur: false, shake: true, fps: 0, meter: false, most: 1.2, people: true, cloth: 0, lod: 0.5 },
};

/** Le voci che si possono forzare una per una: senza, vale ciò che dice la qualità scelta. */
type Choice<T> = { name: string; choices: readonly (readonly [key: string, name: string, value: T])[] };
const onOff = [['on', 'Sì', true], ['off', 'No', false]] as const;
export const OPTIONS = {
  scale: { name: 'Risoluzione', choices: [['100', '100%', 1], ['85', '85%', 0.85], ['70', '70%', 0.7], ['50', '50%', 0.5]] },
  textures: { name: 'Texture', choices: [['high', 'Alte', 1024], ['low', 'Basse', 512]] },
  shadow: { name: 'Ombre', choices: [['ultra', 'Ultra', 2048], ['high', 'Alte', 1024], ['low', 'Basse', 512], ['off', 'No', 0]] },
  far: { name: 'Distanza dei dettagli', choices: [['far', 'Lontana', 70], ['mid', 'Media', 38], ['near', 'Vicina', 18]] },
  green: { name: 'Vegetazione', choices: [['full', 'Fitta', 1], ['half', 'Media', 0.5], ['few', 'Rada', 0.18], ['off', 'No', 0]] },
  dust: { name: 'Particelle', choices: [['full', 'Molte', 1], ['half', 'Medie', 0.5], ['few', 'Poche', 0.2], ['off', 'No', 0]] },
  bloom: { name: 'Bagliore (bloom)', choices: onOff },
  ao: { name: 'Ombre negli angoli (AO)', choices: onOff },
  mirror: { name: 'Riflessi', choices: [['screen', 'Completi', 2], ['place', 'Semplici', 1], ['off', 'No', 0]] },
  air: { name: 'Effetti atmosferici', choices: onOff },
  blur: { name: 'Sfocatura di movimento', choices: onOff },
  shake: { name: 'Vibrazione della telecamera', choices: onOff },
  fps: { name: 'Limite di fotogrammi', choices: [['30', '30 al secondo', 30], ['60', '60 al secondo', 60]] },
  meter: { name: 'Mostra i fotogrammi', choices: [['on', 'Sì', true]] },
  people: { name: 'Personaggi', choices: [['new', 'Cinema 3.0', true], ['old', 'Di prima', false]] },
  cloth: { name: 'Mantelli e capelli', choices: [['full', 'Completi', 2], ['plain', 'Semplici', 1], ['off', 'Fermi', 0]] },
} satisfies { [K in keyof Detail]?: Choice<Detail[K]> };
export type OptionId = keyof typeof OPTIONS;
export const OPTION_IDS = Object.keys(OPTIONS) as OptionId[];
/** Chiavi delle voci forzate; le altre seguono la qualità. */
export type Options = Partial<Record<OptionId, string>>;

export function detailOf(quality: Quality, options: Options = {}): Detail {
  const detail: Record<string, unknown> = { ...QUALITY[quality] };
  for (const id of OPTION_IDS) {
    const choice = (OPTIONS[id].choices as readonly (readonly [string, string, unknown])[]).find(([key]) => key === options[id]);
    if (choice) detail[id] = choice[2];
  }
  // Chi chiede una risoluzione l'avrà, anche se lo schermo è enorme.
  if (options.scale) detail.most = Infinity;
  return detail as Detail;
}

/** A parte dal salvataggio della partita, come i tasti: è del dispositivo, e «Cancella dati salvati» non la tocca. */
export const GRAPHICS_STORAGE = 'perfect-alliance/graphics';
export const OPTIONS_STORAGE = 'perfect-alliance/graphics-options';

/** Chi aveva scelto la prima Cinema (`cinema`) passa all'Automatica; la Classica resta Classica. */
export function loadGraphics(storage: StorageLike | null): Graphics {
  try {
    const saved = storage?.getItem(GRAPHICS_STORAGE);
    return GRAPHICS.find((g) => g === saved) ?? 'auto';
  } catch {
    return 'auto'; // memoria vietata alla pagina: vale quella di serie
  }
}

/** Le voci forzate; ciò che non si riconosce, per esempio di un'altra versione, si ignora. */
export function loadOptions(storage: StorageLike | null): Options {
  try {
    const saved: unknown = JSON.parse(storage?.getItem(OPTIONS_STORAGE) ?? '{}');
    if (!saved || typeof saved !== 'object') return {};
    return Object.fromEntries(OPTION_IDS.flatMap((id) => {
      const value = (saved as Record<string, unknown>)[id];
      return OPTIONS[id].choices.some(([key]) => key === value) ? [[id, value as string]] : [];
    }));
  } catch {
    return {};
  }
}

function save(storage: StorageLike | null, key: string, value: string) {
  try {
    storage?.setItem(key, value);
  } catch {
    /* resta valida finché l'arena è aperta */
  }
}
export const saveGraphics = (storage: StorageLike | null, graphics: Graphics) => save(storage, GRAPHICS_STORAGE, graphics);
export const saveOptions = (storage: StorageLike | null, options: Options) => save(storage, OPTIONS_STORAGE, JSON.stringify(options));

/**
 * Gradini dell'Automatica, dal più bello al più leggero: qualità e risoluzione. Fra uno e l'altro cambia solo ciò che non
 * costringe a ripreparare i materiali, così non si vede uno scatto.
 */
export const LADDER: readonly { quality: Quality; scale: number }[] = [
  { quality: 'high', scale: 1 }, { quality: 'high', scale: 0.85 }, { quality: 'medium', scale: 0.85 }, { quality: 'medium', scale: 0.72 }, { quality: 'low', scale: 0.72 }, { quality: 'low', scale: 0.58 }, { quality: 'low', scale: 0.48 },
];
/** Da questo gradino in poi si scende solo per restare sopra i 30 fotogrammi. */
export const URGENT = 4;

/** Da dove parte l'Automatica: telefoni e computer con la grafica integrata cominciano da metà scala, poi si vede. */
export function firstStep(gpu: string, coarse: boolean, cores = 8): number {
  if (/swiftshader|llvmpipe|basic render/i.test(gpu)) return LADDER.length - 1;
  if (/apple gpu|apple m\d/i.test(gpu)) return coarse ? 2 : 1;
  if (coarse) return /adreno.*\b[78]\d\d\b|mali-g7[1-9]\d|immortalis|xclipse/i.test(gpu) ? 2 : 3;
  if (/intel.*\bu?hd\b/i.test(gpu)) return 4;
  if (/intel.*iris|radeon\(tm\) graphics|vega \d\b/i.test(gpu)) return cores >= 8 ? 2 : 3;
  return cores >= 6 ? 0 : 1;
}
