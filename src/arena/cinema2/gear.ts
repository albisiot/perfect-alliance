/**
 * Che cosa serve per disegnare con la grafica scelta (D-109): il luogo già scaricato e quanto dettaglio regge il dispositivo.
 * Se qualcosa non si scarica, o il browser non ce la fa, si gioca con la Cinema di prima: la partita non si ferma mai per questo.
 */
import { detailOf, firstStep, isCinema2, LADDER, type Detail, type Graphics, type Options } from '../graphics';
import { MISSIONS, type MissionId } from '../missions';
import type { People, Roles } from '../cinema3/cast';
import type { Kit } from './rig';

/** `people`: i personaggi di Cinema 3.0 (D-110); senza, si vedono quelli di prima. */
export type Gear = { graphics: Graphics; options: Options; detail: Detail; kit: Kit; people?: People };

let gpu: string | undefined;
/** Nome della scheda grafica: serve solo a scegliere da dove cominciare. */
export function gpuName(): string {
  if (gpu !== undefined) return gpu;
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    gpu = String((gl && gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) ?? '');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    gpu = '';
  }
  return gpu;
}

/** Gradino dell'Automatica: si tiene fra una partita e l'altra, così non si ricomincia ogni volta da capo. */
export const auto = { step: -1 };
const coarse = () => matchMedia('(pointer: coarse)').matches;

export function detailFor(graphics: Graphics, options: Options): Detail {
  if (graphics === 'classic' || graphics === 'one') return detailOf('low', options);
  if (graphics !== 'auto') return detailOf(graphics, options);
  if (auto.step < 0) auto.step = firstStep(gpuName(), coarse(), navigator.hardwareConcurrency);
  return stepDetail(auto.step, options);
}
export function stepDetail(step: number, options: Options): Detail {
  const { quality, scale } = LADDER[step];
  const detail = detailOf(quality, options);
  return { ...detail, scale: options.scale ? detail.scale : scale };
}

/** Chi si vedrà nella missione con questi eroi. */
export function rolesOf(mission: MissionId, heroes: readonly string[]): Roles {
  const { foe, waves } = MISSIONS[mission];
  return { heroes, few: [foe.chief, ...(waves.some((w) => w.boss) ? [foe.figure] : []), ...(mission === 'protect' ? ['zik'] : [])], many: [foe.minion] };
}
/** Il codice e i modelli dei personaggi nuovi si scaricano solo se servono. */
let cast: Promise<typeof import('../cinema3/cast')> | undefined;
const castOf = () => (cast ??= import('../cinema3/cast').catch((e: unknown) => {
  cast = undefined;
  throw e;
}));
/** Uscendo dall'arena: libera i personaggi montati. */
export const dismissPeople = () => void cast?.then((c) => c.dismiss(), () => undefined);

/** Comincia a scaricare luogo e personaggi mentre si sceglie con chi giocare; se non ci riesce ci si riprova all'inizio della partita. */
export async function warm(graphics: Graphics, options: Options, mission: MissionId, heroes: readonly string[] = []) {
  if (!isCinema2(graphics)) return;
  const detail = detailFor(graphics, options);
  try {
    await (await import('./rig')).warmKit(MISSIONS[mission], detail.textures);
    if (detail.people && heroes.length) await (await castOf()).warmPeople(rolesOf(mission, heroes));
  } catch {
    /* ci si riprova */
  }
}

/** Scarica ciò che serve, o riusa ciò che c'è in `now`. `null`: si disegna senza Cinema 2.0. */
export async function gearUp(graphics: Graphics, options: Options, mission: MissionId, heroes: readonly string[] = [], now?: Gear | null): Promise<Gear | null> {
  if (!isCinema2(graphics)) return null;
  const detail = detailFor(graphics, options);
  const place = async () => (now && now.detail.textures === detail.textures ? now.kit : (await import('./rig')).loadKit(MISSIONS[mission], detail.textures));
  // Se i personaggi nuovi non arrivano si gioca con quelli di prima, nello stesso luogo.
  const people = async () => (detail.people && heroes.length ? (await castOf()).callUp(rolesOf(mission, heroes), detail).catch(() => undefined) : undefined);
  try {
    const [kit, who] = await Promise.all([place(), people().catch(() => undefined)]);
    return kit && { graphics, options, detail, kit, people: who };
  } catch {
    return null;
  }
}
