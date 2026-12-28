import { useEffect, useRef, useState } from 'preact/hooks';
import type { HeroVariant } from '../../domain/types';
import { useGame } from '../context';

/**
 * Modellino 3D dell'eroe, quello dell'arena (D-098). Grafica 3D e modelli si scaricano solo quando si apre una scheda;
 * se non arrivano o il dispositivo non ha la grafica 3D, la scheda resta com'era.
 */
export function HeroModel({ hero }: { hero: HeroVariant }) {
  const { reducedMotion } = useGame();
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    const closed = new AbortController();
    const { signal } = closed;
    import('../../arena/viewer')
      .then((m) => (signal.aborted ? undefined : m.showModel(host.current!, hero, reducedMotion, signal)))
      .then(
        () => signal.aborted || setStatus('ready'),
        () => signal.aborted || setStatus('failed'),
      );
    return () => closed.abort();
  }, [hero, reducedMotion]);
  if (status === 'failed') return null;
  return (
    <div className="hero-model" role="img" aria-label={`Modellino 3D di ${hero.name}`} aria-busy={status === 'loading'}>
      <div ref={host} />
      {status === 'loading' && <span className="small muted">Carico il modellino…</span>}
    </div>
  );
}
