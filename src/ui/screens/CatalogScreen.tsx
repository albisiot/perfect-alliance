import { useMemo, useState } from 'preact/hooks';
import { getDerived } from '../../domain/catalog';
import { MISSION_TYPES, ROLES, UTILITY_KEYS } from '../../domain/types';
import { HeroCard } from '../components/HeroCard';
import { HeroDetail } from '../components/HeroDetail';
import { useGame } from '../context';
import { name, roleName, tagLabel } from '../format';
import { MISSION_TYPE_ICONS, STAT_LABELS, T, UTILITY_LABELS } from '../strings';

type Tab = 'heroes' | 'powers' | 'missions';
const PAGE = 40;
/** Eroi per pagina: multiplo di 2 e 3, così le righe della griglia restano complete. */
const HERO_PAGE = 24;
const MISSION_PAGE = 20;

function ShowMore({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  if (shown >= total) return null;
  return (
    <div className="show-more">
      <button type="button" className="btn" onClick={onMore}>
        {T.showMore} ({total - shown})
      </button>
    </div>
  );
}

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function CatalogScreen() {
  const { dispatch } = useGame();
  const [tab, setTab] = useState<Tab>('heroes');
  return (
    <main className="screen catalog" id="main">
      <header className="screen-header">
        <h1>{T.catalog}</h1>
        <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'home' })}>
          {T.home}
        </button>
      </header>
      <div className="tabs" role="tablist" aria-label="Sezioni del catalogo">
        {(
          [
            ['heroes', T.heroes],
            ['powers', T.powers],
            ['missions', T.missions],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} className={`tab${tab === id ? ' is-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'heroes' && <HeroesPanel />}
        {tab === 'powers' && <PowersPanel />}
        {tab === 'missions' && <MissionsPanel />}
      </div>
    </main>
  );
}

function HeroesPanel() {
  const { data } = useGame();
  const [q, setQ] = useState('');
  const [universe, setUniverse] = useState('');
  const [faction, setFaction] = useState('');
  const [role, setRole] = useState('');
  const [detail, setDetail] = useState<string | null>(null);
  const [limit, setLimit] = useState(HERO_PAGE);
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setLimit(HERO_PAGE);
  };
  const list = useMemo(
    () =>
      data.heroes
        .filter((h) => !q || norm(`${h.name} ${h.variantName}`).includes(norm(q)))
        .filter((h) => !universe || h.universeId === universe)
        .filter((h) => !faction || h.factionIds.includes(faction))
        .filter((h) => !role || getDerived(data, h.id).eligibleRoles.includes(role as never))
        .sort((a, b) => a.name.localeCompare(b.name, 'it') || a.id.localeCompare(b.id)),
    [data, q, universe, faction, role],
  );
  return (
    <>
      <div className="filters">
        <input type="search" aria-label={`${T.search} eroi`} placeholder={`${T.search}…`} value={q} onInput={(e) => filter(setQ)(e.currentTarget.value)} />
        <select aria-label="Universo" value={universe} onChange={(e) => filter(setUniverse)(e.currentTarget.value)}>
          <option value="">Universo: {T.all.toLowerCase()}</option>
          {data.taxonomy.universes.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <select aria-label="Fazione" value={faction} onChange={(e) => filter(setFaction)(e.currentTarget.value)}>
          <option value="">Fazione: {T.all.toLowerCase()}</option>
          {data.taxonomy.factions.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <select aria-label="Ruolo" value={role} onChange={(e) => filter(setRole)(e.currentTarget.value)}>
          <option value="">Ruolo: {T.all.toLowerCase()}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {roleName(data, r)}
            </option>
          ))}
        </select>
      </div>
      <p className="muted small">{list.length} varianti</p>
      <div className="candidate-grid">
        {list.slice(0, limit).map((h) => (
          <HeroCard key={h.id} hero={h} onDetails={() => setDetail(h.id)} validRoles={getDerived(data, h.id).eligibleRoles} />
        ))}
      </div>
      <ShowMore shown={limit} total={list.length} onMore={() => setLimit((l) => l + HERO_PAGE)} />
      {detail && <HeroDetail heroId={detail} onClose={() => setDetail(null)} />}
    </>
  );
}

function PowersPanel() {
  const { data } = useGame();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [rarity, setRarity] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const list = useMemo(() => {
    const nq = norm(q);
    return data.powers
      .filter((p) => !nq || norm(`${p.nameIt} ${p.nameEn} ${p.id} ${p.description}`).includes(nq))
      .filter((p) => !category || p.categoryId === category)
      .filter((p) => !rarity || p.rarity === rarity);
  }, [data, q, category, rarity]);
  const usedBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const h of data.heroes) for (const a of h.powers) m.set(a.powerId, [...(m.get(a.powerId) ?? []), h.name]);
    return m;
  }, [data]);
  return (
    <>
      <div className="filters">
        <input
          type="search"
          aria-label={`${T.search} poteri`}
          placeholder={`${T.search}…`}
          value={q}
          onInput={(e) => {
            setQ(e.currentTarget.value);
            setLimit(PAGE);
          }}
        />
        <select
          aria-label="Categoria"
          value={category}
          onChange={(e) => {
            setCategory(e.currentTarget.value);
            setLimit(PAGE);
          }}
        >
          <option value="">Categoria: {T.all.toLowerCase()}</option>
          {data.taxonomy.powerCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Rarità"
          value={rarity}
          onChange={(e) => {
            setRarity(e.currentTarget.value);
            setLimit(PAGE);
          }}
        >
          <option value="">Rarità: {T.all.toLowerCase()}</option>
          {data.taxonomy.rarities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <p className="muted small">
        {list.length} poteri su {data.powers.length}
      </p>
      <ul className="power-catalog">
        {list.slice(0, limit).map((p) => {
          const tags = data.powerTagsById.get(p.id) ?? [];
          const users = usedBy.get(p.id);
          return (
            <li key={p.id} className="card power-card">
              <div className="power-head">
                <strong>{p.nameIt}</strong>
                <span className="muted small">{p.nameEn}</span>
              </div>
              <p className="small muted">
                {name(data, 'powerCategories', p.categoryId)} · {p.subcategory} · {name(data, 'rarities', p.rarity)} · stat primaria {STAT_LABELS[p.primaryStat].name}
              </p>
              <p className="small">{p.description}</p>
              <dl className="utility-row">
                {UTILITY_KEYS.map((k) => (
                  <div key={k}>
                    <dt>{UTILITY_LABELS[k]}</dt>
                    <dd>{p.utility[k]}</dd>
                  </div>
                ))}
              </dl>
              {tags.length > 0 && (
                <div className="chips">
                  {tags.map((t) => (
                    <span className="chip chip-tag" key={t}>
                      {tagLabel(data, t)}
                    </span>
                  ))}
                </div>
              )}
              {users && <p className="small">Posseduto da: {users.join(', ')}</p>}
              {(p.complementaryIds.length > 0 || p.antagonistIds.length > 0) && (
                <p className="small muted">
                  {p.complementaryIds.length > 0 && <>Complementari: {p.complementaryIds.map((id) => data.powersById.get(id)?.nameIt ?? id).join(', ')}. </>}
                  {p.antagonistIds.length > 0 && <>Antagonisti: {p.antagonistIds.map((id) => data.powersById.get(id)?.nameIt ?? id).join(', ')}.</>}
                </p>
              )}
              {(p.examplesMarvel || p.examplesDC) && (
                <details className="small">
                  <summary>{T.editorialExamples}</summary>
                  {p.examplesMarvel && <p>Marvel: {p.examplesMarvel}</p>}
                  {p.examplesDC && <p>DC: {p.examplesDC}</p>}
                </details>
              )}
            </li>
          );
        })}
      </ul>
      <ShowMore shown={limit} total={list.length} onMore={() => setLimit((l) => l + PAGE)} />
    </>
  );
}

function MissionsPanel() {
  const { data } = useGame();
  const [type, setType] = useState('');
  const [limit, setLimit] = useState(MISSION_PAGE);
  const list = data.missions.filter((m) => !type || m.type === type);
  return (
    <>
      <div className="filters">
        <select
          aria-label="Tipo di missione"
          value={type}
          onChange={(e) => {
            setType(e.currentTarget.value);
            setLimit(MISSION_PAGE);
          }}
        >
          <option value="">Tipo: {T.all.toLowerCase()}</option>
          {MISSION_TYPES.map((t) => (
            <option key={t} value={t}>
              {name(data, 'missionTypes', t)}
            </option>
          ))}
        </select>
      </div>
      <p className="muted small">{list.length} missioni, ordinate per difficoltà</p>
      <ul className="mission-catalog">
        {list.slice(0, limit).map((m) => (
          <li key={m.id} className="card">
            <div className="power-head">
              <strong>
                {MISSION_TYPE_ICONS[m.type]} {m.title}
              </strong>
              <span className="badge">D {m.difficulty}</span>
            </div>
            <p className="small muted">
              {name(data, 'missionTypes', m.type)} · ruoli chiave: {m.primaryRoles.map((r) => roleName(data, r)).join(', ')}
            </p>
            {m.description && <p className="small">{m.description}</p>}
            <p className="small">
              Statistiche:{' '}
              {Object.entries(m.statWeights)
                .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
                .map(([k, w]) => `${STAT_LABELS[k as keyof typeof STAT_LABELS].short} ${Math.round((w ?? 0) * 100)}%`)
                .join(' · ')}
            </p>
            {m.requiredPowerTags.length > 0 && (
              <p className="small">
                {T.requiredPowers}: {m.requiredPowerTags.map((t) => tagLabel(data, t)).join(', ')}
              </p>
            )}
          </li>
        ))}
      </ul>
      <ShowMore shown={limit} total={list.length} onMore={() => setLimit((l) => l + MISSION_PAGE)} />
    </>
  );
}
