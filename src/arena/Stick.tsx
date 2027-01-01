/** La levetta sullo schermo e quando mostrarla: servono all'arena e al Graphics Lab. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Controls } from './controls';
import { bindTouches, STICK, touchFirst } from './touch';

/** Comandi a tocco: subito su telefoni e tablet, altrove dal primo tocco. Una volta comparsi non spariscono più. */
export function useTouch() {
  const [touch, setTouch] = useState(touchFirst);
  useEffect(() => {
    if (touch) return;
    const on = () => setTouch(true);
    window.addEventListener('touchstart', on, { passive: true });
    return () => window.removeEventListener('touchstart', on);
  }, [touch]);
  return touch;
}

/** Levetta per il telefono: nasce dove si appoggia il pollice, nella metà sinistra dello schermo, e lo segue. */
export function Stick({ controls }: { controls: Controls }) {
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
