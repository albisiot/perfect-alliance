/**
 * «Configura controller» (D-103): si preme un tasto per ogni azione e il gioco se lo ricorda su questo dispositivo.
 * Va bene per i controller che si presentano come tastiera, per i gamepad e per una tastiera vera. Fuori dall'ascolto,
 * premendo un tasto si accende la riga di ciò che fa.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Modal } from '../ui/components/Modal';
import { ACTIONS, ACTION_NAMES, actionOf, assign, gamepads, isPad, labelOf, padSignals, PRESSED, signalOf, signalsOf, type Action, type Keys } from './keys';

const GROUPS: { title: string; actions: readonly Action[] }[] = [
  { title: 'Movimento', actions: ACTIONS.slice(0, 4) },
  { title: 'Combattimento', actions: ACTIONS.slice(4, 9) },
  { title: 'Squadra', actions: ACTIONS.slice(9, 14) },
  { title: 'Partita', actions: ACTIONS.slice(14) },
];

/** In ascolto: di quale azione, e se dopo si passa alla successiva (`draft` raccoglie i tasti nuovi fino alla fine). */
type Listening = { action: Action; draft: Keys | null };

export function PadSetup({ keys, onChange, onClose }: { keys: Keys; onChange: (keys: Keys) => void; onClose: () => void }) {
  const [listening, setListening] = useState<Listening | null>(null);
  const [message, setMessage] = useState('');
  const [lit, setLit] = useState<readonly string[]>([]);
  const [pad, setPad] = useState(() => gamepads().length > 0);

  const listen = (next: Listening | null, text = '') => {
    setListening(next);
    setMessage(text);
    setLit([]);
  };
  /** Dopo un'azione, scelta o saltata: la prossima, oppure si salva e si torna all'elenco. */
  const advance = (action: Action, draft: Keys) => {
    const next = ACTIONS[ACTIONS.indexOf(action) + 1];
    if (next) return listen({ action: next, draft });
    onChange(draft);
    listen(null, 'Fatto. Prova i tasti: si accende la riga di quello che fanno.');
  };

  const onDown = (signal: string) => {
    if (!listening) return setLit((l) => (l.includes(signal) ? l : [...l, signal]));
    const { action, draft } = listening;
    const user = ACTIONS.find((a) => (draft ?? keys)[a] === signal);
    if (draft) {
      if (user) return setMessage(`«${labelOf(signal)}» è già ${ACTION_NAMES[user]}: premine un altro.`);
      return advance(action, assign(draft, action, signal));
    }
    onChange(assign(keys, action, signal));
    listen(null, user && user !== action ? `${ACTION_NAMES[action]}: ${labelOf(signal)}. Prima lo usava ${ACTION_NAMES[user]}, che ora va scelto di nuovo.` : `${ACTION_NAMES[action]}: ${labelOf(signal)}.`);
  };
  const onUp = (signal: string) => setLit((l) => l.filter((s) => s !== signal));

  // Gli ascolti si collegano una volta sola e trovano sempre le funzioni dell'ultimo disegno.
  const latest = useRef({ onDown, onUp, listening, keys });
  latest.current = { onDown, onUp, listening, keys };
  useEffect(() => {
    // Prima di tutti gli altri: qui i tasti non devono comandare anche la partita in pausa sotto la finestra.
    const down = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      const signal = signalOf(e);
      const { listening, keys, onDown } = latest.current;
      // In ascolto ogni tasto è una scelta. Nell'elenco si possono provare senza scorrere o chiudere la finestra; quelli
      // che nel gioco non fanno niente, Esc e Spazio o Invio su un pulsante restano a chi usa la tastiera.
      const chosen = !!signal && Object.values(keys).includes(signal);
      const trying = !!signal && signal !== 'Escape' && !!actionOf(keys, signal) && !(e.target instanceof HTMLButtonElement);
      if (listening || chosen || trying) e.preventDefault();
      if (signal && !e.repeat) onDown(signal);
    };
    const up = (e: KeyboardEvent) => latest.current.onUp(signalOf(e) ?? '');
    const blur = () => setLit([]);
    window.addEventListener('keydown', down, { capture: true });
    window.addEventListener('keyup', up, { capture: true });
    window.addEventListener('blur', blur);

    let before = new Set(pressed());
    let frame = requestAnimationFrame(function look() {
      frame = requestAnimationFrame(look);
      const now = new Set(pressed());
      // Quelli già premuti all'apertura non contano finché non si lasciano.
      for (const s of now) if (!before.has(s)) latest.current.onDown(s);
      for (const s of before) if (!now.has(s)) latest.current.onUp(s);
      before = now;
      setPad(gamepads().length > 0);
    });
    return () => {
      window.removeEventListener('keydown', down, { capture: true });
      window.removeEventListener('keyup', up, { capture: true });
      window.removeEventListener('blur', blur);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Il focus sta sul riquadro: su un pulsante, Spazio o Invio del controller lo premerebbero.
  const panel = useRef<HTMLElement>(null);
  useEffect(() => panel.current?.focus({ preventScroll: true }), [listening]);

  const active = new Set(lit.map((s) => actionOf(keys, s)));
  const step = listening?.draft ? ACTIONS.indexOf(listening.action) + 1 : 0;

  return (
    <Modal title="Configura controller" onClose={onClose} wide>
      {listening ? (
        <section key="listen" ref={panel} tabIndex={-1} className="pad-listen" aria-labelledby="pad-ask">
          {step > 0 && (
            <p className="small muted">
              {step} di {ACTIONS.length}
            </p>
          )}
          <p id="pad-ask" role="status">
            Premi il tasto per <b>{ACTION_NAMES[listening.action]}</b>
          </p>
          <p className="small notice-text" role="alert">
            {message}
          </p>
          <div className="actions">
            {listening.draft && (
              <button type="button" className="btn" onClick={() => advance(listening.action, listening.draft!)}>
                Salta
              </button>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => listen(null, listening.draft ? 'Annullato: restano i tasti di prima.' : '')}>
              Annulla
            </button>
          </div>
        </section>
      ) : (
        <section key="list" ref={panel} tabIndex={-1} className="pad-list" aria-label="Tasti">
          <p>
            Collega il controller nelle impostazioni Bluetooth del dispositivo, poi scegli un tasto per ogni azione: il gioco li ricorda.{' '}
            {pad ? <b>Gamepad collegato.</b> : 'Se ha una modalità tastiera (sugli 8BitDo è la K), su iPhone e iPad usa quella.'}
          </p>
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={() => listen({ action: ACTIONS[0], draft: {} })}>
              Imposta tutti i tasti
            </button>
            <button
              type="button"
              className="btn"
              disabled={!Object.keys(keys).length}
              onClick={() => {
                onChange({});
                listen(null, 'Rimessi i tasti di partenza.');
              }}
            >
              Rimetti quelli di partenza
            </button>
          </div>
          <p className="small notice-text" role="status">
            {message || 'Premi un tasto per vedere che cosa fa, o tocca una riga per cambiarla.'}
          </p>
          <div className="pad-groups">
            {GROUPS.map(({ title, actions }) => (
              <section key={title} aria-label={title}>
                <h3>{title}</h3>
                <ul>
                  {actions.map((a) => {
                    const names = signalsOf(keys, a).filter((s) => keys[a] || isPad(s) === pad);
                    return (
                      <li key={a}>
                        <button type="button" className={`pad-row${active.has(a) ? ' is-lit' : ''}${keys[a] ? ' is-own' : ''}`} onClick={() => listen({ action: a, draft: null })}>
                          <span>{ACTION_NAMES[a]}</span>
                          <span className="pad-keys">{names.length ? names.map((s) => <kbd key={s}>{labelOf(s)}</kbd>) : 'da scegliere'}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </section>
      )}
    </Modal>
  );
}

const pressed = () => [...padSignals()].filter(([, v]) => v >= PRESSED).map(([s]) => s);
