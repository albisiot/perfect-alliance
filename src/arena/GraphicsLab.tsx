/**
 * Graphics Lab (D-109), solo con `?dev`: si entra in ogni campo con qualsiasi eroe per guardare e misurare la grafica.
 * È fuori dalle partite: non legge né scrive salvataggi, record e progressi, e nemmeno la grafica scelta dal giocatore.
 */
import type { ComponentType } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { browserStorage } from '../application/persistence';
import { getHero } from '../domain/catalog';
import { ROLES } from '../domain/types';
import { useGame } from '../ui/context';
import './arena.css';
import './lab.css';
import { dismissPeople, gearUp, type Gear } from './cinema2/gear';
import type { CastSlot } from './controls';
import { disposeFigures, loadAssets, type Assets } from './figures';
import { ArenaGame } from './game';
import { GRAPHICS_NAMES, isCinema2, loadGraphics, loadOptions, type Graphics, type Options } from './graphics';
import { GraphicsPanel } from './GraphicsPanel';
import { loadKeys } from './keys';
import { arenaHero, DEMO_TEAM } from './kits';
import { Lab, PLAIN, type Look } from './lab';
import { MISSIONS, type MissionId } from './missions';
import { Stick, useTouch } from './Stick';
import type { Measures } from './stage';

const PLACES = { rift: 'Rift, le isole sospese', eclipse: 'Eclipse, i tetti', volcano: 'Vulcano', bridge: 'Ponte ghiacciato', astral: 'Astronave', park: 'Luna park' } as const;
const LIGHTS = { sun: 'Luce principale', ambient: 'Luce d’ambiente', exposure: 'Esposizione', haze: 'Foschia' } as const;
const MB = (bytes: number) => `${Math.round(bytes / 1048576)} MB`;
const count = (n: number) => n.toLocaleString('it-IT');

/** Due sezioni: i luoghi, con una partita di prova, e i personaggi (Character Lab, D-110). */
export default function GraphicsLab() {
  const [people, setPeople] = useState(false);
  return people ? <PeopleLab onPlaces={() => setPeople(false)} /> : <PlacesLab onPeople={() => setPeople(true)} />;
}

/** Il Character Lab si scarica quando lo si apre. */
function PeopleLab({ onPlaces }: { onPlaces: () => void }) {
  const [Screen, setScreen] = useState<ComponentType<{ onPlaces: () => void }> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    import('./CharacterLab').then((m) => gone || setScreen(() => m.default), () => gone || setFailed(true));
    return () => {
      gone = true;
    };
  }, []);
  if (Screen) return <Screen onPlaces={onPlaces} />;
  return (
    <main className="screen" id="main">
      <h1>Character Lab</h1>
      <p role="status">{failed ? 'Non riesco a caricare i personaggi: controlla la connessione e riprova.' : 'Carico i personaggi…'}</p>
      <button type="button" className="btn" onClick={onPlaces}>Torna ai luoghi</button>
    </main>
  );
}

