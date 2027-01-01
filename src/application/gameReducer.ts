/**
 * Macchina a stati dell'applicazione (sezione 14.3):
 *   home -> draft -> confirmation (-> arena, la missione sul campo) -> simulating -> results
 * Le guardie di stato impediscono doppie conferme e doppie simulazioni indipendentemente dalla UI.
 */
import { simulateRun, type RunResult } from '../domain/analytics';
import { DomainError, type GameData } from '../domain/catalog';
import { canReroll, commitPick, createRun, getValidRoles, markSimulated, rerollOffer, setCaptain, setSpecial, specialsReady, type RunState } from '../domain/draft';
import type { MissionType, Role } from '../domain/types';
import { fieldMissionIds, type FieldPlan } from './field';

export type Screen = 'home' | 'draft' | 'confirmation' | 'simulating' | 'results' | 'catalog' | 'rules' | 'progress' | 'arena' | 'lab';

export type AppState = {
  screen: Screen;
  run: RunState | null;
  selectedHeroId: string | null;
  selectedRole: Role | null;
  result: RunResult | null;
  /** Superboss di questa partita da affrontare di persona nell'arena (D-101); null se ci si va per giocare le altre missioni. */
  duel: string | null;
  /** Missione sul campo della partita (D-104), mentre la si gioca nell'arena. */
  field: FieldPlan | null;
  error: string | null;
};

export type Action =
  | { type: 'NEW_RUN'; runId: string; seed: string; modeId: string }
  | { type: 'SELECT_CANDIDATE'; heroId: string | null }
  | { type: 'SELECT_ROLE'; role: Role | null }
  | { type: 'CONFIRM_PICK' }
  /** Sceglie il ruolo dell'eroe selezionato e conferma subito (tocco su un ruolo illuminato). */
  | { type: 'PICK_ROLE'; role: Role }
  | { type: 'REROLL' }
  | { type: 'SET_CAPTAIN'; heroId: string }
  | { type: 'SET_SPECIAL'; heroId: string; missionType: MissionType }
  | { type: 'START_SIMULATION' }
  | { type: 'SHOW_RESULTS' }
  | { type: 'RESUME_RUN'; run: RunState }
  | { type: 'ABANDON_RUN' }
  | { type: 'REPLAY_SEED'; runId: string }
  | { type: 'NAVIGATE'; screen: 'home' | 'catalog' | 'rules' | 'progress' | 'arena' | 'lab' }
  /** Va nell'arena contro un superboss della partita appena finita. */
  | { type: 'START_DUEL'; missionId: string }
  /** Va nell'arena a giocare la missione della partita: a squadra pronta, prima delle 100 missioni, o più tardi dai risultati. */
  | ({ type: 'START_FIELD' } & FieldPlan)
  | { type: 'DISMISS_ERROR' };

export const initialAppState: AppState = { screen: 'home', run: null, selectedHeroId: null, selectedRole: null, result: null, duel: null, field: null, error: null };

function runResultFor(run: RunState, data: GameData): RunResult {
  return simulateRun({ runId: run.runId, seed: run.seed, modeId: run.modeId, roster: run.picks, captainId: run.captainId! }, data);
}

