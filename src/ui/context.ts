import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Action, AppState } from '../application/gameReducer';
import type { SaveData } from '../application/persistence';
import type { GameData } from '../domain/catalog';

export type GameContextValue = {
  data: GameData;
  state: AppState;
  dispatch: (a: Action) => void;
  save: SaveData;
  storageAvailable: boolean;
  reducedMotion: boolean;
  startRun: (modeId: string, seed?: string) => void;
  replaySeed: () => void;
  resetAll: () => void;
  setReducedMotion: (v: 'system' | 'on' | 'off') => void;
  /** Superboss di questa partita battuto di persona nell'arena (D-101). */
  winDuel: (missionId: string, seconds: number) => void;
  /** Missione sul campo di questa partita finita, vinta o persa (D-104). */
  endField: (missionId: string, won: boolean, seconds: number) => void;
};

export const GameContext = createContext<GameContextValue | null>(null);

export function useGame(): GameContextValue {
  const v = useContext(GameContext);
  if (!v) throw new Error('GameContext mancante');
  return v;
}
