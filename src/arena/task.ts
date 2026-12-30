/** Che cosa manca per superare la tappa, detto in poche parole per lo schermo (D-106). Le regole sono in `objectives.ts`. */
import { MISSIONS } from './missions';
import { alongRoad, threatened } from './objectives';
import { activeHero, carried, type World } from './world';

export type Task = {
  /** A che punto si è, accanto al numero della tappa. */
  count: string | null;
  /** Che cosa fare adesso; `alarm`: è urgente. */
  hint: string;
  alarm: boolean;
  /** Barre: la vita di chi va protetto e quanto manca a un lavoro. */
  gauges: { name: string; value: number; work: boolean }[];
  /** Chi andava protetto non ce l'ha fatta. */
  lost: boolean;
};

export function taskOf(w: World): Task | null {
  const { goal } = w;
  const mission = MISSIONS[w.mission];
  const wave = mission.waves[w.wave];
  const say = (hint: string, more: Partial<Task> = {}): Task => ({ count: null, hint, alarm: false, gauges: [], lost: false, ...more });
  switch (goal.kind) {
    case 'deliver':
      return say(carried(w) ? 'Portalo al portale' : 'Raccogli un cristallo', { count: `Cristalli ${goal.items.filter((i) => i.state === 'done').length}/${goal.items.length}` });
    case 'protect': {
      const alarm = threatened(w);
      const { name } = mission.ward!;
      return say(alarm ? `Allontana i nemici da ${name}!` : `${name} ripara il quadro`, {
        alarm, lost: goal.ward.hp === 0,
        gauges: [{ name: 'Vita', value: goal.ward.hp / goal.ward.maxHp, work: false }, { name: 'Quadro', value: Math.min(1, goal.work / wave.work!), work: true }],
      });
    }
    case 'escape': {
      const slide = goal.slide && !goal.slide.dead ? goal.slide : null;
      const near = alongRoad(w.map, activeHero(w).pos) - goal.front < 4.5;
      return say(near ? 'La lava ti raggiunge: corri avanti!' : slide ? 'Abbatti la frana che sbarra la strada' : 'Via libera: corri al rifugio', {
        alarm: near, gauges: slide ? [{ name: 'Frana', value: slide.hp / slide.maxHp, work: false }] : [],
      });
    }
    case 'capture': {
      const hold = wave.hold!;
      const here = activeHero(w).pos;
      const zone = goal.zones.filter((z) => z.held < hold).sort((a, b) => Math.hypot(a.pos.x - here.x, a.pos.z - here.z) - Math.hypot(b.pos.x - here.x, b.pos.z - here.z))[0];
      return say(goal.contested ? 'Caccia i nemici fuori dal cerchio!' : 'Resta nel cerchio finché non è pieno', {
        count: `Zone ${goal.zones.filter((z) => z.held >= hold).length}/${goal.zones.length}`, alarm: goal.contested, gauges: zone ? [{ name: 'Zona', value: zone.held / hold, work: true }] : [],
      });
    }
    case 'sabotage': {
      const about = goal.machines.some((m) => m.hp === 0 && !m.dead);
      return say(about ? 'Sta per esplodere: allontanati!' : 'Colpisci le macchine segnate', { count: `Macchine ${goal.machines.filter((m) => m.hp === 0).length}/${goal.machines.length}`, alarm: about });
    }
    case 'escort':
      return say({ go: 'Lo scuolabus avanza: resta vicino', blocked: 'Strada bloccata: caccia i nemici!', wait: 'Torna vicino allo scuolabus' }[goal.state], {
        alarm: goal.state === 'blocked', lost: goal.ward.hp === 0, gauges: [{ name: 'Scuolabus', value: goal.ward.hp / goal.ward.maxHp, work: false }],
      });
    case 'hunt': {
      const left = goal.marks.filter((m) => !m.dead);
      const running = left.some((m) => m.quarry?.den);
      return say(running ? 'Un cavaliere scappa: inseguilo!' : 'Segui la freccia e batti i cavalieri segnati', { count: `Cavalieri ${goal.marks.length - left.length}/${goal.marks.length}`, alarm: running });
    }
    default:
      return null;
  }
}
