/**
 * Selettori per la UI: aggregazioni e anteprime calcolate con le stesse funzioni del motore
 * (nessuna formula duplicata nella UI).
 */
import { duoPartner, getDerived, getHero, type GameData } from '../domain/catalog';
import type { RunResult } from '../domain/analytics';
import { baseScore, buildTeam, calculateMissionScore, chanceFor, coverageScore, resolveOutcome, roleFit, slotContribution, specialDelta, specialMissions, successProbability } from '../domain/simulation';
import { duoDelta, evaluateTeamSynergies, presentDuos, type TeamMember } from '../domain/synergies';
import { MISSION_TYPES, STAT_KEYS, type HeroVariant, type Mission, type MissionType, type Modifier, type Role, type RosterSlot, type StatKey } from '../domain/types';
import { dailyDayOfSeed, dailyMode } from '../domain/modes';
import type { SaveData } from './persistence';

export type CategoryPreview = {
  type: MissionType;
  /** Miglior contributo individuale medio nella categoria (0–100). */
  bestContribution: number;
  /** Missioni della categoria che richiedono poteri specifici. */
  missionsWithRequirements: number;
  /** Di queste, quante sono coperte da almeno un potere pertinente della squadra. */
  coveredMissions: number;
};

/**
 * Anteprima per categoria della squadra (anche incompleta) sulle missioni della partita (D-077):
 * non garantisce risultati.
 */
export function categoryPreview(roster: RosterSlot[], data: GameData, runMissions: readonly Mission[]): CategoryPreview[] {
  const team = buildTeam(roster, data);
  const members = team.map((t) => t.member!).filter(Boolean);
  return MISSION_TYPES.map((type) => {
    const missions = runMissions.filter((m) => m.type === type);
    let best = 0;
    for (const m of missions) {
      let top = 0;
      for (const s of team) {
        const h = s.member!.hero;
        top = Math.max(top, baseScore(h, m, data.ruleset) * roleFit(h, s.role, data.ruleset) * (m.primaryRoles.includes(s.role) ? data.ruleset.primaryFactor.primary : data.ruleset.primaryFactor.secondary));
      }
      best += top;
    }
    const withReq = missions.filter((m) => m.requiredPowerTags.length);
    const covered = withReq.filter((m) => coverageScore(members, m, data).best !== null).length;
    return { type, bestContribution: missions.length ? best / missions.length : 0, missionsWithRequirements: withReq.length, coveredMissions: covered };
  });
}

/** Tag di copertura richiesti da un insieme di missioni, con quante missioni li richiedono. */
export function requiredTagDemand(missions: readonly Mission[]): { tag: string; missions: number }[] {
  const counts = new Map<string, number>();
  for (const m of missions) for (const t of m.requiredPowerTags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].map(([tag, missions]) => ({ tag, missions })).sort((a, b) => b.missions - a.missions || a.tag.localeCompare(b.tag));
}

export function teamTags(roster: RosterSlot[], data: GameData): Set<string> {
  return new Set(roster.flatMap((s) => getDerived(data, s.heroId).powerTags));
}

export function averageStats(roster: RosterSlot[], data: GameData): Record<StatKey, number> {
  const out = {} as Record<StatKey, number>;
  for (const k of STAT_KEYS) out[k] = roster.length ? roster.reduce((s, r) => s + getHero(data, r.heroId).stats[k], 0) / roster.length : 0;
  return out;
}

const membersOf = (roster: RosterSlot[], data: GameData): TeamMember[] => roster.map((s) => ({ hero: getHero(data, s.heroId), derived: getDerived(data, s.heroId), role: s.role }));

export function teamSynergies(roster: RosterSlot[], data: GameData): Modifier[] {
  return evaluateTeamSynergies(data, membersOf(roster, data));
}

export type TeamMove = { id: string; move: string; names: [string, string]; missionTypes: readonly MissionType[]; delta: number; active: boolean };

/** Mosse combinate dei duo in squadra (D-086): valgono solo nelle loro categorie, quindi non stanno in `teamSynergies`. */
export function teamMoves(roster: RosterSlot[], data: GameData): TeamMove[] {
  const delta = duoDelta(data, 'duoMove');
  return presentDuos(data, membersOf(roster, data)).map(({ key, duo, active, a, b }) => ({ id: `move:${key}`, move: duo.move, names: [a.hero.name, b.hero.name], missionTypes: duo.missionTypes, delta, active }));
}

