import type { Ref } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { specialBoard, type SpecialLevel } from '../../application/selectors';
import { getHero } from '../../domain/catalog';
import { setSpecial, type RunState } from '../../domain/draft';
import { runMissions } from '../../domain/missions';
import type { MissionType } from '../../domain/types';
import { useGame } from '../context';
import { name } from '../format';
import { MISSION_TYPE_ICONS, OUTLOOK_TEXT, T } from '../strings';
import { HeroAvatar } from './HeroAvatar';

/** Potenza dell'abilità in tre tacche. */
export function SpecialPips({ level }: { level: SpecialLevel }) {
  return (
    <span className={`pips is-${level}`}>
      <span aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= level ? 'pip is-on' : 'pip'} />
        ))}
      </span>
      <span className="sr-only">
        {T.specialPower} {level} su 3
      </span>
    </span>
  );
}

/**
 * Assegnazione delle abilità speciali (D-087): si tocca un eroe, poi la categoria in cui userà la sua. Dopo ogni scelta
 * tocca al prossimo eroe senza categoria. Una categoria già presa si può scegliere lo stesso: i due eroi si scambiano.
 * In Hero IQ potenza e situazione restano nascoste.
 */
export function SpecialBoard({ run, hide, sectionRef }: { run: RunState; hide: boolean; sectionRef?: Ref<HTMLElement> }) {
  const { data, dispatch } = useGame();
  const { picks, captainId, seed } = run;
  const board = useMemo(() => specialBoard(picks, captainId, runMissions(seed, data), data), [picks, captainId, seed, data]);
  const [activeId, setActiveId] = useState(() => (picks.find((p) => !p.special) ?? picks[0]).heroId);
  const active = picks.find((p) => p.heroId === activeId)!;
  const hero = getHero(data, activeId);

  const choose = (missionType: MissionType) => {
    dispatch({ type: 'SET_SPECIAL', heroId: activeId, missionType });
    const next = setSpecial(run, activeId, missionType).picks.find((p) => !p.special);
    if (next) setActiveId(next.heroId);
  };

  return (
    <section className="specials" aria-labelledby="specials-title" ref={sectionRef}>
      <div className="section-head">
        <h2 id="specials-title">{T.specials}</h2>
        <span className="small muted" role="status">
          {picks.filter((p) => p.special).length}/{picks.length} assegnate
        </span>
      </div>
      <p className="help">
        Ogni eroe usa la sua in una categoria diversa, e solo nelle {data.ruleset.special.missions} missioni più difficili di quel tipo.
        {!hide && ' Rende di più dove l’eroe è forte e le missioni sono in bilico.'}
      </p>
      <div className="special-heroes" role="group" aria-label="Eroe che usa l’abilità">
        {picks.map((p) => {
          const h = getHero(data, p.heroId);
          return (
            <button type="button" key={p.heroId} className={`special-hero${p.special ? ' is-set' : ''}`} aria-pressed={p.heroId === activeId} onClick={() => setActiveId(p.heroId)}>
              <HeroAvatar hero={h} size="sm" />
              <span className="special-hero-name">{h.name}</span>
              <span className="special-hero-choice">
                <span aria-hidden="true">{p.special ? MISSION_TYPE_ICONS[p.special] : '?'}</span>
                <span className="sr-only">{p.special ? name(data, 'missionTypes', p.special) : 'da assegnare'}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="special-title">
        <b>{hero.specialName}</b> <span className="small muted">di {hero.name}</span>
      </p>
      <div className="special-grid" role="group" aria-label={`Categoria per ${hero.name}`}>
        {board.map(({ type, outlook, levels }) => {
          const owner = picks.find((p) => p.special === type && p !== active);
          return (
            <button type="button" key={type} className={`special-tile${owner ? ' is-taken' : ''}`} aria-pressed={active.special === type} onClick={() => choose(type)}>
              <span className="special-tile-name">
                <span aria-hidden="true">{MISSION_TYPE_ICONS[type]}</span> {name(data, 'missionTypes', type)}
              </span>
              {!hide && (
                <>
                  <SpecialPips level={levels[activeId]} />
                  <span className={`special-outlook is-${outlook}`}>{OUTLOOK_TEXT[outlook]}</span>
                </>
              )}
              <span className="special-owner">{owner ? getHero(data, owner.heroId).name : ''}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
