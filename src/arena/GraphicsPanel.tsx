/**
 * Scelta della grafica dell'arena (D-109): la modalità e, per chi vuole, ogni voce da sola. La usano le impostazioni della
 * home, la pausa e il Graphics Lab. Niente three.js qui: la home non deve scaricarlo.
 */
import { GRAPHICS, GRAPHICS_NAMES, GRAPHICS_TIPS, isCinema2, OPTION_IDS, OPTIONS, type Graphics, type OptionId, type Options } from './graphics';

type Props = {
  graphics: Graphics;
  options: Options;
  onGraphics: (graphics: Graphics) => void;
  onOptions: (options: Options) => void;
  /** Modalità in più, solo nel Graphics Lab. */
  extra?: readonly Graphics[];
  /** Le voci singole già aperte. */
  open?: boolean;
};

export function GraphicsPanel({ graphics, options, onGraphics, onOptions, extra = [], open }: Props) {
  const forced = OPTION_IDS.filter((id) => options[id]).length;
  const change = (id: OptionId, value: string) => {
    const { [id]: _, ...rest } = options;
    onOptions(value ? { ...rest, [id]: value } : rest);
  };
  return (
    <section className="graphics-panel" aria-labelledby="graphics-title">
      <h3 id="graphics-title">Grafica</h3>
      <div className="graphics-modes" role="group" aria-label="Modalità grafica">
        {[...GRAPHICS, ...extra].map((g) => (
          <button key={g} type="button" className="btn btn-small" aria-pressed={g === graphics} onClick={() => onGraphics(g)}>
            {GRAPHICS_NAMES[g]}
          </button>
        ))}
      </div>
      <p className="small muted" role="status">
        {GRAPHICS_TIPS[graphics]}
      </p>
      {isCinema2(graphics) && (
        <details open={open}>
          <summary>Regola ogni voce{forced ? ` (${forced} ${forced === 1 ? 'cambiata' : 'cambiate'})` : ''}</summary>
          <div className="graphics-options">
            {OPTION_IDS.map((id) => (
              <label key={id}>
                <span>{OPTIONS[id].name}</span>
                <select value={options[id] ?? ''} onChange={(e) => change(id, e.currentTarget.value)}>
                  <option value="">{{ fps: 'Nessuno', meter: 'No' }[id as string] ?? 'Secondo la modalità'}</option>
                  {OPTIONS[id].choices.map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {forced > 0 && (
            <button type="button" className="btn btn-small" onClick={() => onOptions({})}>
              Torna alla modalità scelta
            </button>
          )}
        </details>
      )}
    </section>
  );
}
