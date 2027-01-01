/**
 * Schermata dell'arena (D-091…D-107): la squadra dell'ultima partita finita, o una di prova; scelta della missione e
 * dell'eroe con cui iniziare, combattimento, potenziamenti fra una tappa e l'altra, pausa e risultato.
 * Dai risultati ci si arriva per affrontare di persona un superboss della partita: allora al posto delle missioni ci sono
 * i superboss di quella partita, e chi vince lo ritrova scritto nei risultati. Appena finito il draft invece la missione
 * è una sola, a sorpresa, e dopo si passa alle 100 missioni.
 * Si carica solo quando la si apre (vedi `src/ui/screens/ArenaHost.tsx`), con Three.js e i modelli.
 */
import { Fragment } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { TWISTS, type TwistId } from '../application/field';
import { browserStorage } from '../application/persistence';
import { inSentence, rematches, type Rematch } from '../application/selectors';
import { getHero } from '../domain/catalog';
import type { HeroVariant } from '../domain/types';
import { BossSigil } from '../ui/components/BossSigil';
import { HeroAvatar } from '../ui/components/HeroAvatar';
import { useGame } from '../ui/context';
import { clock, roleName, tagLabel } from '../ui/format';
import './arena.css';
import { describeCard, type Card } from './boons';
import { gearUp, type Gear } from './cinema2/gear';
import type { CastSlot, Controls } from './controls';
import { disposeFigures, loadAssets, type Assets } from './figures';
import { ArenaGame, type Hud } from './game';
import { GRAPHICS, GRAPHICS_NAMES, isCinema2, loadGraphics, loadOptions, saveGraphics, type Graphics } from './graphics';
import { arenaHero, BOSS_ID, DEMO_TEAM, fearedOf, type ArenaHero } from './kits';
import { labelOf, loadKeys, saveKeys, signalsOf, type Action, type Keys } from './keys';
import { PadSetup } from './PadSetup';
import { bindTouches, STICK, touchFirst } from './touch';
import { countedWaves, isDuel, MISSIONS, MISSION_IDS, type Mission, type MissionId } from './missions';
import { crewOf, SPECIALISTS } from './troops';
import { CARD_DELAY, EDGE, lockedSlot } from './world';

const MOVES: readonly Action[] = ['move1', 'move2', 'move3', 'finisher'];
const HEROES: readonly Action[] = ['hero1', 'hero2', 'hero3', 'hero4', 'hero5'];
/** Il tasto da scrivere sul pulsante, in breve: quello scelto o il primo di serie. */
const keyName = (keys: Keys, action: Action) => {
  const [signal] = signalsOf(keys, action);
  return signal ? labelOf(signal).replace(/^Pulsante (a )?/, '') : '–';
};
/** `feared`: poteri dell'eroe che il superboss scelto teme. */
type Member = { hero: HeroVariant; kit: ArenaHero; feared: string[] };
/** Missioni a scelta, rivincita contro un superboss della partita (D-101) o missione dopo il draft (D-104). */
type Mode = 'free' | 'duel' | 'field';