export function createGameReducer(data: GameData) {
  function reduce(state: AppState, action: Action): AppState {
    switch (action.type) {
      case 'NEW_RUN': {
        const run = createRun({ runId: action.runId, seed: action.seed, modeId: action.modeId }, data);
        return { ...initialAppState, screen: 'draft', run };
      }
      case 'REPLAY_SEED': {
        if (!state.run) return state;
        const run = createRun({ runId: action.runId, seed: state.run.seed, modeId: state.run.modeId }, data);
        return { ...initialAppState, screen: 'draft', run };
      }
      case 'SELECT_CANDIDATE': {
        if (!state.run || state.run.phase !== 'draft' || state.screen !== 'draft') return state;
        if (action.heroId === null) return { ...state, selectedHeroId: null, selectedRole: null };
        if (!state.run.currentOffer?.candidates.includes(action.heroId)) return state;
        const roles = getValidRoles(state.run, action.heroId, data);
        return { ...state, selectedHeroId: action.heroId, selectedRole: roles.length === 1 ? roles[0] : null };
      }
      case 'SELECT_ROLE': {
        if (!state.run || state.run.phase !== 'draft' || !state.selectedHeroId) return state;
        if (action.role !== null && !getValidRoles(state.run, state.selectedHeroId, data).includes(action.role)) return state;
        return { ...state, selectedRole: action.role };
      }
      case 'CONFIRM_PICK': {
        const { run, selectedHeroId, selectedRole } = state;
        if (!run || run.phase !== 'draft' || !selectedHeroId || !selectedRole) return state;
        const next = commitPick(run, selectedHeroId, selectedRole, data);
        return { ...state, run: next, selectedHeroId: null, selectedRole: null, screen: next.phase === 'confirmation' ? 'confirmation' : 'draft' };
      }
      case 'PICK_ROLE': {
        const selected = reduce(state, { type: 'SELECT_ROLE', role: action.role });
        return selected.selectedRole === action.role ? reduce(selected, { type: 'CONFIRM_PICK' }) : state;
      }
      case 'REROLL': {
        if (!state.run || !canReroll(state.run, data)) return state;
        return { ...state, run: rerollOffer(state.run, data), selectedHeroId: null, selectedRole: null };
      }
      case 'SET_CAPTAIN': {
        if (!state.run || state.run.phase !== 'confirmation') return state;
        return { ...state, run: setCaptain(state.run, action.heroId) };
      }
      case 'SET_SPECIAL': {
        if (!state.run || state.run.phase !== 'confirmation') return state;
        return { ...state, run: setSpecial(state.run, action.heroId, action.missionType) };
      }
      case 'START_SIMULATION': {
        // Guardia: una sola simulazione per partita, calcolata prima dell'animazione.
        if (!state.run || state.run.phase !== 'confirmation') return state;
        const run = markSimulated(state.run);
        return { ...state, run, result: runResultFor(run, data), screen: 'simulating', field: null };
      }
      case 'SHOW_RESULTS': {
        if (!state.result) return state;
        return { ...state, screen: 'results', field: null };
      }
      case 'RESUME_RUN': {
        const run = action.run;
        if (run.phase === 'simulated') return { ...initialAppState, run, result: runResultFor(run, data), screen: 'results' };
        return { ...initialAppState, run, screen: run.phase === 'confirmation' ? 'confirmation' : 'draft' };
      }
      case 'ABANDON_RUN':
        return { ...initialAppState };
      case 'NAVIGATE':
        return { ...state, screen: action.screen, duel: null, field: null, error: null };
      case 'START_DUEL': {
        // Solo i superboss di quella partita: il risultato resta com'è, si va soltanto a combattere.
        if (!state.result?.missions.some((m) => m.missionId === action.missionId && m.type === 'superboss')) return state;
        return { ...state, screen: 'arena', duel: action.missionId, field: null, error: null };
      }
      case 'START_FIELD': {
        const { run } = state;
        const ready = run?.phase === 'simulated' ? !!state.result : run?.phase === 'confirmation' && !!run.captainId && specialsReady(run);
        if (!ready || !fieldMissionIds(data).includes(action.missionId)) return state;
        return { ...state, screen: 'arena', field: { missionId: action.missionId, twist: action.twist }, duel: null, error: null };
      }
      case 'DISMISS_ERROR':
        return { ...state, error: null };
    }
  }
  return function gameReducer(state: AppState, action: Action): AppState {
    try {
      return reduce(state, action);
    } catch (e) {
      if (e instanceof DomainError) return { ...state, error: e.message };
      return { ...state, error: e instanceof Error ? e.message : String(e) };
    }
  };
}

/** Schermata in cui riprendere una partita salvata. */
export function screenForRun(run: RunState | null): Screen {
  if (!run) return 'home';
  return run.phase === 'draft' ? 'draft' : run.phase === 'confirmation' ? 'confirmation' : 'results';
}
