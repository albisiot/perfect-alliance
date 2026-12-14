import { STAT_KEYS, type Stats } from '../../domain/types';
import { STAT_LABELS, T } from '../strings';

export function StatBars({ stats, max, hidden }: { stats: Stats; max: number; hidden?: boolean }) {
  return (
    <dl className="stat-bars">
      {STAT_KEYS.map((k) => (
        <div className="stat-row" key={k}>
          <dt title={STAT_LABELS[k].name}>{STAT_LABELS[k].short}</dt>
          <dd>
            {hidden ? (
              <span className="stat-hidden" aria-label={T.hiddenStat}>
                ?
              </span>
            ) : (
              <>
                <span className="bar" aria-hidden="true">
                  <span className="bar-fill" style={{ width: `${(stats[k] / max) * 100}%` }} />
                </span>
                <span className="stat-value">{stats[k]}</span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
