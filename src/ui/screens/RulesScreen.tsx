import { useGame } from '../context';
import { FEATURES, visibleModes } from '../features';
import { name, signed } from '../format';
import { DIMENSION_LABELS, T } from '../strings';
import { duoDelta } from '../../domain/synergies';
import { DRAFT_DIMENSIONS, MISSION_TYPES } from '../../domain/types';
import { dailyMode } from '../../domain/modes';

const DAILY_ATTEMPTS = dailyMode('daily')?.dailyAttempts;

/** Spiegazione delle modalità nelle regole; per quelle non elencate si usa la descrizione del registro. */
const MODE_RULES: Record<string, string> = {
  classic: 'le regole qui sopra.',
  'hero-iq': 'statistiche, overall e anteprime sono nascosti durante il draft: conta la conoscenza dei personaggi.',
  daily:
    'la stessa partita per tutti, con il seed del giorno: cambia a mezzanotte UTC (l’1:00 in Italia, le 2:00 con l’ora legale).' +
    (DAILY_ATTEMPTS ? ` ${DAILY_ATTEMPTS} tentativi al giorno: un tentativo iniziato conta anche se lo abbandoni, e vale il risultato migliore.` : ''),
  pack: 'ogni round propone 5 eroi assegnabili senza condizioni.',
};

