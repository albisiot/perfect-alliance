/**
 * Schermata dell'arena (D-091, D-092): la squadra dell'ultima partita finita, o una di prova; scelta dell'eroe con cui
 * iniziare, combattimento, pausa e risultato.
 * Si carica solo quando la si apre (vedi `src/ui/screens/ArenaHost.tsx`), con Three.js e i modelli.
 */
import type { TargetedPointerEvent } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { getHero } from '../domain/catalog';
import type { HeroVariant } from '../domain/types';
import { HeroAvatar } from '../ui/components/HeroAvatar';
import { useGame } from '../ui/context';
import { roleName } from '../ui/format';
import './arena.css';
import type { CastSlot } from './controls';
import { disposeFigures, loadAssets, type Assets } from './figures';
import { ArenaGame, type Hud } from './game';
import { arenaHero, BOSS_ID, DEMO_TEAM, type ArenaHero } from './kits';
import { WAVES } from './world';

const KEYS = ['Q', 'E', 'R', 'F'];
type Member = { hero: HeroVariant; kit: ArenaHero };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function ArenaScreen() {
  const { data, state, dispatch, reducedMotion } = useGame();
  const drafted = state.run?.phase === 'simulated' ? state.run.picks : null;
  const team = useMemo<Member[]>(
    () =>
      (drafted ?? DEMO_TEAM).map(({ heroId, role }) => {
        const hero = getHero(data, heroId);
        return { hero, kit: arenaHero(data, hero, role) };
      }),
    [data, drafted],
  );
  // Se il boss è in squadra, quello da battere è un impostore.
  const bossName = `${team.some((m) => m.hero.id === BOSS_ID) ? 'Falso ' : ''}${getHero(data, BOSS_ID).name}`;
  const [assets, setAssets] = useState<Assets | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Eroe con cui iniziare e numero della partita; null finché si sceglie. */
  const [match, setMatch] = useState<{ start: number; n: number } | null>(null);
  const home = useCallback(() => dispatch({ type: 'NAVIGATE', screen: 'home' }), [dispatch]);
  const exit = useCallback(() => (state.result ? dispatch({ type: 'SHOW_RESULTS' }) : home()), [dispatch, home, state.result]);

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
        bossName={bossName}
        start={match.start}
        calm={reducedMotion}
        onError={(m) => {
          setMatch(null);
          setError(m);
        }}
        onAgain={() => setMatch({ start: match.start, n: match.n + 1 })}
        onChoose={() => setMatch(null)}
        onExit={exit}
      />
    );
  }

  return (
    <main className="screen arena-choose" id="main">
      <header className="screen-header">
        <h1>Arena</h1>
        <div className="actions">
          {state.result && (
            <button type="button" className="btn btn-small" onClick={exit}>
              Torna ai risultati
            </button>
          )}
          <button type="button" className="btn btn-small btn-ghost" onClick={home}>
            Torna alla home
          </button>
        </div>
      </header>
      <p className="help">
        {drafted ? 'La squadra della tua ultima partita' : 'Una squadra di prova'} contro {WAVES.length} ondate di sgherri del Cartello Cromato, poi {bossName}. Scegli con chi iniziare: gli
        altri restano pronti e puoi cambiare quando vuoi.{!drafted && ' Finisci un draft per portare i tuoi eroi.'}
      </p>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <ul className="arena-cards">
        {team.map(({ hero, kit }, i) => (
          <li className="card arena-card" key={hero.id}>
            <div className="arena-card-head">
              <HeroAvatar hero={hero} size="lg" />
              <div>
                <h2>{hero.name}</h2>
                <p className="small muted">{roleName(data, kit.role)}</p>
                {kit.tagline && <p className="small">{kit.tagline}</p>}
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
            <button type="button" className="btn btn-primary" disabled={!assets} onClick={() => setMatch({ start: i, n: 1 })}>
              {assets ? `Inizia con ${hero.name}` : 'Carico i personaggi…'}
            </button>
          </li>
        ))}
      </ul>
      <Help />
    </main>
  );
}