// --- Abilità speciali (D-087) ---------------------------------------------

/** Potenza di un'abilità in tacche: 0 = non serve, 3 = vicina al massimo. */
export type SpecialLevel = 0 | 1 | 2 | 3;

function specialLevel(points: number, data: GameData): SpecialLevel {
  const share = points / data.ruleset.special.max;
  return share < 1 / 12 ? 0 : share < 1 / 3 ? 1 : share < 2 / 3 ? 2 : 3;
}

/** Le missioni della partita in cui si usano le abilità, per categoria. */
function specialTargets(missions: readonly Mission[], data: GameData): { type: MissionType; missions: Mission[] }[] {
  const ids = specialMissions(missions, data.ruleset);
  return MISSION_TYPES.map((type) => ({ type, missions: missions.filter((m) => m.type === type && ids.has(m.id)) }));
}

const average = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0);

function specialPower(member: TeamMember, targets: Mission[], data: GameData): number {
  return average(targets.map((m) => specialDelta(slotContribution({ role: member.role, member }, m, data.ruleset).value, data.ruleset)));
}

/** Categorie in cui l'abilità di un eroe serve, dalla più forte; con più ruoli possibili conta il migliore. */
export function heroSpecial(heroId: string, roles: readonly Role[], missions: readonly Mission[], data: GameData): { type: MissionType; level: SpecialLevel }[] {
  const members = roles.flatMap((role) => membersOf([{ heroId, role }], data));
  return specialTargets(missions, data)
    .map(({ type, missions: targets }) => ({ type, points: Math.max(0, ...members.map((m) => specialPower(m, targets, data))) }))
    .sort((a, b) => b.points - a.points)
    .map(({ type, points }) => ({ type, level: specialLevel(points, data) }))
    .filter((x) => x.level > 0);
}

/** Come andrebbero senza abilità le missioni più dure di una categoria. */
export type SpecialOutlook = 'lost' | 'open' | 'won';
export type SpecialCategory = { type: MissionType; outlook: SpecialOutlook; levels: Record<string, SpecialLevel> };

/** Tabellone per assegnare le abilità: per ogni categoria, la situazione della squadra e la potenza di ogni eroe. */
export function specialBoard(roster: RosterSlot[], captainId: string | null, missions: readonly Mission[], data: GameData): SpecialCategory[] {
  const team = buildTeam(roster, data);
  return specialTargets(missions, data).map(({ type, missions: targets }) => {
    const chance = average(targets.map((m) => successProbability(calculateMissionScore(team, captainId, m, data).total, m.difficulty, data.ruleset)));
    return {
      type,
      outlook: chance < 0.25 ? 'lost' : chance < 0.8 ? 'open' : 'won',
      levels: Object.fromEntries(team.map((s) => [s.member!.hero.id, specialLevel(specialPower(s.member!, targets, data), data)])),
    };
  });
}

/** Com'è andata un'abilità: missioni in cui è stata usata, vinte, e vinte solo grazie a lei (stesso tiro, senza i suoi punti). */
export type SpecialReport = { heroId: string; type: MissionType; used: number; wins: number; saved: number };

export function specialReports(result: Pick<RunResult, 'roster' | 'missions'>, data: GameData): SpecialReport[] {
  return result.roster.flatMap(({ heroId, special }) => {
    if (!special) return [];
    const used = result.missions.filter((m) => m.breakdown.special.heroId === heroId);
    const won = used.filter((m) => m.success);
    const alone = (m: (typeof used)[number]) => chanceFor(m.breakdown.rawTotal - m.breakdown.special.value, m.difficulty, data.ruleset);
    return [{ heroId, type: special, used: used.length, wins: won.length, saved: won.filter((m) => !resolveOutcome(m.roll, alone(m))).length }];
  });
}

/** Un superboss della partita, da affrontare di persona nell'arena (D-101). `seconds`: tempo migliore, se è già stato battuto. */
export type Rematch = { missionId: string; title: string; lost: boolean; seconds: number | null };

