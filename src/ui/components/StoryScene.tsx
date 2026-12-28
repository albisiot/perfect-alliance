import type { Stop } from '../../application/story';
import type { RunResult } from '../../domain/analytics';
import { getHero } from '../../domain/catalog';
import { MISSION_TYPES, type MissionResult } from '../../domain/types';
import { useGame } from '../context';
import { name } from '../format';
import { MISSION_BANDS, MISSION_TYPE_ICONS, STOP_LABELS, T } from '../strings';
import { difficultyBandOf } from '../../domain/missions';
import { BossSigil } from './BossSigil';
import { HeroAvatar } from './HeroAvatar';

/** Probabilità senza decimali; agli estremi non si arrotonda a 0 o a 100, perché niente è mai certo. */
export const odds = (p: number) => (p < 0.01 ? '<1%' : p > 0.99 ? '>99%' : `${Math.round(p * 100)}%`);

/** Perché la missione è finita così, in una frase. */
export function stopText(stop: Stop, m: MissionResult): string {
  if (stop.decider) return `Senza ${stop.decider.kind === 'hero' ? stop.decider.name : `«${stop.decider.name}»`} era persa.`;
  if (m.success) return stop.kind === 'upset' ? 'Quasi nessuno ci avrebbe scommesso.' : 'Una vittoria di tutta la squadra.';
  return stop.kind === 'miss' ? 'Sembrava fatta, e invece no.' : m.probability < 0.03 ? 'Troppo forte per questa squadra.' : 'Stavolta è andata male.';
}

/**
 * Il tiro della missione, com'è davvero: la zona accesa è la probabilità, la lancetta si ferma sul tiro, e se cade
 * dentro si vince. La parte rosa è quella dovuta all'abilità, alla mossa o all'eroe che ha deciso.
 */
function RollBar({ m, without, revealed, tease, outcome }: { m: MissionResult; without?: number; revealed: boolean; tease: number; outcome: string }) {
  const at = (p: number) => `${p * 100}%`;
  return (
    <div className="roll">
      <div className={`roll-bar ${revealed ? (m.success ? 'is-win' : 'is-loss') : 'is-rolling'}`} aria-hidden="true">
        <span className="roll-zone" style={{ width: at(m.probability) }} />
        {revealed && without !== undefined && <span className="roll-extra" style={{ left: at(without), width: at(m.probability - without) }} />}
        <span className="roll-needle" style={{ '--roll': at(m.roll), '--tease': `${tease}ms` }} />
      </div>
      <p className="roll-legend">
        <span>
          {T.probability} <b>{odds(m.probability)}</b>
          {revealed && without !== undefined && (
            <span className="roll-without">
              {' '}
              · senza <b>{odds(without)}</b>
            </span>
          )}
        </span>
        {revealed ? <b className="scene-stamp">{outcome}</b> : <span className="muted">nella zona accesa si vince</span>}
      </p>
    </div>
  );
}

/** Una pausa del racconto: prima la missione e il tiro che gira, poi l'esito e chi l'ha deciso. */
export function StopScene({ stop, result, revealed, tease, bossNumber, bossCount }: { stop: Stop; result: RunResult; revealed: boolean; tease: number; bossNumber: number; bossCount: number }) {
  const { data } = useGame();
  const m = result.missions[stop.index];
  const mission = data.missionsById.get(m.missionId)!;
  const boss = stop.kind === 'boss';
  const outcome = boss ? (m.success ? T.bossWon : T.bossLost) : m.success ? T.missionWon : T.missionLost;
  // Finché il tiro gira l'etichetta non dice come va a finire.
  const kicker = boss ? `${name(data, 'missionTypes', m.type)} ${bossNumber} di ${bossCount}` : revealed ? STOP_LABELS[stop.kind] : `${T.mission} ${stop.index + 1}`;
  const faces = boss ? [] : stop.heroIds.map((id) => getHero(data, id));
  return (
    <div className={`scene ${boss ? 'is-boss' : 'is-moment'} ${revealed ? (m.success ? 'is-win' : 'is-loss') : 'is-tense'}`}>
      <div className="scene-top">
        <span className={`scene-figure${faces.length > 1 ? ' is-pair' : ''}`}>
          {boss ? <BossSigil missionId={m.missionId} /> : faces.map((h) => <HeroAvatar key={h.id} hero={h} size="xl" />)}
        </span>
        <div className="scene-text">
          <span className="scene-kicker">{kicker}</span>
          <strong className="scene-title">{mission.title}</strong>
          <span className="small muted">
            {boss ? '' : `${name(data, 'missionTypes', m.type)} · `}
            {T.difficulty.toLowerCase()} {m.difficulty}
          </span>
        </div>
      </div>
      <RollBar m={m} without={stop.decider?.without} revealed={revealed} tease={tease} outcome={outcome} />
      <p className="scene-outcome">{revealed && stopText(stop, m)}</p>
    </div>
  );
}

/** Mentre le missioni normali scorrono: com'è messa la squadra in ogni categoria. */
export function RunScene({ result, shown }: { result: RunResult; shown: number }) {
  const { data } = useGame();
  const next = result.missions[Math.min(shown, result.missions.length - 1)];
  const band = difficultyBandOf(next.difficulty, data);
  const played = result.missions.slice(0, shown);
  return (
    <div className="scene is-run">
      <div className="scene-text">
        <span className="scene-kicker">{(band && MISSION_BANDS[band]) ?? T.missions}</span>
      </div>
      <ul className="scene-types">
        {MISSION_TYPES.filter((type) => type !== 'superboss').map((type) => {
          const done = played.filter((m) => m.type === type);
          return (
            <li key={type}>
              <span className="scene-type-icon" aria-hidden="true">
                {MISSION_TYPE_ICONS[type]}
              </span>
              <span className="scene-type-name">{name(data, 'missionTypes', type)}</span>
              <b>
                {done.filter((m) => m.success).length}
                <span className="muted">/{done.length}</span>
              </b>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Fine del racconto: l'MVP, con lo stesso conto che lo sceglie nei risultati, e i momenti della partita (anche per chi ha saltato). */
export function FinalScene({ result, moments }: { result: RunResult; moments: Stop[] }) {
  const { data } = useGame();
  const hero = getHero(data, result.analysis.mvpId);
  const worth = Math.round(result.analysis.marginal[hero.id] * 100);
  return (
    <div className="scene is-final">
      <div className="scene-top">
        <span className="scene-figure">
          <HeroAvatar hero={hero} size="xl" />
        </span>
        <div className="scene-text">
          <span className="scene-kicker">{T.mvp}</span>
          <strong className="scene-title">{hero.name}</strong>
          <span className="small muted">
            {worth === 1 ? 'Vale circa una missione vinta in più.' : `Vale circa ${worth} missioni vinte in più.`}
          </span>
        </div>
      </div>
      {moments.length > 0 && (
        <ul className="scene-recap">
          {moments.map((stop) => {
            const m = result.missions[stop.index];
            return (
              <li key={stop.index}>
                <span className={m.success ? 'is-win' : 'is-loss'}>{STOP_LABELS[stop.kind]}</span> {stop.decider?.name ?? data.missionsById.get(m.missionId)!.title}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