export function RulesScreen() {
  const { data, dispatch } = useGame();
  const rs = data.ruleset;
  const counts = rs.classic.missionCounts;
  const modes = visibleModes();
  return (
    <main className="screen rules prose" id="main">
      <header className="screen-header">
        <h1>{T.rules}</h1>
        <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'home' })}>
          {T.home}
        </button>
      </header>

      <section>
        <h2>Obiettivo</h2>
        <p>
          Costruisci una squadra di {rs.draft.rounds} supereroi, uno per ruolo (Tank, Assaltatore, Specialista, Stratega, Supporto), e affronta {rs.classic.missionCount} missioni. L'obiettivo è vincerle tutte:
          il <b>100-0</b>.
        </p>
      </section>

      <section>
        <h2>Il draft</h2>
        <ol>
          <li>A ogni round vengono estratte due condizioni (per esempio «Fazione: Guardiani» e «Origine: Mutazione»). Sono candidati solo gli eroi che le soddisfano entrambe.</li>
          <li>
            Tocca un eroe: i ruoli che può occupare si illuminano nella squadra in alto (e sotto la carta). Tocca un ruolo illuminato per sceglierlo. Ogni ruolo può essere occupato una sola volta e serve un'affinità di almeno{' '}
            {rs.roles.minAffinity}.
          </li>
          <li>Le scelte sono definitive. Una sola volta per partita puoi cambiare l'offerta del round.</li>
          <li>Il motore garantisce sempre che la squadra si possa completare: se un ruolo è bloccato te ne spiega il motivo.</li>
          <li>A draft concluso scegli il capitano, assegna le abilità speciali e avvia la simulazione.</li>
        </ol>
        <p className="small muted">Dimensioni delle condizioni: {DRAFT_DIMENSIONS.map((d) => DIMENSION_LABELS[d]).join(', ')}. La stessa identità (anche in varianti diverse) non può comparire due volte in squadra.</p>
      </section>

      <section>
        <h2>Duo dinamici</h2>
        <p>
          Alcuni eroi lavorano bene insieme: i duo sono {data.synergies.duos.length}. Se in squadra c'è già il compagno di un eroe, la sua carta lo dice, con il nome della <b>mossa combinata</b> e le due categorie di missioni in cui funziona. Nell'album, la scheda di ogni eroe che hai già schierato elenca i suoi compagni e i suoi rivali.
        </p>
        <ul>
          <li>
            Un duo funziona solo se ognuno dei due è in uno dei suoi {rs.roles.duoBestRoles} ruoli migliori. Allora vale {signed(duoDelta(data, 'duoBond'), 0)} in tutte le missioni e altri {signed(duoDelta(data, 'duoMove'), 0)} in quelle della sua mossa.
          </li>
          <li>
            Prendere il compagno non conviene sempre: guarda se quelle categorie servono alla squadra e se il suo ruolo migliore è ancora libero.
          </li>
          <li>
            In {rs.draft.duoRounds} round di ogni partita, dal secondo in poi, fra le carte c'è il compagno di un eroe che hai già scelto, se ne ha uno disponibile. Negli altri round può capitare per caso.
          </li>
          <li>Due rivali nella stessa squadra, invece, tolgono punti.</li>
        </ul>
      </section>

      <section>
        <h2>Abilità speciali</h2>
        <p>
          Ogni eroe ne ha una, con un nome suo. A squadra completa decidi in quale categoria di missioni la userà: funziona solo lì, nelle {rs.special.missions} missioni più difficili che la tua partita ha in quella categoria. Due eroi non possono scegliere la stessa.
        </p>
        <ul>
          <li>
            Le <b>tacche</b> dicono quanto è forte l'eroe in quella categoria, nel ruolo che occupa: da 0 a {signed(rs.special.max, 0)} punti in ogni missione. Con zero tacche l'abilità è sprecata.
          </li>
          <li>
            Sotto le tacche c'è come andrebbero quelle missioni senza abilità. Dove sono <b>in bilico</b> rende di più; dove sono quasi vinte aggiunge poco, dove sono quasi perse spesso non basta.
          </li>
          <li>Dopo la simulazione vedi quante missioni hai vinto grazie a ogni abilità.</li>
        </ul>
      </section>

      <section>
        <h2>Le missioni</h2>
        <p>
          Ogni partita pesca le sue {rs.classic.missionCount} missioni da un archivio di {data.missions.length}, sempre nelle stesse quantità per categoria e per difficoltà: {MISSION_TYPES.map((t) => `${name(data, 'missionTypes', t)} ${counts[t]}`).join(' · ')}. Difficoltà da{' '}
          {rs.classic.difficultyBands[0].min} a {rs.classic.difficultyBands[rs.classic.difficultyBands.length - 1].max}. Le anteprime del draft si riferiscono alle missioni della tua partita.
        </p>
        <p>Ogni missione pesa le statistiche in modo diverso, indica i ruoli chiave e, spesso, i tipi di potere utili.</p>
        <p>
          L'<b>overall</b> mostrato sulle carte è solo la media delle 12 statistiche ({rs.stats.min}–{rs.stats.max}): non è il punteggio delle missioni. Uno specialista con overall basso ma statistiche e poteri giusti può valere più di un eroe «forte in tutto» nelle missioni della sua specialità.
        </p>
      </section>

      <section>
        <h2>Come si calcola il punteggio</h2>
        <ol>
          <li>
            <b>Contributo individuale</b> = base × adattamento al ruolo ({rs.roleFit.base} + {rs.roleFit.affinityWeight} × affinità/100) × {rs.primaryFactor.primary} se il ruolo è chiave per la missione, altrimenti {rs.primaryFactor.secondary}. La{' '}
            <b>base</b> è la media delle statistiche (scala {rs.stats.min}–{rs.stats.max}) pesate dalla missione
            {rs.specialization.factor !== 1 && (
              <>
                , con la specializzazione: la distanza da {rs.specialization.pivot} conta {rs.specialization.factor.toLocaleString('it-IT')} volte (una media di 75 vale {Math.min(100, rs.specialization.pivot + rs.specialization.factor * (75 - rs.specialization.pivot))}, una di 40 vale{' '}
                {Math.max(0, rs.specialization.pivot + rs.specialization.factor * (40 - rs.specialization.pivot))}), sempre fra 0 e 100
              </>
            )}
            .
          </li>
          <li>
            <b>Nucleo</b>: i contributi ordinati dal più alto al più basso, pesati {rs.coreWeights.map((w) => `${Math.round(w * 100)}%`).join(' / ')}.
          </li>
          <li>
            <b>Copertura dei poteri</b>: se la missione richiede poteri specifici, conta il miglior potere pertinente della squadra (padronanza e utilità): da {rs.coverage.min} a {rs.coverage.min + rs.coverage.range} punti.
          </li>
          <li>
            <b>Capitano</b>: (attitudine al comando − {rs.captain.pivot}) × {rs.captain.factor}. L'attitudine combina Intelligenza 45%, Volontà 35%, Combattimento 20%.
          </li>
          <li>
            <b>Sinergie</b> (fazioni comuni, duo dinamici, poteri complementari, rivalità, conflitti morali, troppi leader, varietà di poteri): limite complessivo {rs.synergyCap.min}/+{rs.synergyCap.max}.
          </li>
          <li>
            <b>Passive</b> dei personaggi, attive solo nelle missioni pertinenti: limite {rs.passiveCap.min}/+{rs.passiveCap.max}.
          </li>
          <li>
            <b>Abilità speciale</b>, solo dove l'hai assegnata: (contributo dell'eroe − {rs.special.pivot}) × {rs.special.factor.toLocaleString('it-IT')}, da 0 a {signed(rs.special.max, 0)}.
          </li>
          {rs.amplification.factor !== 1 && (
            <li>
              <b>Distacco</b>: la distanza del punteggio da {rs.amplification.pivot} conta {rs.amplification.factor.toLocaleString('it-IT')} volte. Una squadra da {rs.amplification.pivot + 10} arriva a {rs.amplification.pivot + 10 * rs.amplification.factor}, una da {rs.amplification.pivot - 10} scende a {rs.amplification.pivot - 10 * rs.amplification.factor}: le scelte buone si staccano, quelle sbagliate si pagano.
            </li>
          )}
        </ol>
        <p>
          Il punteggio di squadra (0–100) viene confrontato con la difficoltà: probabilità = 1 / (1 + e<sup>−(punteggio − difficoltà {rs.probability.advantageBias < 0 ? '−' : '+'} {Math.abs(rs.probability.advantageBias).toLocaleString('it-IT')}) / {rs.probability.temperature.toLocaleString('it-IT')}</sup>), sempre tra {rs.probability.min * 100}% e {rs.probability.max * 100}%.
          {FEATURES.seeds && ' Il tiro di ogni missione dipende solo dal seed: con lo stesso seed e la stessa squadra il risultato è identico.'}
        </p>
      </section>

      <section>
        <h2>Risultati</h2>
        <p>
          Oltre al record vedi i <b>successi attesi</b> (somma delle probabilità), la probabilità teorica del 100-0, l'<b>MVP</b> (l'eroe la cui assenza farebbe perdere più successi attesi) e la categoria più debole. Rating per successi attesi:{' '}
          {rs.rating
            .filter((b) => Number.isFinite(b.minExpectedWins))
            .map((b) => `${b.grade} ≥ ${b.minExpectedWins}`)
            .join(', ')}
          , altrimenti D.
        </p>
      </section>

      {modes.length > 1 && (
        <section>
          <h2>Modalità</h2>
          <ul>
            {modes.map((m) => (
              <li key={m.id}>
                <b>{m.name}</b>
                {m.experimental && ' (sperimentale)'}: {MODE_RULES[m.id] ?? m.description}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Note</h2>
        <p className="small">
          Tutti i personaggi sono originali e fittizi. Il database dei 506 poteri deriva dal master dell'autore; i suoi esempi editoriali tratti da fumetti noti sono materiale di lavoro interno e non sono inclusi in questa versione. I dati restano nel browser (salvataggio locale), senza account né server.
        </p>
      </section>
    </main>
  );
}
