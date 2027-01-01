/**
 * Che cosa serve per disegnare con la grafica scelta (D-109): il luogo già scaricato e quanto dettaglio regge il dispositivo.
 * Se qualcosa non si scarica, o il browser non ce la fa, si gioca con la Cinema di prima: la partita non si ferma mai per questo.
 */
import { detailOf, firstStep, isCinema2, LADDER, type Detail, type Graphics, type Options } from '../graphics';
import { MISSIONS, type MissionId } from '../missions';
import type { Kit } from './rig';

export type Gear = { graphics: Graphics; options: Options; detail: Detail; kit: Kit };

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

/** Comincia a scaricare il luogo mentre si sceglie con chi giocare; se non ci riesce ci si riprova all'inizio della partita. */
export async function warm(graphics: Graphics, options: Options, mission: MissionId) {
  if (!isCinema2(graphics)) return;
  try {
    await (await import('./rig')).warmKit(MISSIONS[mission], detailFor(graphics, options).textures);
  } catch {
    /* ci si riprova */
  }
}

/** Scarica ciò che serve, o riusa ciò che c'è in `now`. `null`: si disegna senza Cinema 2.0. */
export async function gearUp(graphics: Graphics, options: Options, mission: MissionId, now?: Gear | null): Promise<Gear | null> {
  if (!isCinema2(graphics)) return null;
  const detail = detailFor(graphics, options);
  if (now && now.detail.textures === detail.textures) return { ...now, graphics, options, detail };
  try {
    const { loadKit } = await import('./rig');
    const kit = await loadKit(MISSIONS[mission], detail.textures);
    return kit && { graphics, options, detail, kit };
  } catch {
    return null;
  }
}