function PlacesLab({ onPeople }: { onPeople: () => void }) {
  const { data, dispatch } = useGame();
  const touch = useTouch();
  const host = useRef<HTMLDivElement>(null);
  const numbers = useRef<HTMLDivElement>(null);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [error, setError] = useState('');
  const [mission, setMission] = useState<MissionId>('deliver');
  const [hero, setHero] = useState(DEMO_TEAM[0].heroId);
  const [graphics, setGraphics] = useState<Graphics>(() => loadGraphics(browserStorage()));
  const [options, setOptions] = useState<Options>(() => loadOptions(browserStorage()));
  const [game, setGame] = useState<ArenaGame | null>(null);
  const [measures, setMeasures] = useState<(Measures & { fps: number; quality: string }) | null>(null);
  const [look, setLook] = useState<Look>(PLAIN);
  const [foes, setFoes] = useState(false);
  const [safe, setSafe] = useState(true);
  const [free, setFree] = useState(false);
  const [still, setStill] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [versus, setVersus] = useState<{ one: string; two: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const lab = useMemo(() => new Lab(), []);
  const team = useMemo(
    () =>
      [{ heroId: hero, role: undefined }, ...DEMO_TEAM.filter((m) => m.heroId !== hero)].slice(0, 5).map(({ heroId, role }) => {
        const h = getHero(data, heroId);
        const best = role ?? [...ROLES].sort((a, b) => h.roleAffinity[b] - h.roleAffinity[a])[0];
        return { kit: arenaHero(data, h, best), stats: h.stats };
      }),
    [data, hero],
  );
  const heroes = useMemo(() => [...data.heroes].sort((a, b) => a.name.localeCompare(b.name, 'it')), [data]);

  useEffect(() => {
    let gone = false;
    loadAssets().then((a) => gone || setAssets(a), () => gone || setError('Non riesco a caricare i personaggi.'));
    return () => {
      gone = true;
      disposeFigures();
      dismissPeople();
    };
  }, []);

  useEffect(() => {
    if (!assets) return;
    let gone = false;
    let g: ArenaGame | undefined;
    lab.eye = null;
    setFree(false);
    setLook((l) => ({ ...l, mood: '' }));
    setMeasures(null);
    lab.look = { ...lab.look, mood: '' };
    const open = (gear: Gear | null) => {
      if (gone) return;
      try {
        g = new ArenaGame({
          host: host.current!, numbers: numbers.current!, assets, team, start: 0, mission, twist: null, seed: 'lab', calm: false, keys: loadKeys(browserStorage()), graphics, tweaks: options, gear, lab, onHud() {}, onPause: () => setStill((s) => !s),
        });
        setError('');
        setGame(g);
        if (import.meta.env.DEV) (window as unknown as { arena?: ArenaGame }).arena = g;
      } catch {
        setError('Questo dispositivo o browser non riesce a mostrare la grafica 3D (WebGL).');
      }
    };
    void gearUp(graphics, options, mission, team.map((t) => t.kit.heroId)).then(open);
    return () => {
      gone = true;
      g?.dispose();
      setGame(null);
    };
    // La grafica si cambia senza ricominciare: qui contano solo luogo ed eroe.
  }, [assets, lab, mission, team]);

  useEffect(() => lab.listen(host.current!), [lab]);
  useEffect(() => game?.setPaused(still), [game, still]);
  useEffect(() => {
    lab.foes = foes;
    lab.safe = safe;
  }, [foes, lab, safe]);
  useEffect(() => {
    lab.look = look;
    if (game) lab.dress(game.stage);
  }, [game, lab, look]);
  useEffect(() => {
    if (!game) return;
    const read = () => setMeasures({ ...game.stage.stats(), fps: game.fps, quality: game.quality });
    const timer = setInterval(read, 500);
    return () => clearInterval(timer);
  }, [game]);

  const change = useCallback(
    async (next: Graphics, tweaks: Options) => {
      setGraphics(next);
      setOptions(tweaks);
      setBusy(true);
      await game?.setGraphics(next, tweaks);
      setBusy(false);
    },
    [game],
  );

  const shoot = useCallback(async () => {
    const image = await game?.capture();
    if (!image) return setError('Non riesco a salvare l’immagine.');
    const url = URL.createObjectURL(image);
    const a = Object.assign(document.createElement('a'), { href: url, download: `arena-${MISSIONS[mission].place}-${graphics}.png` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, [game, graphics, mission]);

  /** La stessa inquadratura, ferma, con la prima Cinema e con quella scelta. */
  const compare = async () => {
    if (!game) return;
    const mine = isCinema2(graphics) ? graphics : 'high';
    setBusy(true);
    game.setPaused(true);
    await game.setGraphics(mine, options);
    const two = await game.capture();
    await game.setGraphics('one', options);
    const one = await game.capture();
    await game.setGraphics(mine, options);
    setGraphics(mine);
    game.setPaused(still);
    setBusy(false);
    if (one && two) setVersus({ one: URL.createObjectURL(one), two: URL.createObjectURL(two), name: GRAPHICS_NAMES[mine] });
  };
  const closeVersus = () => {
    if (versus) for (const url of [versus.one, versus.two]) URL.revokeObjectURL(url);
    setVersus(null);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || (e.target instanceof HTMLElement && e.target.closest('select, input'))) return;
      if (e.code === 'KeyH') setHidden((h) => !h);
      if (e.code === 'KeyP') void shoot();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [shoot]);

  const fly = (on: boolean) => {
    setFree(on);
    lab.eye = on && game ? game.stage.view() : null;
    if (game) game.stage.eye = lab.eye;
  };
  const moods = measures?.moods ?? [];
  const controls = game?.controls;
  const kit = team[0].kit;

  return (
    <main className={`arena lab${touch ? ' is-touch' : ''}${hidden ? ' is-hidden' : ''}`} id="main">
      <h1 className="sr-only">Graphics Lab</h1>
      <div
        ref={host}
        className="arena-canvas"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button === 0 && !free) controls?.pressAttack();
        }}
        onPointerUp={() => controls?.releaseAttack()}
        onPointerLeave={() => controls?.releaseAttack()}
      />
      <div ref={numbers} className="arena-numbers" aria-hidden="true" />
      {controls && !hidden && <Stick key={mission + hero} controls={controls} />}
      {!game && (
        <p className="arena-loading" role="status">
          {error || 'Preparo il luogo…'}
        </p>
      )}
      {hidden ? (
        <button type="button" className="lab-show" onClick={() => setHidden(false)} aria-label="Mostra i comandi">
          ⚙︎
        </button>
      ) : (
        <>
          {touch && !free && (
            <div className="arena-buttons">
              <button type="button" className="arena-btn arena-finisher" onPointerDown={() => controls?.pressCast(3)} aria-label={kit.finisher.name}>
                {kit.finisher.icon}
              </button>
              {kit.moves.map((m, i) => (
                <button type="button" key={m.name} className={`arena-btn arena-move arena-move-${i}`} onPointerDown={() => controls?.pressCast(i as CastSlot)} aria-label={m.name}>
                  {m.icon}
                </button>
              ))}
              <button type="button" className="arena-btn arena-attack" onPointerDown={() => controls?.pressAttack()} onPointerUp={() => controls?.releaseAttack()} aria-label="Attacca">
                ⚔︎
              </button>
            </div>
          )}
          <details className="lab-panel" open={!touch}>
            <summary>Graphics Lab</summary>
            <div className="lab-body">
              <div className="lab-row">
                <button type="button" className="btn btn-small" aria-pressed="true">
                  Luoghi
                </button>
                <button type="button" className="btn btn-small" aria-pressed="false" onClick={onPeople}>
                  Personaggi
                </button>
              </div>
              <label>
                <span>Luogo e missione</span>
                <select value={mission} onChange={(e) => setMission(e.currentTarget.value as MissionId)}>
                  {Object.entries(PLACES).map(([place, name]) => (
                    <optgroup key={place} label={name}>
                      {Object.values(MISSIONS)
                        .filter((m) => m.place === place)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label>
                <span>Eroe</span>
                <select value={hero} onChange={(e) => setHero(e.currentTarget.value)}>
                  {heroes.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="lab-row">
                <Toggle on={free} onChange={fly} name="Telecamera libera" />
                <Toggle on={foes} onChange={setFoes} name="Nemici" />
                <Toggle on={safe} onChange={setSafe} name="Eroe sempre pronto" />
                <Toggle on={still} onChange={setStill} name="Ferma il tempo" />
              </div>
              <p className="small muted">
                {free ? 'Trascina per girare lo sguardo; W A S D per muoverti, E e Q per salire e scendere, Maiusc per correre. Sul telefono usa la levetta.' : 'Comandi dell’arena. H nasconde i comandi, P salva una schermata, Esc ferma il tempo.'}
              </p>

              <GraphicsPanel graphics={graphics} options={options} extra={['one']} onGraphics={(g) => void change(g, options)} onOptions={(o) => void change(graphics, o)} />

              <fieldset disabled={!moods.length}>
                <legend>Luce</legend>
                {moods.length > 1 && (
                  <div className="lab-row">
                    {moods.map((m, i) => (
                      <button key={m} type="button" className="btn btn-small" aria-pressed={look.mood ? look.mood === m : i === measures!.mood} onClick={() => setLook({ ...look, mood: m })}>
                        {m}
                      </button>
                    ))}
                  </div>
                )}
                {(Object.keys(LIGHTS) as (keyof typeof LIGHTS)[]).map((id) => (
                  <label key={id}>
                    <span>
                      {LIGHTS[id]} <output>{Math.round(look[id] * 100)}%</output>
                    </span>
                    <input type="range" min="0" max="2.5" step="0.05" value={look[id]} onInput={(e) => setLook({ ...look, [id]: Number(e.currentTarget.value) })} />
                  </label>
                ))}
                <div className="lab-row">
                  <Toggle on={look.air} onChange={(air) => setLook({ ...look, air })} name="Effetti atmosferici" />
                  <button type="button" className="btn btn-small" onClick={() => setLook({ ...PLAIN, mood: look.mood })}>
                    Luce del gioco
                  </button>
                </div>
                {!moods.length && <p className="small muted">Le luci si regolano solo con Cinema 2.0.</p>}
              </fieldset>

              {measures && (
                <dl className="lab-measures">
                  <dt>Fotogrammi al secondo</dt>
                  <dd>{measures.fps}</dd>
                  <dt>Qualità in uso</dt>
                  <dd>{measures.quality}</dd>
                  <dt>Pixel disegnati</dt>
                  <dd>
                    {measures.width} × {measures.height}
                  </dd>
                  <dt>Chiamate di disegno</dt>
                  <dd>{count(measures.calls)}</dd>
                  <dt>Triangoli</dt>
                  <dd>{count(measures.triangles)}</dd>
                  <dt>Forme, texture, programmi</dt>
                  <dd>
                    {measures.geometries}, {measures.textures}, {measures.programs}
                  </dd>
                  {measures.memory && (
                    <>
                      <dt>Memoria: texture</dt>
                      <dd>{MB(measures.memory.textures)}</dd>
                      <dt>Memoria: immagini di lavoro</dt>
                      <dd>{MB(measures.memory.targets)}</dd>
                      <dt>Memoria: forme</dt>
                      <dd>{MB(measures.memory.surfaces)}</dd>
                    </>
                  )}
                </dl>
              )}

              <div className="lab-row">
                <button type="button" className="btn btn-small" disabled={!game} onClick={() => void shoot()}>
                  Salva schermata
                </button>
                <button type="button" className="btn btn-small" disabled={!game || busy} onClick={() => void compare()}>
                  Confronta 1.0 e 2.0
                </button>
                <button type="button" className="btn btn-small" onClick={() => setHidden(true)}>
                  Nascondi i comandi
                </button>
                <button type="button" className="btn btn-small" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'home' })}>
                  Torna alla home
                </button>
              </div>
              {(busy || error) && (
                <p className="small" role="status">
                  {busy ? 'Preparo la grafica…' : error}
                </p>
              )}
            </div>
          </details>
        </>
      )}
      {versus && <Versus {...versus} onClose={closeVersus} />}
    </main>
  );
}

function Toggle({ on, onChange, name }: { on: boolean; onChange: (on: boolean) => void; name: string }) {
  return (
    <label className="lab-toggle">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.currentTarget.checked)} /> {name}
    </label>
  );
}

/** Le due immagini una sull'altra: il cursore scopre quella sotto. */
function Versus({ one, two, name, onClose }: { one: string; two: string; name: string; onClose: () => void }) {
  const [at, setAt] = useState(50);
  return (
    <section className="lab-versus" role="dialog" aria-modal="true" aria-label="Confronto fra Cinema 1.0 e 2.0" style={{ '--at': `${at}%` }}>
      <img src={two} alt={`${name}, a destra`} />
      <img src={one} alt="Cinema 1.0, a sinistra" className="is-old" />
      <span className="lab-tag is-left">Cinema 1.0</span>
      <span className="lab-tag is-right">{name} (2.0)</span>
      <input type="range" min="0" max="100" value={at} aria-label="Quanto si vede della 1.0" onInput={(e) => setAt(Number(e.currentTarget.value))} />
      <button type="button" className="btn" onClick={onClose}>
        Chiudi il confronto
      </button>
    </section>
  );
}
