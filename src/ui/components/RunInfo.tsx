import { Fragment, type ComponentChildren } from 'preact';
import { getMode } from '../../domain/modes';
import { FEATURES } from '../features';

/** Nome della modalità, anche per partite salvate con una modalità che non esiste più. */
export function modeName(id: string): string {
  try {
    return getMode(id).name;
  } catch {
    return id;
  }
}

/**
 * Parti della riga «modalità · seed · …» secondo ciò che i giocatori vedono (vedi `features.ts`):
 * il nome della modalità compare solo se c'è più di una modalità visibile o se la partita è di
 * un'altra modalità; il seed solo se i seed sono visibili. Restituisce un array vuoto se non resta nulla.
 */
export function runInfoParts(modeId: string, seed: string, ...extra: ComponentChildren[]): ComponentChildren[] {
  const parts: ComponentChildren[] = [];
  if (FEATURES.modes.length > 1 || !FEATURES.modes.includes(modeId)) parts.push(modeName(modeId));
  if (FEATURES.seeds)
    parts.push(
      <>
        seed <code>{seed}</code>
      </>,
    );
  parts.push(...extra.filter((x) => x !== null && x !== undefined && x !== false));
  return parts.map((p, i) => (
    <Fragment key={i}>
      {i > 0 && ' · '}
      {p}
    </Fragment>
  ));
}

/** Riga descrittiva sotto i titoli; non viene resa se è vuota. */
export function RunInfo({ modeId, seed, className = 'muted small' }: { modeId: string; seed: string; className?: string }) {
  const parts = runInfoParts(modeId, seed);
  return parts.length > 0 ? <p className={className}>{parts}</p> : null;
}
