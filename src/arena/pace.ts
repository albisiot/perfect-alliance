/**
 * Quanto disegnare con la grafica Cinema (D-107). Parte dal livello migliore (0); se i fotogrammi arrivano in ritardo
 * scende di un livello alla volta, e dopo un po' che va liscio prova a risalire. I primi livelli cercano i 60 fotogrammi al
 * secondo; da `urgent` in poi si perde troppa nitidezza: ci si va solo per restare sopra i 30.
 */
const LATE = 0.021;
const SLOW = 0.03;
/** Tanti ritardi, al netto di quelli recuperati, fanno scendere di un livello: ne basta uno ogni otto fotogrammi puntuali. */
const PATIENCE = 20;
const RECOVER = 0.125;
/** Secondi lisci prima di provare a risalire, e quanto deve reggere il tentativo per essere riuscito. */
const CLIMB = { first: 12, most: 240, trial: 6 };

export class Pace {
  level = 0;
  /** Ritardi che fanno scendere, e ritardi che impediscono di risalire. */
  private late = 0;
  private rough = 0;
  private smooth = 0;
  private wait = CLIMB.first;
  /** Secondi passati dall'ultima risalita. */
  private since = Infinity;
  /** Durata media di un fotogramma al livello migliore e a quello di adesso. */
  private best = 0;
  private now = 0;
  private fixed = false;

  /** `start`: da che livello si comincia, se non dal migliore. */
  constructor(private readonly last: number, private readonly urgent: number, private readonly start = 0) {
    this.level = start;
  }

  /** Da chiamare a ogni fotogramma, lungo `dt` secondi. Dice se il livello è cambiato. */
  tick(dt: number): boolean {
    // Una pausa lunga è la pagina che torna in primo piano, non la scheda grafica.
    if (this.fixed || dt <= 0 || dt > 0.25) return false;
    this.now = this.now ? this.now + (dt - this.now) * 0.08 : dt;
    this.since += dt;
    // Si scende solo se serve a ciò che il livello sotto promette; si risale solo da un livello che mantiene la sua.
    this.late = Math.max(0, this.late + (dt > this.goal(this.level + 1) ? 1 : -RECOVER));
    this.rough = Math.max(0, this.rough + (dt > this.goal(this.level) ? 1 : -RECOVER));
    this.smooth = this.rough > 4 ? 0 : this.smooth + dt;
    if (this.late >= PATIENCE) return this.down();
    if (!this.level || this.smooth < this.wait) return false;
    this.move(-1);
    this.since = 0;
    return true;
  }

  private goal(level: number) {
    return level < this.urgent ? LATE : SLOW;
  }

  private down(): boolean {
    this.late = 0;
    if (this.level <= this.start) this.best = this.now;
    if (this.level === this.last) {
      // Disegnare molto meno non è servito: il limite è altrove, per esempio il risparmio energetico di un telefono.
      this.fixed = true;
      if (this.now < this.best * 0.92) return false;
      this.level = this.start;
      return true;
    }
    // Il livello appena riprovato non regge: la prossima volta si aspetta il doppio.
    if (this.since < CLIMB.trial) this.wait = Math.min(CLIMB.most, this.wait * 2);
    this.move(1);
    return true;
  }

  private move(by: 1 | -1) {
    this.level += by;
    this.late = this.rough = this.smooth = this.now = 0;
  }
}