export default function ArenaScreen() {
  const { data, state, dispatch, save, reducedMotion, winDuel, endField } = useGame();
  /** Missione uscita per questa partita, da giocare con la squadra appena scelta. */
  const field = state.run && state.field ? (state.field.missionId as MissionId) : null;
  const twist = (field && state.field?.twist) || null;
  /** La missione di una partita è sempre la stessa, anche riprovando; le altre cambiano ogni volta. */
  const seed = field ? state.run!.seed : null;
  const drafted = state.run && (field || state.run.phase === 'simulated') ? state.run.picks : null;
  /** Rivincita: i superboss della partita appena finita, al posto delle missioni dell'arena. */
  const foes = useMemo(() => (state.duel && state.result ? rematches(state.result, save, data) : null), [data, save, state.duel, state.result]);
  const mode: Mode = field ? 'field' : foes ? 'duel' : 'free';
  const [mission, setMission] = useState<MissionId>(field ?? (foes && isDuel(state.duel) ? state.duel : 'deliver'));
  const team = useMemo<Member[]>(
    () =>
      (drafted ?? DEMO_TEAM).map(({ heroId, role }) => {
        const hero = getHero(data, heroId);
        return { hero, kit: arenaHero(data, hero, role), feared: isDuel(mission) ? fearedOf(data, mission, heroId) : [] };
      }),
    [data, drafted, mission],
  );
  // Se il boss è in squadra, quello da battere è un impostore.
  const bossName = isDuel(mission) ? MISSIONS[mission].title : `${team.some((m) => m.hero.id === BOSS_ID) ? 'Falso ' : ''}${getHero(data, BOSS_ID).name}`;
  const locked = seed && twist === 'locked' ? lockedSlot(seed, team.length) : null;
  const [assets, setAssets] = useState<Assets | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Eroe con cui iniziare e numero della partita; null finché si sceglie. */
  const [match, setMatch] = useState<{ start: number; n: number } | null>(null);
  const touch = useTouch();
  /** Tasti scelti dal giocatore, ricordati su questo dispositivo (D-103). */
  const [keys, setKeys] = useState(() => loadKeys(browserStorage()));
  const [setup, setSetup] = useState(false);
  const changeKeys = (next: Keys) => {
    setKeys(next);
    saveKeys(browserStorage(), next);
  };
  const home = useCallback(() => dispatch({ type: 'NAVIGATE', screen: 'home' }), [dispatch]);
  /** Dopo la missione sul campo vengono le 100 missioni, se la partita non le ha già fatte. */
  const before = !!field && state.run!.phase === 'confirmation';
  const exit = useCallback(() => (before ? dispatch({ type: 'START_SIMULATION' }) : state.result ? dispatch({ type: 'SHOW_RESULTS' }) : home()), [before, dispatch, home, state.result]);
  const exitLabel = before ? 'Passa alle 100 missioni' : state.result ? 'Torna ai risultati' : 'Esci';

  useEffect(() => {
    let gone = false;
    loadAssets().then(
      (a) => gone || setAssets(a),
      () => gone || setError('Non riesco a caricare i personaggi: controlla la connessione e riprova.'),
    );
    return () => {
      gone = true;
      disposeFigures();
    };
  }, []);

  if (match && assets) {
    return (
      <Fight
        key={match.n}
        assets={assets}
        team={team}
        mission={MISSIONS[mission]}
        bossName={bossName}
        mode={mode}
        twist={twist}
        seed={seed}
        exitLabel={mode === 'free' ? 'Esci' : exitLabel}
        start={match.start}
        calm={reducedMotion}
        touch={touch}
        keys={keys}
        onKeys={changeKeys}
        onError={(m) => {
          setMatch(null);
          setError(m);
        }}
        onEnd={(won, seconds) => {
          if (field) endField(mission, won, seconds);
          else if (foes && won) winDuel(mission, seconds);
        }}
        onAgain={() => setMatch({ start: match.start, n: match.n + 1 })}
        onChoose={() => setMatch(null)}
        onExit={exit}
      />
    );
  }

  return (
    <main className={`screen arena-choose${touch ? ' is-touch' : ''}`} id="main">
      <header className="screen-header">
        <h1>{{ free: 'Arena', duel: 'La rivincita', field: 'La tua missione' }[mode]}</h1>
        <div className="actions">
          {(before || state.result) && (
            <button type="button" className="btn btn-small" onClick={exit}>
              {exitLabel}
            </button>
          )}
          <button type="button" className="btn btn-small" onClick={() => setSetup(true)}>
            Configura controller
          </button>
          <button type="button" className="btn btn-small btn-ghost" onClick={home}>
            Torna alla home
          </button>
        </div>
      </header>
      {setup && <PadSetup keys={keys} onChange={changeKeys} onClose={() => setSetup(false)} />}
      <p className="help">
        {field
          ? before
            ? 'Prima delle 100 missioni tocca a te, con la squadra che hai appena scelto. Come va qui non cambia il risultato della partita.'
            : 'La missione di questa partita, con la tua squadra. Il risultato delle 100 missioni non cambia.'
          : foes
          ? "Affronta di persona i superboss della tua partita, con la tua squadra. Il risultato della partita, i record e la Daily non cambiano: qui conta solo la soddisfazione."
          : "Scegli una missione e l'eroe con cui iniziare: gli altri restano pronti e puoi cambiare quando vuoi. Fra una tappa e l'altra prendi un potenziamento."}
      </p>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      {foes && <Foes foes={foes} chosen={mission} onChoose={(id) => setMission(id as MissionId)} team={team} />}
      {field && <Briefing id={field} twist={twist} seed={seed!} bossName={bossName} team={team} locked={locked} />}
      {mode === 'free' && (
        <fieldset className="arena-missions">
          <legend>Missione</legend>
          <div className="arena-mission-list">
            {MISSION_IDS.map((id) => {
              const m = MISSIONS[id];
              return (
                <label key={id} className={`card arena-mission is-${m.place}`}>
                  <input type="radio" name="arena-mission" className="sr-only" checked={mission === id} onChange={() => setMission(id)} aria-describedby={`arena-mission-${id}`} />
                  <span className="small arena-mission-kind">
                    {m.kind}
                    {id === 'boss' && `: ${bossName}`}
                  </span>
                  <b>{m.title}</b>
                  <span id={`arena-mission-${id}`} className="small">
                    {m.brief}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      <h2 className="arena-subtitle">Con chi inizi?</h2>
      <p className="help">
        {mode !== 'free' ? "Gli altri restano pronti e puoi cambiare quando vuoi. Fra un'ondata e l'altra prendi un potenziamento." : drafted ? 'È la squadra della tua ultima partita.' : 'È una squadra di prova: finisci un draft per portare i tuoi eroi.'}
      </p>
      <ul className="arena-cards">
        {team.map(({ hero, kit, feared }, i) => (
          <li className={`card arena-card${i === locked ? ' is-locked' : ''}`} key={hero.id}>
            <div className="arena-card-head">
              <HeroAvatar hero={hero} size="lg" />
              <div>
                <h3>{hero.name}</h3>
                <p className="small muted">{roleName(data, kit.role)}</p>
                {kit.tagline && <p className="small">{kit.tagline}</p>}
                {feared.length > 0 && (
                  <p className="small arena-edge">
                    <span aria-hidden="true">◎</span> Colpisce il punto debole
                  </p>
                )}
              </div>
            </div>
            <ul className="arena-moves">
              {[...kit.moves, kit.finisher].map((m, k) => (
                <li key={m.name} className={k === 3 ? 'is-finisher' : undefined}>
                  <span className="arena-move-icon" aria-hidden="true">
                    {m.icon}
                  </span>
                  <span className="small">
                    <b>{m.name}</b> — {m.help}
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-primary" disabled={!assets || i === locked} onClick={() => setMatch({ start: i, n: 1 })}>
              {i === locked ? 'Non può scendere in campo' : assets ? `Inizia con ${hero.name}` : 'Carico i personaggi…'}
            </button>
          </li>
        ))}
      </ul>
      <Help keys={keys} />
    </main>
  );
}

/** La missione uscita per questa partita: che cosa c'è da fare e, contro un superboss, come batterlo. */
function Briefing({ id, twist, seed, bossName, team, locked }: { id: MissionId; twist: TwistId | null; seed: string; bossName: string; team: Member[]; locked: number | null }) {
  const m = MISSIONS[id];
  return (
    <section className={`card arena-brief is-${m.place}`} aria-labelledby="arena-brief-title">
      {isDuel(id) && <BossSigil missionId={id} />}
      <div>
        <p className="small arena-mission-kind">
          {m.kind}
          {id === 'boss' && `: ${bossName}`}
        </p>
        <h2 id="arena-brief-title">{m.title}</h2>
        <p>{m.brief}</p>
        {isDuel(id) && <BossTips id={id} team={team} />}
        <Crew id={id} seed={seed} />
        {twist && (
          <p className="arena-twist">
            <span aria-hidden="true">{TWISTS[twist].icon}</span>
            <span>
              <b>Imprevisto, {inSentence(TWISTS[twist].name)}:</b> {locked === null ? TWISTS[twist].help : `${team[locked].hero.name} non può scendere in campo; gli altri quattro reggono di più.`}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}

/** I nemici di questa missione che combattono in modo particolare. */
function Crew({ id, seed }: { id: MissionId; seed: string }) {
  return (
    <ul className="arena-crew" aria-label="Nemici particolari">
      {crewOf(id, seed).map((t) => (
        <li key={t} style={{ '--tint': `#${SPECIALISTS[t].color.toString(16).padStart(6, '0')}` }}>
          <b>{SPECIALISTS[t].name}.</b> {SPECIALISTS[t].tip}.
        </li>
      ))}
    </ul>
  );
}

/** L'attacco speciale di un superboss e chi in squadra ha un potere che teme. */
function BossTips({ id, team }: { id: MissionId; team: Member[] }) {
  const { data } = useGame();
  const { foe } = MISSIONS[id];
  const weak = data.missionsById.get(id)!.requiredPowerTags;
  const strong = team.filter((m) => m.feared.length > 0);
  return (
    <>
      {foe.special && (
        <p>
          <b>Attacco speciale, {foe.special.name}:</b> {inSentence(foe.special.tip)}.
        </p>
      )}
      <p>
        <b>Punto debole:</b> {weak.map((t) => tagLabel(data, t)).join(', ')}.{' '}
        {strong.length > 0
          ? `${strong.map((m) => m.hero.name).join(', ')}: ${Math.round((EDGE - 1) * 100)}% di danni in più al superboss.`
          : 'In squadra nessuno ha questi poteri: si può vincere lo stesso, ma ci vorrà di più.'}
      </p>
    </>
  );
}

/** I superboss della partita, fra cui scegliere quale affrontare. */
function Foes({ foes, chosen, onChoose, team }: { foes: Rematch[]; chosen: MissionId; onChoose: (id: string) => void; team: Member[] }) {
  return (
    <fieldset className="arena-missions">
      <legend>Chi affronti?</legend>
      <div className="arena-foes">
        {foes.map((f) => (
          <label key={f.missionId} className={`card arena-foe${f.seconds !== null ? ' is-beaten' : f.lost ? ' is-lost' : ''}`}>
            <input type="radio" name="arena-foe" className="sr-only" checked={chosen === f.missionId} onChange={() => onChoose(f.missionId)} aria-describedby={chosen === f.missionId ? 'arena-foe-info' : undefined} />
            <BossSigil missionId={f.missionId} />
            <span className="arena-foe-text">
              <b>{f.title}</b>
              <span className="small">{f.seconds !== null ? `✓ Rivincita in ${clock(f.seconds)}` : f.lost ? 'Missione persa' : 'Missione vinta'}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="card arena-foe-info" id="arena-foe-info">
        <p>{MISSIONS[chosen].brief}</p>
        <BossTips id={chosen} team={team} />
        <Crew id={chosen} seed="" />
      </div>
    </fieldset>
  );
}

/** Comandi a tocco: subito su telefoni e tablet, altrove dal primo tocco. Una volta comparsi non spariscono più. */
function useTouch() {
  const [touch, setTouch] = useState(touchFirst);
  useEffect(() => {
    if (touch) return;
    const on = () => setTouch(true);
    window.addEventListener('touchstart', on, { passive: true });
    return () => window.removeEventListener('touchstart', on);
  }, [touch]);
  return touch;
}

function Help({ keys }: { keys: Keys }) {
  const chosen = Object.keys(keys).length > 0;
  return (
    <section className="card arena-help" aria-label="Comandi">
      {chosen ? (
        <p className="small arena-only-keys">
          <b>Tastiera:</b> valgono i tasti che hai scelto in «Configura controller»; con il clic si attacca.
        </p>
      ) : (
        <p className="small arena-only-keys">
          <b>Tastiera:</b> <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> o frecce per muoverti · <kbd>Spazio</kbd> o clic per attaccare · <kbd>Q</kbd> <kbd>E</kbd> <kbd>R</kbd> le tre mosse ·{' '}
          <kbd>F</kbd> la finale quando è carica · da <kbd>1</kbd> a <kbd>5</kbd> per cambiare eroe · <kbd>Esc</kbd> pausa.
        </p>
      )}
      <p className="small arena-only-touch">
        <b>Telefono:</b> trascina il pollice sinistro per muoverti, tieni premuto ⚔︎ per attaccare, gli altri tre pulsanti sono le mosse. La finale compare quando è carica. Tocca un ritratto
        in alto per cambiare eroe.
      </p>
      <p className="small arena-pad-help">
        <b>Controller:</b> collegalo al dispositivo e scegli i tasti con «Configura controller».
      </p>
      <p className="small">
        Quando a terra compare una zona rossa, spostati prima che si riempia: basta muoversi, anche a metà di un attacco. I capisquadra, più grandi degli altri e bordati d'ambra, colpiscono solo così.
      </p>
      <p className="small">
        Chi sa volare passa sopra il vuoto e gli ostacoli bassi, ma lassù i nemici gli tirano addosso. I compagni che vedi combattere più in basso fanno solo atmosfera: gli eroi li comandi tu, uno alla volta.
      </p>
    </section>
  );
}

type FightProps = {
  assets: Assets;
  team: Member[];
  mission: Mission;
  bossName: string;
  mode: Mode;
  twist: TwistId | null;
  /** Se manca, ogni combattimento è diverso. */
  seed: string | null;
  exitLabel: string;
  start: number;
  calm: boolean;
  touch: boolean;
  keys: Keys;
  onKeys: (keys: Keys) => void;
  onError: (message: string) => void;
  onEnd: (won: boolean, seconds: number) => void;
  onAgain: () => void;
  onChoose: () => void;
  onExit: () => void;
};

function Fight({ assets, team, mission, bossName, mode, twist, seed, exitLabel, start, calm, touch, keys, onKeys, onError, onEnd, onAgain, onChoose, onExit }: FightProps) {
  const host = useRef<HTMLDivElement>(null);
  const numbers = useRef<HTMLDivElement>(null);
  const game = useRef<ArenaGame | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  /** Cinema o Classica, ricordata su questo dispositivo (D-107): si cambia anche a metà partita. */
  const [graphics, setGraphics] = useState(() => loadGraphics(browserStorage()));
  const [tweaks] = useState(() => loadOptions(browserStorage()));
  const [paused, setPaused] = useState(false);
  const [setup, setSetup] = useState(false);
  const over = hud?.phase === 'won' || hud?.phase === 'lost';
  const onward = mode === 'field' && hud?.phase === 'won';
  useEffect(() => {
    if (over) onEnd(hud.phase === 'won', hud.time);
  }, [hud?.phase]);
  // Il risultato arriva dopo un attimo: si vede l'esultanza e chi sta ancora premendo i tasti non tocca i pulsanti.
  const [result, setResult] = useState(false);
  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => setResult(true), 1800);
    return () => clearTimeout(timer);
  }, [over]);

  useEffect(() => {
    // La scelta può essere stata scorsa: da qui la pagina sta ferma in cima.
    window.scrollTo(0, 0);
    let gone = false;
    let g: ArenaGame | undefined;
    const open = (gear: Gear | null) => {
      if (gone) return;
      try {
        g = new ArenaGame({
          host: host.current!,
          numbers: numbers.current!,
          assets,
          team: team.map(({ hero, kit, feared }) => ({ kit, stats: hero.stats, edge: feared.length > 0 })),
          start,
          mission: mission.id,
          twist,
          seed: seed ?? String(Date.now()),
          calm,
          keys,
          graphics,
          tweaks,
          gear,
          onHud: setHud,
          onPause: () => setPaused((p) => !p),
        });
      } catch {
        onError('Questo dispositivo o browser non riesce a mostrare la grafica 3D (WebGL).');
        return;
      }
      game.current = g;
      // Solo in sviluppo: per provare e misurare l'arena dalla console.
      if (import.meta.env.DEV) (window as unknown as { arena?: ArenaGame }).arena = g;
    };
    // Il luogo di Cinema 2.0 si scarica solo qui, e solo quello della missione.
    if (isCinema2(graphics)) void gearUp(graphics, tweaks, mission.id).then(open);
    else open(null);
    const hide = () => document.hidden && setPaused(true);
    document.addEventListener('visibilitychange', hide);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', hide);
      g?.dispose();
      game.current = null;
    };
    // La partita nasce una volta sola: per ricominciare cambia la chiave del componente.
  }, []);

  useEffect(() => {
    game.current?.setPaused(paused && !over);
  }, [paused, over]);

  useEffect(() => {
    const c = game.current?.controls;
    if (!c) return;
    c.keys = keys;
    c.muted = setup;
    // Chiusa la finestra dei tasti il focus torna al riquadro della pausa, non al pulsante che l'ha aperta.
    if (!setup) focusPanel(document.querySelector('.arena-panel'));
  }, [keys, setup]);

  const changeGraphics = (next: Graphics) => {
    setGraphics(next);
    saveGraphics(browserStorage(), next);
    void game.current?.setGraphics(next, tweaks);
  };

  const controls = () => game.current?.controls;
  const { kit } = team[hud?.active ?? start];
  const choosing = hud?.phase === 'choice';
  const full = (hud?.charge ?? 0) >= 100;

  return (
    <main className={`arena${touch ? ' is-touch' : ''}`} id="main" onContextMenu={(e) => e.preventDefault()}>
      <h1 className="sr-only">Arena</h1>
      <div
        ref={host}
        className="arena-canvas"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button === 0) controls()?.pressAttack();
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'mouse') controls()?.releaseAttack();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') controls()?.releaseAttack();
        }}
      />
      <div ref={numbers} className="arena-numbers" aria-hidden="true" />
      {hud && game.current && <Stick controls={game.current.controls} />}

      {!hud && (
        <p className="arena-loading" role="status">
          La squadra sta arrivando…
        </p>
      )}
      {hud && (
        <>
          <div className="arena-top">
            <ul className="arena-team" aria-label="Squadra">
              {team.map(({ hero: h, feared }, i) => {
                const s = hud.heroes[i];
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      className={`arena-hero${i === hud.active ? ' is-active' : ''}${s.dead ? ' is-dead' : ''}${i === hud.locked ? ' is-locked' : ''}`}
                      disabled={s.dead}
                      onPointerDown={() => controls()?.pressSwap(i)}
                      aria-label={`${h.name}, ${i === hud.locked ? 'non può scendere in campo' : `vita ${s.hp} su ${s.max}`}${i === hud.active ? ', in campo' : ''}${feared.length ? ', colpisce il punto debole' : ''}`}
                    >
                      <HeroAvatar hero={h} size="md" />
                      <span className="arena-key" aria-hidden="true">
                        {heroKey(keys, i)}
                      </span>
                      {feared.length > 0 && (
                        <span className="arena-edge-mark" aria-hidden="true">
                          ◎
                        </span>
                      )}
                      <Bar className="arena-hp" value={s.hp / s.max} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <Status hud={hud} mission={mission} bossName={bossName} twist={twist} />
            <button type="button" className="arena-pause" onPointerDown={() => setPaused(true)} onClick={() => setPaused(true)} aria-label="Pausa">
              II
            </button>
          </div>

          <div className="arena-buttons">
            {full && (
              <button type="button" className={`arena-btn arena-finisher${hud.moves[3].plus ? ' is-plus' : ''}`} onPointerDown={() => controls()?.pressCast(3)}>
                <span aria-hidden="true">{kit.finisher.icon}</span>
                <span className="arena-btn-name">{kit.finisher.name}</span>
                <kbd>{keyName(keys, MOVES[3])}</kbd>
              </button>
            )}
            {kit.moves.map((m, i) => {
              const { left, wait, plus } = hud.moves[i];
              return (
                <button
                  type="button"
                  key={m.name}
                  className={`arena-btn arena-move arena-move-${i}${left > 0 ? ' is-waiting' : ''}${plus ? ' is-plus' : ''}`}
                  style={{ '--left': left / wait }}
                  onPointerDown={() => controls()?.pressCast(i as CastSlot)}
                  aria-label={`${m.name}${plus ? ' migliorata' : ''}${left > 0 ? `, pronta fra ${Math.ceil(left)} secondi` : ''}`}
                >
                  <span aria-hidden="true">{left > 0 ? Math.ceil(left) : m.icon}</span>
                  <span className="arena-btn-name">{m.name}</span>
                  <kbd>{keyName(keys, MOVES[i])}</kbd>
                </button>
              );
            })}
            <button
              type="button"
              className="arena-btn arena-attack"
              aria-label="Attacca"
              style={{ '--charge': hud.charge / 100 }}
              onPointerDown={(e) => {
                controls()?.pressAttack();
                // Le dita restano già legate al pulsante; il mouse no.
                if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerUp={() => controls()?.releaseAttack()}
              onPointerCancel={() => controls()?.releaseAttack()}
            >
              <span aria-hidden="true">⚔︎</span>
              <kbd>{keyName(keys, 'attack')}</kbd>
            </button>
          </div>

          {choosing && !paused && <Choice key={hud.boons.length} step={hud.wave === 0 ? 'Rifornimenti' : `${mission.step} ${hud.wave} di ${countedWaves(mission)} superata`} cards={hud.offer} team={team} keys={keys} onPick={(i) => controls()?.pressCard(i)} />}

          {(over ? result : paused) && (
            <div className="arena-veil">
              {/* Il focus va al riquadro e non a un pulsante, che Spazio (l'attacco) premerebbe per sbaglio. */}
              <section ref={focusPanel} tabIndex={-1} className="card arena-panel" role="dialog" aria-modal="true" aria-labelledby="arena-panel-title">
                <h2 id="arena-panel-title" className={hud.phase === 'won' ? 'is-win' : hud.phase === 'lost' ? 'is-loss' : undefined}>
                  {hud.phase === 'won' ? (mode === 'field' && mission.duel ? 'Superboss battuto!' : mission.won) : hud.phase === 'lost' ? (hud.late ? 'Tempo scaduto' : hud.task?.lost ? mission.ward!.lost : 'Squadra a terra') : 'Pausa'}
                </h2>
                {over ? (
                  <p>
                    {hud.kos} {hud.kos === 1 ? 'nemico sconfitto' : 'nemici sconfitti'} in {clock(hud.time)}
                    {hud.phase === 'won' ? ` · ${hud.heroes.filter((h) => !h.dead).length} eroi ancora in piedi` : hud.boss ? ` · ${mission.duel ? inSentence(bossName) : bossName}: ancora ${Math.ceil((hud.boss.hp / hud.boss.max) * 100)}% di vita` : ` · ${mission.step} ${hud.wave + 1} di ${countedWaves(mission)}`}
                  </p>
                ) : (
                  <>
                    <p>
                      <b>{mission.goal}.</b> {mission.brief}
                    </p>
                    {twist && (
                      <p>
                        <b>Imprevisto, {inSentence(TWISTS[twist].name)}:</b> {inSentence(TWISTS[twist].help)}
                      </p>
                    )}
                    <Help keys={keys} />
                  </>
                )}
                {over && mode !== 'free' && (
                  <p className="small muted">
                    {hud.phase === 'lost'
                      ? 'Il risultato della partita non cambia: puoi riprovare quante volte vuoi.'
                      : mode === 'duel'
                        ? 'La rivincita è segnata nei risultati della partita, che per il resto non cambiano.'
                        : 'La missione è segnata: la ritrovi nei risultati della partita.'}
                  </p>
                )}
                {hud.boons.length > 0 && (
                  <section className="arena-owned" aria-label="Potenziamenti presi">
                    <ul>
                      {hud.boons.map((card, i) => {
                        const { icon, name } = describeCard(card, team.map((m) => m.kit));
                        return (
                          <li key={i} className="small">
                            <span aria-hidden="true">{icon}</span> {name}
                            {card.id === 'move' && ` (${team[card.slot].hero.name})`}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
                {!over && (
                  <div className="arena-graphics" role="group" aria-labelledby="arena-graphics">
                    <span id="arena-graphics">Grafica</span>
                    {GRAPHICS.map((g) => (
                      <button key={g} type="button" className="btn" aria-pressed={g === graphics} onClick={() => changeGraphics(g)}>
                        {GRAPHICS_NAMES[g]}
                      </button>
                    ))}
                  </div>
                )}
                <div className="actions">
                  {!over && (
                    <button type="button" className="btn btn-primary" onClick={() => setPaused(false)}>
                      Riprendi
                    </button>
                  )}
                  {!over && (
                    <button type="button" className="btn" onClick={() => setSetup(true)}>
                      Configura controller
                    </button>
                  )}
                  {/* Dopo una missione sul campo riuscita la cosa da fare è andare avanti. */}
                  {onward && (
                    <button type="button" className="btn btn-primary" onClick={onExit}>
                      {exitLabel}
                    </button>
                  )}
                  <button type="button" className={over && !onward ? 'btn btn-primary' : 'btn'} onClick={onAgain}>
                    Ricomincia
                  </button>
                  <button type="button" className="btn" onClick={onChoose}>
                    {{ free: 'Cambia missione o eroe', duel: 'Cambia superboss o eroe', field: 'Cambia eroe' }[mode]}
                  </button>
                  {!onward && (
                    <button type="button" className="btn" onClick={onExit}>
                      {exitLabel}
                    </button>
                  )}
                </div>
              </section>
              {setup && <PadSetup keys={keys} onChange={onKeys} onClose={() => setSetup(false)} />}
            </div>
          )}
        </>
      )}
    </main>
  );
}

/** Nell'angolo del ritratto c'è posto per un paio di caratteri. */
const heroKey = (keys: Keys, i: number) => {
  const name = keyName(keys, HEROES[i]);
  return name.length <= 2 ? name : i + 1;
};

/** In alto al centro: a che punto è la missione e che cosa fare adesso. */
function Status({ hud, mission, bossName, twist }: { hud: Hud; mission: Mission; bossName: string; twist: TwistId | null }) {
  const { task } = hud;
  const time = hud.left !== null && <span className={`arena-clock${hud.left < 30 ? ' is-short' : ''}`}>⧗ {clock(Math.ceil(hud.left))}</span>;
  // Come si batte chi si incontra per la prima volta; l'attacco di un superboss è più urgente.
  const notice = hud.notice && !hud.special && (
    <span className="arena-hint is-special">
      <b>{hud.notice.name}</b> {hud.notice.tip}
    </span>
  );
  const total = countedWaves(mission);
  if (hud.phase === 'pause') {
    return (
      <div className="arena-status" role="status">
        <b>{hud.cardsDue ? (hud.wave === 0 ? 'Arrivano i rifornimenti' : `${mission.step} ${hud.wave} superata`) : hud.wave === total ? `Arriva ${mission.duel ? inSentence(bossName) : bossName}` : `${mission.step} ${hud.wave + 1}`}</b>
        {hud.wave === 0 && <span className="arena-hint">{mission.goal}</span>}
        {hud.wave === 0 && twist && (
          <span className="arena-hint is-special">
            <b>{TWISTS[twist].name}</b> {TWISTS[twist].help}
          </span>
        )}
      </div>
    );
  }
  if (hud.phase !== 'fight') return <div className="arena-status" role="status" />;
  if (hud.boss) {
    return (
      <div className="arena-status" role="status">
        <b>{bossName}</b>
        <Bar className="arena-boss" value={hud.boss.hp / hud.boss.max} />
        {hud.special && (
          <span className="arena-hint is-special">
            <b>{hud.special.name}</b> {hud.special.tip}
          </span>
        )}
        {time}
        {notice}
      </div>
    );
  }
  const now = `${mission.step} ${hud.wave + 1}/${total}`;
  return (
    <div className="arena-status" role="status">
      {task ? (
        <>
          <span>
            {now}
            {task.count && ` · ${task.count}`}
          </span>
          <span className={`arena-hint${task.alarm ? ' is-alarm' : ''}`}>{task.hint}</span>
          {task.gauges.length > 0 && (
            <span className="arena-gauges" aria-hidden="true">
              {task.gauges.map((g) => (
                <Fragment key={g.name}>
                  <span>{g.name}</span>
                  <Bar className={`arena-gauge${g.work ? ' is-work' : ''}`} value={g.value} />
                </Fragment>
              ))}
            </span>
          )}
        </>
      ) : (
        <span>
          {now} · {hud.enemies} {hud.enemies === 1 ? 'nemico' : 'nemici'}
        </span>
      )}
      {time}
      {notice}
    </div>
  );
}

/** Scelta fra tre potenziamenti: tutto aspetta. I tasti (gli stessi dei primi tre eroi) li legge `Controls`. */
function Choice({ step, cards, team, keys, onPick }: { step: string; cards: Card[]; team: Member[]; keys: Keys; onPick: (index: number) => void }) {
  // Chi sta ancora premendo i tasti non deve prenderne una per sbaglio.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), CARD_DELAY * 1000 + 100);
    return () => clearTimeout(timer);
  }, []);
  const kits = team.map((m) => m.kit);
  return (
    <div className="arena-veil">
      <section ref={focusPanel} tabIndex={-1} className="card arena-panel arena-choice" role="dialog" aria-modal="true" aria-labelledby="arena-choice-title">
        <p className="small muted">{step}</p>
        <h2 id="arena-choice-title">Scegli un potenziamento</h2>
        <ul>
          {cards.map((card, i) => {
            const { name, icon, help, base } = describeCard(card, kits);
            const owner = card.id === 'move' ? team[card.slot].hero : null;
            return (
              <li key={i}>
                <button type="button" className={`arena-boon${owner ? ' is-move' : ''}`} disabled={!ready} onClick={() => onPick(i)}>
                  {owner ? (
                    <HeroAvatar hero={owner} size="md" />
                  ) : (
                    <span className="arena-boon-icon" aria-hidden="true">
                      {icon}
                    </span>
                  )}
                  <span className="arena-boon-text">
                    <span className="small muted">{owner ? owner.name : 'Tutta la squadra'}</span>
                    <b>{name}</b>
                    {base && <span className="small muted">{base}</span>}
                    <span className="small">{help}</span>
                  </span>
                  <kbd aria-hidden="true">{keyName(keys, HEROES[i])}</kbd>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

const focusPanel = (el: HTMLElement | null) => el?.focus({ preventScroll: true });

function Bar({ className, value }: { className: string; value: number }) {
  return (
    <span className={`arena-bar ${className}${value < 0.35 ? ' is-low' : ''}`} aria-hidden="true">
      <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, value))})` }} />
    </span>
  );
}

/** Levetta per il telefono: nasce dove si appoggia il pollice, nella metà sinistra dello schermo, e lo segue. */
function Stick({ controls }: { controls: Controls }) {
  const zone = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLSpanElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  // Si disegna senza passare da Preact: il dito può muoversi 120 volte al secondo.
  useEffect(() => {
    const { thumb } = controls;
    const area = zone.current!;
    thumb.draw = () => {
      const held = thumb.base;
      const { left, top } = area.getBoundingClientRect();
      base.current!.classList.toggle('is-held', !!held);
      base.current!.style.translate = held ? `${held.x - left}px ${held.y - top}px` : '';
      knob.current!.style.translate = `${thumb.move.x * STICK}px ${thumb.move.z * STICK}px`;
    };
    const unbind = bindTouches(area.parentElement!, area, controls);
    return () => {
      unbind();
      thumb.draw = () => {};
    };
  }, [controls]);
  return (
    <div ref={zone} className="arena-stick" aria-hidden="true">
      <span ref={base} className="arena-stick-base">
        <span ref={knob} className="arena-stick-knob" />
      </span>
    </div>
  );
}
