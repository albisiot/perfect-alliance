import { heroBonds, heroSpecial, roleOf } from '../../application/selectors';
import { getDerived, getHero } from '../../domain/catalog';
import { runMissions } from '../../domain/missions';
import { ROLES } from '../../domain/types';
import { useGame } from '../context';
import { FEATURES } from '../features';
import { name, roleName, shownVariant, tagLabel } from '../format';
import { T, MISSION_TYPE_ICONS } from '../strings';
import { HeroAvatar } from './HeroAvatar';
import { HeroModel } from './HeroModel';
import { Modal } from './Modal';
import { SpecialPips } from './SpecialBoard';
import { StatBars } from './StatBars';
import { MissionTypeNames } from './SynergyList';

export function HeroDetail({ heroId, onClose, hideStats }: { heroId: string; onClose: () => void; hideStats?: boolean }) {
  const { data, state } = useGame();
  const hero = getHero(data, heroId);
  const d = getDerived(data, heroId);
  const labels = data.taxonomy.missionTags;
  const bonds = heroBonds(hero.characterId, data);
  // Abilità speciale: nel suo ruolo se è in squadra, altrimenti nel migliore; sulle missioni della partita, se ce n'è una.
  const role = state.run ? roleOf(state.run.picks, heroId) : undefined;
  const special = hideStats ? [] : heroSpecial(heroId, role ? [role] : d.eligibleRoles, state.run ? runMissions(state.run.seed, data) : data.missions, data);
  return (
    <Modal
      onClose={onClose}
      wide
      title={
        <span className="hero-detail-title">
          <HeroAvatar hero={hero} size="lg" />
          <span>
            {hero.name}
            {shownVariant(data, hero) && <small> — {shownVariant(data, hero)}</small>}
          </span>
        </span>
      }
    >
      <div className="hero-top">
        {FEATURES.heroModel && <HeroModel hero={hero} />}
        <div>
          <p className="hero-meta">
            {name(data, 'universes', hero.universeId)} · {name(data, 'powerTiers', hero.powerTier)} · {name(data, 'alignments', hero.alignment)}
          </p>
          <div className="chips">
            {hero.factionIds.map((f) => (
              <span className="chip chip-faction" key={f}>
                {name(data, 'factions', f)}
              </span>
            ))}
            {hero.originIds.map((o) => (
              <span className="chip chip-origin" key={o}>
                {name(data, 'origins', o)}
              </span>
            ))}
          </div>
          <p className="bio">{hero.bio}</p>
        </div>
        <div className="detail-grid">
          <section>
            <h3>
              {T.stats}
              {!hideStats && (
                <span className="muted">
                  {' '}
                  · {T.overall} {Math.round(d.overall)} · {T.captainFit} {Math.round(d.captainFit)}
                </span>
              )}
            </h3>
            <StatBars stats={hero.stats} max={data.ruleset.stats.max} hidden={hideStats} />
          </section>
          <section>
            <h3>{T.affinity}</h3>
            <ul className="affinity-list">
              {ROLES.map((r) => {
                const v = hero.roleAffinity[r];
                const ok = v >= data.ruleset.roles.minAffinity;
                return (
                  <li key={r} className={ok ? '' : 'is-off'}>
                    <span>{roleName(data, r)}</span>
                    <span>{hideStats ? (ok ? '✓' : '—') : v}</span>
                  </li>
                );
              })}
            </ul>
            <p className="muted small">Affinità minima per occupare un ruolo: {data.ruleset.roles.minAffinity}.</p>
          </section>
        </div>
      </div>

      <section>
        <h3>{T.powers}</h3>
        <ul className="power-detail-list">
          {hero.powers.map((a) => {
            const p = data.powersById.get(a.powerId);
            if (!p) return null;
            const tags = data.powerTagsById.get(p.id) ?? [];
            return (
              <li key={p.id}>
                <div className="power-head">
                  <strong>{p.nameIt}</strong>
                  <span className="muted">
                    {name(data, 'powerCategories', p.categoryId)} · {name(data, 'rarities', p.rarity)}
                    {!hideStats && <> · {T.mastery} {a.mastery}</>}
                  </span>
                </div>
                <p className="small">{p.description}</p>
                {tags.length > 0 && (
                  <div className="chips">
                    {tags.map((t) => (
                      <span className="chip chip-tag" key={t}>
                        {tagLabel(data, t)}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h3>
          {T.passive}: {hero.passive.name}
        </h3>
        <p className="small">{hero.passive.description}</p>
        <p className="small muted">
          {hero.passive.missionTypes.map((t) => `${MISSION_TYPE_ICONS[t]} ${name(data, 'missionTypes', t)}`).join(' · ')}
          {hero.passive.requiredMissionTags?.length ? ` · tag missione: ${hero.passive.requiredMissionTags.map((t) => labels[t] ?? t).join(', ')}` : ''}
          {hero.passive.requiredAllyTags?.length ? ` · alleati con: ${hero.passive.requiredAllyTags.map((t) => tagLabel(data, t)).join(', ')}` : ''}
          {!hideStats && ` · ${hero.passive.scoreDelta > 0 ? '+' : ''}${hero.passive.scoreDelta}`}
        </p>
      </section>

      <section>
        <h3>
          {T.special}: {hero.specialName}
        </h3>
        <p className="muted small">
          Si usa in una sola categoria, nelle {data.ruleset.special.missions} missioni più difficili.
          {!hideStats && (role ? ` Potenza come ${roleName(data, role)}:` : ' Potenza nel suo ruolo migliore:')}
        </p>
        {!hideStats &&
          (special.length === 0 ? (
            <p className="small">Troppo debole in ogni categoria.</p>
          ) : (
            <ul className="special-list">
              {special.map((x) => (
                <li key={x.type}>
                  <span>
                    <MissionTypeNames types={[x.type]} />
                  </span>
                  <SpecialPips level={x.level} />
                </li>
              ))}
            </ul>
          ))}
      </section>

      <section>
        <h3>{T.bonds}</h3>
        {hideStats ? (
          <p className="muted small">{T.hiddenSynergies}</p>
        ) : (
          <>
            {bonds.duos.length === 0 && bonds.rivals.length === 0 && <p className="muted small">{T.noBonds}</p>}
            {bonds.duos.length > 0 && <p className="muted small">{T.duoHint}</p>}
            {bonds.duos.length > 0 && (
              <ul className="bond-list">
                {bonds.duos.map((d) => (
                  <li key={d.partner.id}>
                    <HeroAvatar hero={d.partner} size="sm" />
                    <span>
                      <b>{d.partner.name}</b>
                      <span className="table-sub">
                        {d.move}: <MissionTypeNames types={d.missionTypes} />
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {bonds.rivals.length > 0 && (
              <p className="small">
                {T.rivalOf} {bonds.rivals.map((h) => h.name).join(', ')}
              </p>
            )}
          </>
        )}
      </section>
    </Modal>
  );
}
