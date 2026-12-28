import type { ComponentChildren } from 'preact';
import { MISSION_TYPE_ICONS } from '../strings';

/** Emblemi dei superboss (D-100), per id della missione: tratti nel colore del testo su una griglia di 64. */
const SIGILS: Record<string, ComponentChildren> = {
  // Il Tiranno di Ferro: elmo chiuso con le punte.
  'superboss-01': (
    <>
      <path className="fill" d="M14 28C14 15 22 10 32 10s18 5 18 18v16L41 57H23L14 44z" />
      <path d="M14 26 5 9l16 7M50 26 59 9l-16 7M32 10V3" />
      <path className="solid" d="M19 29h26l-4 7H23z" />
      <path d="M32 36v21M25 43v8M39 43v8" />
    </>
  ),
  // La Regina degli Incubi: corona sopra un occhio aperto.
  'superboss-02': (
    <>
      <path className="fill" d="m11 26 3-18 11 11 7-15 7 15 11-11 3 18z" />
      <path className="fill" d="M8 43q24-24 48 0-24 24-48 0z" />
      <circle className="solid" cx="32" cy="43" r="6" />
      <path d="M20 57v4M32 59v4M44 57v4" />
    </>
  ),
  // Il Sovrano dell'Abisso: teschio con le corna.
  'superboss-03': (
    <>
      <path d="M21 26C8 24 3 13 9 3c2 9 9 11 18 14M43 26c13-2 18-13 12-23-2 9-9 11-18 14" />
      <path className="fill" d="M18 24q14-12 28 0l-4 21-10 15-10-15z" />
      <path className="solid" d="m22 31 8 5-7 4zM42 31l-8 5 7 4z" />
      <path d="M28 49h8" />
    </>
  ),
  // L'Idra primordiale: tre teste, un corpo.
  'superboss-04': (
    <>
      <path d="M32 61V27M27 61c0-17-15-11-15-27M37 61c0-17 15-11 15-27" />
      <path className="fill" d="m23 13 9-9 9 9-4 14H27zM3 25l9-7 8 7-4 11H9zM61 25l-9-7-8 7 4 11h7z" />
      <path className="solid" d="m28 14 3 3-4 1zM36 14l-3 3 4 1zM8 26l3 2-3 1zM56 26l-3 2 3 1z" />
    </>
  ),
  // L'ultima eclissi: disco nero e corona di luce.
  'superboss-05': (
    <>
      <path d="M32 3v7M32 54v7M3 32h7M54 32h7M11 11l5 5M48 48l5 5M53 11l-5 5M16 48l-5 5" />
      <circle className="fill" cx="32" cy="32" r="17" />
      <path className="solid" d="M32 15a17 17 0 0 1 0 34 21 21 0 0 0 0-34z" />
    </>
  ),
  // La Matrona dello Sciame: insetto regina.
  'superboss-06': (
    <>
      <path className="fill" d="M29 24C14 8 4 14 6 26c2 10 13 11 23 6zM35 24c15-16 25-10 23 2-2 10-13 11-23 6z" />
      <path className="fill" d="M32 28c8 0 11 9 9 18-1 7-5 14-9 16-4-2-8-9-9-16-2-9 1-18 9-18z" />
      <circle className="solid" cx="32" cy="19" r="6" />
      <path d="M28 14 22 3M36 14l6-11M24 41h16M25 49h14" />
    </>
  ),
  // Il Re Spettrale: spettro incoronato.
  'superboss-07': (
    <>
      <path className="fill" d="M15 60V34c0-12 7-17 17-17s17 5 17 17v26l-6-6-5 6-6-6-6 6-5-6z" />
      <path d="m20 17-1-12 7 6 6-9 6 9 7-6-1 12" />
      <ellipse className="solid" cx="25" cy="34" rx="3.5" ry="5" />
      <ellipse className="solid" cx="39" cy="34" rx="3.5" ry="5" />
    </>
  ),
  // Il Colosso Senza Volto: spalle immense, testa liscia.
  'superboss-08': (
    <>
      <path className="fill" d="M23 7h18l3 20H20z" />
      <path className="fill" d="M3 61V41l13-13h32l13 13v20z" />
      <path d="M18 61V46M46 61V46M32 28l-4 9 7 6-4 9 3 9" />
    </>
  ),
  // La Mente Prima: due emisferi e un occhio al centro.
  'superboss-09': (
    <>
      <path className="fill" d="M32 10C23 2 9 9 11 22 2 29 5 44 16 46c2 10 12 11 16 5 4 6 14 5 16-5 11-2 14-17 5-24C55 9 41 2 32 10z" />
      <path d="M32 10v11M32 43v8M18 20c5 0 8 3 8 7M46 20c-5 0-8 3-8 7M15 37c5 1 9-1 11-4M49 37c-5 1-9-1-11-4M27 55v6M37 55v6" />
      <circle className="solid" cx="32" cy="32" r="6" />
    </>
  ),
  // Il Tessitore del Tempo: clessidra presa in una ragnatela.
  'superboss-10': (
    <>
      <path d="M4 14q10 18 0 36M60 14q-10 18 0 36M4 14l16 10M60 14 44 24M4 50l16-10M60 50 44 40" />
      <path className="fill" d="M18 6h28c0 15-10 20-12 26 2 6 12 11 12 26H18c0-15 10-20 12-26C28 26 18 21 18 6z" />
      <path className="solid" d="M24 14h16c-2 6-6 9-8 13-2-4-6-7-8-13zM23 55c2-6 6-8 9-10 3 2 7 4 9 10z" />
    </>
  ),
};

/** Id dei superboss con un emblema (per i controlli sui dati). */
export const SIGIL_IDS: readonly string[] = Object.keys(SIGILS);

export function BossSigil({ missionId }: { missionId: string }) {
  const sigil = SIGILS[missionId];
  if (!sigil) return <span className="boss-sigil" aria-hidden="true">{MISSION_TYPE_ICONS.superboss}</span>;
  return (
    <svg className="boss-sigil" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {sigil}
    </svg>
  );
}