/** I superboss di una partita: prima quelli persi, poi gli altri, ognuno nell'ordine in cui sono arrivati. */
export function rematches(result: Pick<RunResult, 'runId' | 'missions'>, save: Pick<SaveData, 'duels'>, data: GameData): Rematch[] {
  return result.missions
    .filter((m) => m.type === 'superboss')
    .map((m) => ({
      missionId: m.missionId,
      title: data.missionsById.get(m.missionId)!.title,
      lost: !m.success,
      seconds: save.duels.find((d) => d.runId === result.runId && d.missionId === m.missionId)?.seconds ?? null,
    }))
    .sort((a, b) => Number(b.lost) - Number(a.lost));
}

/** Un titolo del catalogo in mezzo a una frase: «il Tiranno di Ferro». */
export const inSentence = (title: string) => title[0].toLowerCase() + title.slice(1);

export type HeroBonds = {
  /** `partnerSuited`: il compagno è in uno dei suoi ruoli migliori (con la squadra) o non è ancora in squadra. */
  duos: { partner: HeroVariant; partnerSuited: boolean; move: string; missionTypes: readonly MissionType[] }[];
  rivals: HeroVariant[];
};

/** Duo e rivali di un'identità, in ordine di nome. Con `team` solo quelli già in squadra. */
export function heroBonds(characterId: string, data: GameData, team?: RosterSlot[]): HeroBonds {
  const inTeam = team && new Map(team.map((s) => [getHero(data, s.heroId).characterId, { hero: getHero(data, s.heroId), role: s.role }]));
  const heroOf = (id: string) => (inTeam ? inTeam.get(id)?.hero : data.heroes.find((h) => h.characterId === id));
  const duos = (data.bonds.duosOf.get(characterId) ?? []).flatMap((duo) => {
    const id = duoPartner(duo, characterId);
    const partner = heroOf(id);
    const slot = inTeam?.get(id);
    return partner ? [{ partner, partnerSuited: !slot || getDerived(data, slot.hero.id).duoRoles.includes(slot.role), move: duo.move, missionTypes: duo.missionTypes }] : [];
  });
  const rivals = (data.bonds.rivalsOf.get(characterId) ?? []).flatMap((id) => heroOf(id) ?? []);
  return { duos: duos.sort((a, b) => a.partner.name.localeCompare(b.partner.name, 'it')), rivals: rivals.sort((a, b) => a.name.localeCompare(b.name, 'it')) };
}

export function roleOf(roster: RosterSlot[], heroId: string): Role | undefined {
  return roster.find((r) => r.heroId === heroId)?.role;
}

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

/** Giorno AAAA-MM-GG in italiano, es. «20 dicembre 2026». Nessun fuso orario: è già il giorno della Daily. */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/**
 * Testo da condividere. `seed: false` toglie la riga con seed, modalità e regole; `expected: false` toglie i
 * successi attesi (si usano quando l'interfaccia nasconde seed e statistiche avanzate). Per la Daily Challenge
 * la prima riga dice sempre di quale giorno è la sfida (D-047), così il risultato si può confrontare.
 */
export function shareText(
  result: { analysis: { wins: number; losses: number; expectedWins: number; rating: string }; roster: RosterSlot[]; seed: string; modeId: string; rulesetVersion: string },
  data: GameData,
  roleNames: Record<Role, string>,
  title: string,
  opts: { seed?: boolean; expected?: boolean } = {},
): string {
  const { seed = true, expected = true } = opts;
  const team = result.roster.map((s) => `${roleNames[s.role]}: ${getHero(data, s.heroId).name}`).join(' · ');
  const extra = expected ? `, attese ${result.analysis.expectedWins.toFixed(1)}` : '';
  const daily = dailyMode(result.modeId);
  const day = daily ? dailyDayOfSeed(result.seed) : null;
  const challenge = daily && day ? ` · ${daily.name} del ${dayLabel(day)}` : '';
  const head = `${title}${challenge} — ${result.analysis.wins}-${result.analysis.losses} (rating ${result.analysis.rating}${extra})\n${team}`;
  return seed ? `${head}\nSeed ${result.seed} · modalità ${result.modeId} · regole ${result.rulesetVersion}` : head;
}