function Help() {
  return (
    <section className="card arena-help" aria-label="Comandi">
      <p className="small arena-only-keys">
        <b>Tastiera:</b> <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> o frecce per muoverti · <kbd>Spazio</kbd> o clic per attaccare · <kbd>Q</kbd> <kbd>E</kbd> <kbd>R</kbd> le tre mosse ·{' '}
        <kbd>F</kbd> la finale quando è carica · da <kbd>1</kbd> a <kbd>5</kbd> per cambiare eroe · <kbd>Esc</kbd> pausa.
      </p>
      <p className="small arena-only-touch">
        <b>Telefono:</b> trascina il pollice sinistro per muoverti, tieni premuto ⚔︎ per attaccare, gli altri tre pulsanti sono le mosse. La finale compare quando è carica. Tocca un ritratto
        in alto per cambiare eroe.
      </p>
      <p className="small">
        Quando a terra compare una zona rossa, spostati prima che si riempia.
      </p>
    </section>
  );
}

type FightProps = {
  assets: Assets;
  team: Member[];
  bossName: string;
  start: number;
  calm: boolean;
  onError: (message: string) => void;
  onAgain: () => void;
  onChoose: () => void;
  onExit: () => void;
};

function Fight({ assets, team, bossName, start, calm, onError, onAgain, onChoose, onExit }: FightProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const numbers = useRef<HTMLDivElement>(null);
  const game = useRef<ArenaGame | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [paused, setPaused] = useState(false);
  const over = hud?.phase === 'won' || hud?.phase === 'lost';
  // Il risultato arriva dopo un attimo: si vede l'esultanza e chi sta ancora premendo i tasti non tocca i pulsanti.
  const [result, setResult] = useState(false);
  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => setResult(true), 1800);
    return () => clearTimeout(timer);
  }, [over]);

  useEffect(() => {
    let g: ArenaGame;
    try {
      g = new ArenaGame({
        canvas: canvas.current!,
        numbers: numbers.current!,
        assets,
        team: team.map(({ hero, kit }) => ({ kit, stats: hero.stats })),
        start,
        seed: String(Date.now()),
        calm,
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
    const hide = () => document.hidden && setPaused(true);
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      g.dispose();
      game.current = null;
    };
    // La partita nasce una volta sola: per ricominciare cambia la chiave del componente.
  }, []);

  useEffect(() => {
    game.current?.setPaused(paused && !over);
  }, [paused, over]);

  const controls = () => game.current?.controls;
  const { kit } = team[hud?.active ?? start];
  const full = (hud?.charge ?? 0) >= 100;

  return (
    <main className="arena" id="main">
      <h1 className="sr-only">Arena</h1>
      <canvas
        ref={canvas}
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
        onContextMenu={(e) => e.preventDefault()}
      />
      <div ref={numbers} className="arena-numbers" aria-hidden="true" />
      <Stick onMove={(x, z) => game.current && (game.current.controls.stick = { x, z })} />

      {!hud && (
        <p className="arena-loading" role="status">
          La squadra sta arrivando…
        </p>
      )}
      {hud && (
        <>
          <div className="arena-top">
            <ul className="arena-team" aria-label="Squadra">
              {team.map(({ hero: h }, i) => {
                const s = hud.heroes[i];
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      className={`arena-hero${i === hud.active ? ' is-active' : ''}${s.dead ? ' is-dead' : ''}`}
                      disabled={s.dead}
                      onPointerDown={() => controls()?.pressSwap(i)}
                      aria-label={`${h.name}, vita ${s.hp} su ${s.max}${i === hud.active ? ', in campo' : ''}`}
                    >
                      <HeroAvatar hero={h} size="md" />
                      <span className="arena-key" aria-hidden="true">
                        {i + 1}
                      </span>
                      <Bar className="arena-hp" value={s.hp / s.max} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="arena-status" role="status">
              {hud.boss ? (
                <>
                  <b>{bossName}</b>
                  <Bar className="arena-boss" value={hud.boss.hp / hud.boss.max} />
                </>
              ) : hud.phase === 'pause' ? (
                <b>{hud.wave === WAVES.length ? `Arriva ${bossName}` : `Ondata ${hud.wave + 1}`}</b>
              ) : (
                hud.phase === 'fight' && (
                  <span>
                    Ondata {hud.wave + 1}/{WAVES.length} · {hud.enemies} {hud.enemies === 1 ? 'nemico' : 'nemici'}
                  </span>
                )
              )}
            </div>
            <button type="button" className="arena-pause" onClick={() => setPaused(true)} aria-label="Pausa">
              II
            </button>
          </div>

          <div className="arena-buttons">
            {full && (
              <button type="button" className="arena-btn arena-finisher" onPointerDown={() => controls()?.pressCast(3)}>
                <span aria-hidden="true">{kit.finisher.icon}</span>
                <span className="arena-btn-name">{kit.finisher.name}</span>
                <kbd>{KEYS[3]}</kbd>
              </button>
            )}
            {kit.moves.map((m, i) => {
              const left = hud.cooldowns[i];
              return (
                <button
                  type="button"
                  key={m.name}
                  className={`arena-btn arena-move arena-move-${i}${left > 0 ? ' is-waiting' : ''}`}
                  style={{ '--left': left / m.cooldown }}
                  onPointerDown={() => controls()?.pressCast(i as CastSlot)}
                  aria-label={`${m.name}${left > 0 ? `, pronta fra ${Math.ceil(left)} secondi` : ''}`}
                >
                  <span aria-hidden="true">{left > 0 ? Math.ceil(left) : m.icon}</span>
                  <span className="arena-btn-name">{m.name}</span>
                  <kbd>{KEYS[i]}</kbd>
                </button>
              );
            })}
            <button
              type="button"
              className="arena-btn arena-attack"
              aria-label="Attacca"
              style={{ '--charge': hud.charge / 100 }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                controls()?.pressAttack();
              }}
              onPointerUp={() => controls()?.releaseAttack()}
              onPointerCancel={() => controls()?.releaseAttack()}
            >
              <span aria-hidden="true">⚔︎</span>
              <kbd>Spazio</kbd>
            </button>
          </div>

          {(over ? result : paused) && (
            <div className="arena-veil">
              {/* Il focus va al riquadro e non a un pulsante, che Spazio (l'attacco) premerebbe per sbaglio. */}
              <section ref={focusPanel} tabIndex={-1} className="card arena-panel" role="dialog" aria-modal="true" aria-labelledby="arena-panel-title">
                <h2 id="arena-panel-title" className={hud.phase === 'won' ? 'is-win' : hud.phase === 'lost' ? 'is-loss' : undefined}>
                  {hud.phase === 'won' ? 'Arena ripulita!' : hud.phase === 'lost' ? 'Squadra a terra' : 'Pausa'}
                </h2>
                {over ? (
                  <p>
                    {hud.kos} nemici sconfitti in {clock(hud.time)}
                    {hud.phase === 'won' ? ` · ${hud.heroes.filter((h) => !h.dead).length} eroi ancora in piedi` : hud.boss ? ` · a ${bossName} restava il ${Math.ceil((hud.boss.hp / hud.boss.max) * 100)}% della vita` : ''}
                  </p>
                ) : (
                  <Help />
                )}
                <div className="actions">
                  {!over && (
                    <button type="button" className="btn btn-primary" onClick={() => setPaused(false)}>
                      Riprendi
                    </button>
                  )}
                  <button type="button" className={over ? 'btn btn-primary' : 'btn'} onClick={onAgain}>
                    Ricomincia
                  </button>
                  <button type="button" className="btn" onClick={onChoose}>
                    Cambia eroe iniziale
                  </button>
                  <button type="button" className="btn" onClick={onExit}>
                    Esci
                  </button>
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </main>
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

/** Raggio della levetta in pixel. */
const STICK = 52;

/** Levetta per il telefono: nasce dove si appoggia il pollice, nella metà sinistra dello schermo. */
function Stick({ onMove }: { onMove: (x: number, z: number) => void }) {
  const [origin, setOrigin] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const pointer = useRef<number | null>(null);
  const move = (e: TargetedPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointer.current || !origin) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    const n = Math.max(1, Math.hypot(dx, dy) / STICK);
    setOrigin({ ...origin, dx: dx / n, dy: dy / n });
    onMove(dx / n / STICK, dy / n / STICK);
  };
  const end = (e: TargetedPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    setOrigin(null);
    onMove(0, 0);
  };
  return (
    <div
      className="arena-stick"
      aria-hidden="true"
      onPointerDown={(e) => {
        if (pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setOrigin({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {origin ? (
        <span className="arena-stick-base" style={{ left: origin.x, top: origin.y }}>
          <span className="arena-stick-knob" style={{ transform: `translate(${origin.dx}px, ${origin.dy}px)` }} />
        </span>
      ) : (
        <span className="arena-stick-base is-idle">
          <span className="arena-stick-knob" />
        </span>
      )}
    </div>
  );
}
