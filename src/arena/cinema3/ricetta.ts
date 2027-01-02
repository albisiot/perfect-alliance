/** Corpo e volto di partenza di un personaggio, con le sue correzioni: da qui nasce la forma completa (D-110). */
import type { BodyParams } from './body';
import { bodyOf, type BodyName } from './corpi';
import { FACES, type FaceName } from './volti';

export type Recipe = {
  body: BodyName;
  face: FaceName;
  sex: 'm' | 'f' | 'x';
  age: number;
  origin: [africa: number, asia: number, europa: number];
  /** Statura in metri, se non è quella della corporatura. */
  height?: number;
  /** Correzioni dei parametri di forma, sommate a corpo e volto. */
  shape: Record<string, number>;
};

export function bodyFrom({ body, face, sex, age, origin, height, shape }: Recipe): BodyParams {
  const all: Record<string, number> = {};
  for (const [k, v] of Object.entries(FACES[face].shape)) all[k] = v * 1.15;
  // Occhi appena più grandi del vero: a distanza di gioco lo sguardo si perde.
  all.occhiGrandi = (all.occhiGrandi ?? 0) + (sex === 'f' ? 0.3 : 0.12);
  for (const [k, v] of Object.entries(shape)) all[k] = (all[k] ?? 0) + v;
  return bodyOf(body, sex, { age, origin, shape: all, ...(height ? { height } : {}) });
}
