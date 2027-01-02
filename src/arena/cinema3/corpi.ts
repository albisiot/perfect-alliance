/**
 * Corporature di Cinema 3.0 (D-110): quattordici tipi di partenza, ognuno con le sue proporzioni. Un personaggio ne
 * sceglie uno e ne corregge i particolari; i nomi dei parametri sono quelli di `scripts/personaggi/corpo.py`.
 */
import type { BodyParams } from './body';

type Kind = { name: string; muscle: number; weight: number; tall: number; ideal: number; height: number; shape: Record<string, number>; f?: Partial<Omit<Kind, 'f' | 'name'>> };
const kinds = <T extends Record<string, Kind>>(x: T): Record<keyof T, Kind> => x;
export const BODIES = kinds({
  atletico: { name: 'Atletico equilibrato', muscle: 0.72, weight: 0.5, tall: 0.35, ideal: 0.7, height: 1.83, shape: { spalle: 0.3, v: 0.3 } },
  velocista: { name: 'Velocista', muscle: 0.68, weight: 0.3, tall: 0.5, ideal: 0.5, height: 1.8, shape: { cosce: 0.35, polpacci: 0.5, lungoCoscia: 0.25, lungoPolpaccio: 0.3, braccia: -0.3, vita: -0.3, glutei: 0.25 } },
  muscoloso: { name: 'Muscoloso', muscle: 0.95, weight: 0.6, tall: 0.35, ideal: 0.6, height: 1.88, shape: { spalle: 0.6, v: 0.6, pettorali: 0.5, deltoidi: 0.5, braccia: 0.5, dorsali: 0.5, collo: 0.4, avambracci: 0.3 }, f: { muscle: 0.9, shape: { spalle: 0.45, deltoidi: 0.35, braccia: 0.3, dorsali: 0.3, cosce: 0.3 } } },
  massiccio: { name: 'Massiccio', muscle: 0.9, weight: 0.88, tall: 0.2, ideal: 0.1, height: 1.9, shape: { spalle: 0.7, torace: 0.6, vita: 0.5, collo: 0.8, braccia: 0.5, avambracciGrosse: 0.5, cosce: 0.4, mani: 0.4, nuca: 0.5 } },
  gigante: { name: 'Gigante', muscle: 1, weight: 0.8, tall: 0.6, ideal: 0.3, height: 1.96, shape: { spalle: 1, torace: 0.9, v: 0.5, collo: 1, deltoidi: 0.9, braccia: 0.9, avambracci: 0.7, avambracciGrosse: 0.6, mani: 0.9, piedi: 0.5, cosce: 0.5, testaLarga: -0.3, testaAlta: -0.3, dorsali: 0.8, pettorali: 0.7 } },
  snello: { name: 'Snello e agile', muscle: 0.55, weight: 0.3, tall: 0.45, ideal: 0.55, height: 1.8, shape: { vita: -0.2, spalle: -0.1 } },
  marziale: { name: 'Artista marziale', muscle: 0.8, weight: 0.42, tall: 0.25, ideal: 0.6, height: 1.79, shape: { spalle: 0.3, v: 0.4, avambracci: 0.5, addome: 0.6, polpacci: 0.4, dorsali: 0.4 } },
  corazzato: { name: 'Corazzato', muscle: 0.82, weight: 0.62, tall: 0.35, ideal: 0.5, height: 1.9, shape: { spalle: 0.6, torace: 0.4, collo: 0.3, mani: 0.25, piedi: 0.3 } },
  acrobata: { name: 'Acrobata', muscle: 0.66, weight: 0.34, tall: 0.1, ideal: 0.65, height: 1.74, shape: { vita: -0.35, cosce: 0.25, glutei: 0.3, deltoidi: 0.2 } },
  guerriero: { name: 'Guerriero pesante', muscle: 0.92, weight: 0.7, tall: 0.3, ideal: 0.4, height: 1.9, shape: { spalle: 0.8, torace: 0.5, collo: 0.6, deltoidi: 0.6, braccia: 0.5, avambracci: 0.5, cosce: 0.5, mani: 0.4 } },
  androide: { name: 'Androide', muscle: 0.6, weight: 0.42, tall: 0.4, ideal: 1, height: 1.84, shape: { v: 0.35, vita: -0.4, spalle: 0.3, testaAlta: 0.2, mascella: -0.2 } },
  creatura: { name: 'Creatura sovrumana', muscle: 0.88, weight: 0.45, tall: 0.55, ideal: 0.1, height: 1.9, shape: { spalle: 0.5, lungoBraccio: 0.8, lungoAvambraccio: 0.8, mani: 1, dita: 1, vita: -0.5, torace: 0.4, collo: 0.3, piedi: 0.6, dorsali: 0.6 } },
  robusto: { name: 'Robusto e rotondo', muscle: 0.5, weight: 0.95, tall: 0.05, ideal: 0, height: 1.77, shape: { pancia: 0.5, vita: 0.5, collo: 0.3, doppioMento: 0.3, guance: 0.4 } },
  minuto: { name: 'Minuto', muscle: 0.45, weight: 0.38, tall: 0, ideal: 0.4, height: 1.66, shape: { spalle: -0.3, mani: -0.2 } },
});
export type BodyName = keyof typeof BODIES;

/** Corporatura di un tipo; `more` corregge, sommando i parametri di forma. */
export function bodyOf(name: BodyName, sex: 'm' | 'f' | 'x', more: Partial<BodyParams> = {}): BodyParams {
  const k = BODIES[name];
  const f = sex === 'f' ? k.f ?? {} : {};
  const shape: Record<string, number> = { ...k.shape, ...f.shape };
  // La stessa corporatura su una donna ha spalle e collo più sottili.
  if (sex === 'f' && !f.shape) for (const s of ['spalle', 'collo', 'nuca', 'v', 'pettorali']) if (shape[s] > 0) shape[s] *= s === 'pettorali' ? 0 : 0.55;
  for (const [s, v] of Object.entries(more.shape ?? {})) shape[s] = Math.max(-1, Math.min(1, (shape[s] ?? 0) + v));
  return {
    sex: sex === 'f' ? 0 : sex === 'x' ? 0.55 : 1, muscle: f.muscle ?? k.muscle * (sex === 'f' ? 0.9 : 1), weight: f.weight ?? k.weight, age: 0, origin: [0, 0, 1], tall: f.tall ?? k.tall, ideal: f.ideal ?? k.ideal,
    bust: sex === 'f' ? -0.25 : 0, height: (f.height ?? k.height) - (sex === 'f' ? 0.07 : 0), ...more, shape,
  };
}
