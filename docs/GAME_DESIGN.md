# Perfect Alliance — game design e architettura

Riassunto operativo di come funziona il gioco e di come estenderlo. Le scelte rispetto alla specifica sono in [DECISIONS.md](DECISIONS.md).

## Ciclo di gioco

1. **Draft** — 5 round. A ogni round il motore estrae due condizioni (universo, fazione, origine, categoria di potere, allineamento, livello di potere, ruolo) e propone gli eroi che le soddisfano entrambe. Le condizioni compaiono con un'estrazione animata (i valori scorrono e si fermano uno dopo l'altro; un tocco o Invio la salta), poi arrivano le carte. Il giocatore tocca un eroe: nella squadra in alto (che resta visibile mentre si scorrono le carte) e nel pannello sotto la carta si illuminano i ruoli che può occupare (Tank, Assaltatore, Specialista, Stratega, Supporto; affinità minima 50), e un tocco su uno di questi lo mette in squadra. Le scelte sono definitive; un reroll per partita. In due round per partita, dal secondo in poi e uguali per lo stesso seed, le condizioni sono scelte fra quelle che rispetta un compagno di duo di chi è già in squadra, e la sua carta c'è sempre (D-086).
2. **Conferma** — scelta del capitano e assegnazione delle abilità speciali, una categoria di missioni per ogni eroe (D-087). Con l'arena accesa (`?dev`) da qui si va in missione: vedi «La missione dopo il draft».
3. **Simulazione** — 100 missioni in 9 categorie, ognuna con pesi propri su statistiche, utilità dei poteri e ruoli chiave. Ogni partita le pesca con il proprio seed da un archivio di 200, sempre nelle stesse quantità per categoria e fascia di difficoltà (`classic.missionDraw`, D-077): con lo stesso seed le missioni sono le stesse (Daily Challenge compresa), e le anteprime del draft usano quelle della partita.
4. **Risultati** — record, successi attesi, probabilità teorica del 100-0, MVP, categoria più debole, dettaglio riconciliato di ogni missione, obiettivi sbloccati ed eroi nuovi nell'album.
5. **Progressi** (D-078) — serie di giorni di fila con una Daily conclusa (conta il giorno del seed; resta viva fino alla fine del giorno dopo), obiettivi sbloccati una volta per sempre, album con un posto per ciascuno dei 337 eroi (le varianti contano come lo stesso eroe). Tutto nel salvataggio locale, in `src/application/progress.ts`.

## Punteggio di una missione

```
base            = clamp(50 + 2 × (Σ(stat × peso missione) − 50), 0, 100)      (specializzazione, D-077)
contributo eroe = base × (0,5 + 0,5 × affinità/100) × (1 se ruolo chiave, altrimenti 0,8)
Core            = contributi ordinati × 0,35 / 0,25 / 0,18 / 0,13 / 0,09
Copertura       = −7 + 12 × miglior (padronanza/100 × (0,5 + 0,5 × utilità))   (solo se la missione richiede poteri)
Capitano        = (CaptainFit − 60) × 0,1,   CaptainFit = 0,45 INT + 0,35 VOL + 0,20 COM
Sinergie        ∈ [−20, +20]   Passive ∈ [−10, +10]
Abilità         = clamp((contributo di chi la usa − 50) × 0,3, 0, 12)      (solo nelle missioni scelte, D-087)
Somma           = Core + Copertura + Capitano + Sinergie + Passive + Abilità
TeamScore       = clamp(65 + 2 × (Somma − 65), 0, 100)      (distacco, D-081)
p(successo)     = logistic((TeamScore − difficoltà − 10) / 3,5), limitata a [0,005; 0,9995]
successo        ⇔ roll < p      (roll deterministico da seed e missione)
```

Tutti i parametri sono in `src/domain/config.ts` (`DEFAULT_RULESET`, versionato). Fasce di difficoltà: facili 43–52 (30 a partita), medie 53–63 (40), difficili 64–74 (25), superboss 81–87 (5). Effetto sul bilanciamento in `docs/BALANCE_REPORT.md`: una squadra scelta a caso vince in media circa 51 missioni (nove su dieci fra 25 e 77), la strategia di riferimento circa 89 (fra 74 e 99), quella che sceglie apposta il peggio circa 13 (prima di D-081: 80 a caso e 92 ragionando). Quasi due eroi su tre hanno Magia 0: nelle missioni di magia quella statistica pesa 0,30–0,35 e non di più, altrimenti senza un mago non si vincono (D-082).

## Duo dinamici (D-086)

In `src/data/synergies.json`, l'elenco `duos` contiene le coppie di eroi legati (249), ognuna con il nome della mossa combinata e le due categorie di missioni in cui funziona. Un duo è attivo solo se ognuno dei due eroi è in uno dei suoi due ruoli migliori (`roles.duoBestRoles`, calcolati in `HeroDerived.duoRoles`): così ogni coppia può funzionare, ma non in qualunque posto. Attivo, vale +2 in ogni missione (regola `duo`) e altri +8 nelle categorie della mossa (regola `duo-move`).

Nel draft la carta dice con chi fa coppia, il nome e le categorie della mossa, oppure perché il duo è spento; il ruolo che lo fa funzionare ha il segno «duo». Le mosse compaiono fra le sinergie attive, nel dettaglio delle missioni e nella scheda dell'eroe con i rivali. In Hero IQ restano nascoste fino al risultato. L'offerta porta un compagno solo se il duo può ancora attivarsi, evita le condizioni sulle fazioni già in squadra (darebbero l'affiliazione a tutte le carte) e cerca un'offerta piena: chi pesca a caso prende il compagno una volta su otto.

## Abilità speciali (D-087)

Ogni variante ha un'abilità con un nome proprio (`specialName` in `src/data/heroes.json`). A squadra completa il giocatore assegna ogni eroe a una categoria di missioni diversa: l'abilità funziona solo lì, nelle 5 missioni più difficili che la partita ha in quella categoria (`specialMissions`). Vale fino a 12 punti e dipende dal contributo dell'eroe in quella missione, cioè da statistiche, affinità con il ruolo occupato e ruolo chiave: sotto 50 non vale niente. I parametri sono in `special` di `DEFAULT_RULESET`.

La conferma mostra per ogni categoria la potenza dell'eroe in tacche (media dei punti: meno di 1 nessuna, meno di 4 una, meno di 8 due, da 8 in su tre) e come andrebbero quelle missioni senza abilità: «quasi perse» sotto il 25% di probabilità media, «in bilico» fino all'80%, poi «quasi vinte» (`specialBoard`). Scegliere una categoria già presa scambia i due eroi (`setSpecial`). Finché ne manca una non si può simulare. Nel draft la carta mostra il nome dell'abilità e le due categorie in cui è più forte. Dopo la simulazione, i risultati dicono quante missioni sono state vinte solo grazie a ognuna: stesso tiro, senza i suoi punti (`specialReports`). In Hero IQ potenza, categorie forti e situazione restano nascoste.

## Racconto della simulazione (D-100)

Il risultato è già calcolato quando la schermata si apre: qui si rivela soltanto.

- **Quali momenti:** `runStory` (`src/application/story.ts`) sceglie al massimo `MAX_MOMENTS` missioni normali, più tutti i superboss. Ogni «senza X era persa» rifà il conto della missione senza quell'abilità, mossa o eroe e la confronta con lo stesso tiro: un test lo verifica con il motore. Per un nuovo tipo di momento: `StopKind`, la sua ricerca in `runStory` e l'etichetta in `STOP_LABELS`.
- **Ritmo:** tutte le durate sono in `PLAYBACK` (`src/ui/playback.ts`). `frameAt` dice che cosa si vede a un certo istante, `nextBreak` dove porta un tocco.
- **Superboss:** ognuno ha un emblema in `BossSigil.tsx`, per id della missione. Un superboss nuovo nell'archivio vuole il suo, altrimenti un test lo segnala.

## Arena 3D, prototipo (D-091…D-107)

Visibile solo con `?dev`. Si entra dalla home o dai risultati: combatte la squadra dell'ultima partita finita, ognuno nel ruolo avuto nel draft; senza una partita finita c'è `DEMO_TEAM`. Si sceglie una di otto missioni: portare cristalli a un portale, proteggere un tecnico, battere il boss, scappare dalla lava, conquistare zone, sabotare macchine, scortare uno scuolabus, trovare e battere dei bersagli. I campi sono sei: isole, stazione, tetti, vulcano, ponte e luna park; si gioca un eroe alla volta e gli altri quattro aspettano fuori, dove recuperano piano. Dai risultati si può anche affrontare un superboss della partita (la rivincita). Non tocca partite, record, Daily né progressi: nel salvataggio l'arena scrive solo le rivincite vinte (`duels`) e l'esito delle missioni dopo il draft (`fieldMissions`).

- **La missione dopo il draft** (D-104, `src/application/field.ts`): a squadra pronta `START_FIELD` porta nell'arena, poi `START_SIMULATION` fa le 100 missioni, identiche comunque sia andata. `fieldMissionFor` sceglie dal seed, evita il tipo della partita prima (non nella Daily) e i superboss già fra le 100; `KINDS` dice quanto spesso esce ogni tipo. Una missione nuova va in `FREE_MISSIONS` e in `KINDS`, oltre che in `missions.ts`. `ArenaScreen` ha tre modi (`Mode`): missioni a scelta, rivincita, dopo il draft.
- **Da dove vengono i valori** (`src/arena/kits.ts`): `arenaHero` prende un eroe qualsiasi e il suo ruolo. Attacco base dal ruolo, tre mosse dai poteri, finale dall'abilità speciale; `bodyFromStats` ricava vita, velocità e danni dalle statistiche 0–99, e l'affinità con il ruolo moltiplica vita e danni da 0,1 a 1,07. La finale si carica dando e subendo colpi.
- **Dai poteri alle mosse** (`moves.ts`): ogni potere ha un colore (`ELEMENTS`) e una lista di forme adatte (`RULES`) fra le 23 di `FORMS`; un eroe non ha mai due mosse della stessa forma e ha sempre almeno un attacco. Per cambiare la mossa di un potere si sposta il suo id in un'altra regola. Voltaria, Golem di Fonte e Lama Neon hanno le mosse scritte a mano (`HAND_MADE`).
- **Regole** (`world.ts`): `step(mondo, comandi)` avanza di 1/60 di secondo e lascia in `events` ciò che è successo (colpi, onde, cambi…). Nessuna grafica: stesso seed e stessi comandi danno lo stesso combattimento. Il boss annuncia ogni attacco pesante con una zona rossa a terra (`zones`), picchia fino al 60% in più quando ha poca vita e resiste ai poteri di energia.
- **Missioni** (`missions.ts`): titolo, testi, campo (`map`, da `maps.ts`) e tappe (`waves`: nemici, più `items` cristalli, `work` secondi di riparazione, `count` zone, macchine o bersagli, `hold` secondi per una zona); `more` sono i rinforzi, che arrivano finché la tappa non è finita. `CROWD` (`world.ts`) dice quanti nemici al massimo, `DOORS` da quali varchi arrivano.
- **Obiettivi** (`objectives.ts`, D-106): l'id della missione decide l'obiettivo (`goalFor`), e per ognuno ci sono come comincia una tappa (`startGoal`), quando è superata (`goalDone`), dove porta la freccia (`goalTarget`) e che cosa succede a ogni passo (`stepGoal`). I numeri sono in cima al file: `LAVA` e `SLIDE` per la fuga, `ZONE_RADIUS` per le zone, `MACHINE` per il sabotaggio, `RIDE` per la scorta, `QUARRY` per i bersagli. Frane e macchine sono nemici di tipo `object`: si colpiscono ma non si contano (`alive`). Scritte e barre in alto vengono da `task.ts`, ciò che si vede in campo da `goal-views.ts`. Un obiettivo nuovo vuole la sua voce in tutti e tre, i suoi posti in `maps.ts`, la missione in `missions.ts` e in `field.ts`, e deve far perdere chi resta fermo.
- **Rivincita** (`Rematches.tsx` in `src/ui/components/`, `foes.ts`, `foe-looks.ts`): i risultati elencano i superboss della partita, prima quelli persi; «Affronta» manda l'azione `START_DUEL`, che accetta solo quelli. Le missioni sono in `missions.ts` (`duel`, una per superboss, id della missione del catalogo): due ondate di servitori, poi il superboss, su uno dei tre campi senza cristalli né quadri. Chi vince passa da `winDuel` a `recordDuel` (`persistence.ts`), che tocca solo `duels`.
- **Superboss** (`foes.ts`, solo dati): vita, velocità, danni e un attacco speciale ciascuno. `plan` restituisce le zone rosse (`Blast`: cerchi, strisce, archi, anelli con il buco) con ritardi, danni e conseguenze (sonno, passo lento, mosse bloccate, pozze, uova); `tip` dice come schivarlo e compare mentre lo fa. Le regole che lo eseguono sono in `special` e `stepBlast` di `world.ts`. Un attacco nuovo deve potersi schivare camminando: un test lo fa provare a un giocatore che guarda solo le zone rosse. Un superboss nuovo del catalogo vuole la sua voce qui, il suo aspetto e quello del suo servitore in `FOE_LOOKS`; i capi sono il servitore con un `+` in fondo, più grande e bordato d'ambra.
- **Mestieri dei nemici** (D-105): `troops.ts` ha nome, consiglio, colore e i due di ogni superboss (`CREWS`); `crewOf` pesca quelli del Cartello Cromo dal seed. Le regole sono in `world.ts`: `CREW` (vita, passo, quanti insieme), `CREW_SHARE` (quanti per ondata), `SHOT`, `GUARD`, `BOMB`, `CURE`, `LEAP` e una funzione per mestiere (`aim`, `light`, `tend`, `leapOn`; lo scudo è in `hurt`). Il segno che li fa riconoscere è in `badges.ts`. Un mestiere nuovo vuole la sua voce in tutti e tre, un attacco annunciato a terra e un modo suo di batterlo; un test controlla che nessuno blocchi il combattimento.
- **Imprevisti** (D-105): `TWISTS` in `src/application/field.ts` ha nomi e testi, `TWIST` e `LIMIT` in `world.ts` i numeri. `twistFor` lo sceglie dal seed. Il mondo lo riceve da `createWorld` (`Extras`); per provarne uno: `play(…, { twist: 'swarm' })` in `tests/arena-bot.ts`. Nessun imprevisto deve rallentare l'eroe: un test lo controlla.
- **Punto debole:** `fearedOf` (`kits.ts`) confronta i poteri dell'eroe con `requiredPowerTags` della missione. Chi ne ha uno fa al superboss il 30% di danni in più (`EDGE`), solo a lui.
- **Campi** (`maps.ts`, solo dati): `floors` sono i pezzi di pavimento, dischi o rettangoli che si sovrappongono di un paio di metri dove ci si passa; gli ultimi `links` sono ponti, corridoi o passerelle. `blocks` e `walls` sono gli ostacoli, `entries` i varchi dei nemici; con `closed` intorno ci sono muri, altrimenti il vuoto. Fra due ostacoli, o fra un ostacolo e il bordo, o non ci si sta o ci passa anche il boss (due metri): i test in `arena-missions.test.ts` partono da ogni bordo e controllano che si torni alla partenza.
- **Muri e strade** (`terrain.ts`): `settle` tiene i corpi sul pavimento e fuori dagli ostacoli, `sight` dice se un colpo a distanza passa (lo fermano i muri e i `walls` più alti di `TALL`, non i `blocks` né il vuoto), `pathsOf(campo).toward(da, a)` dà la prossima svolta. Nemici, Zik e freccia a terra vanno sempre dove dice lui, mai in linea d'aria.
- **Volo** (`kits.ts`, `flight.ts`): vola chi ha uno dei poteri di `FLIGHTS`, che dice anche come. Per le regole il suo campo è `skyOf(campo)`: pavimenti allargati di `SKY.out` metri, se intorno c'è il vuoto, e solo gli ostacoli più alti di `SKY.over`. Quando è sul vuoto (`adrift`) i nemici gli tirano addosso: `HURL` in `world.ts`. La quota è solo grafica (`lift` in `stage.ts`); `flight.ts` cambia la posa, perché le animazioni sono fatte per stare a terra.
- **Compagni sullo sfondo** (`sideshow.ts`): leggono il mondo e non lo cambiano. Combattono sulle piattaforme `asides` di `maps.ts`, che stanno sul vuoto, più in basso del campo, almeno una per ogni eroe in panchina; il loro aspetto è in `scenery.ts`. Sul telefono e quando il dispositivo fatica sono alleggeriti (`lighten`).
- **Scenari** (`scenery.ts`, `scenery-prime.ts`, `scene-kit.ts`, `goals.ts`): i primi due hanno una funzione per campo (vulcano, ponte e luna park nel secondo) e disegnano ciò che sta fermo partendo dai dati, con gli attrezzi di `scene-kit.ts`; `fuse` unisce i pezzi fermi dello stesso materiale, così la scheda grafica disegna meno volte. `goals.ts` e `goal-views.ts` hanno portale, cristalli, quadri, gli oggetti degli altri obiettivi, il segno rosso su chi insegue chi va protetto e la freccia. Un oggetto alto si crea con `prop`: così si fa trasparente quando copre qualcuno (`uncover`). Un campo nuovo vuole la sua funzione e le sue luci (`LIGHTS`); la missione dice quale usa con `place`.
- **Potenziamenti** (`boons.ts`): dopo ogni tappa il mondo passa alla fase `choice`, ferma tutto e aspetta `input.pick`. `BOONS` ha i testi, il lato (attacco o difesa) e quante volte si può prendere; i numeri sono in `BOON` e gli effetti in `world.ts`. La terza carta migliora la mossa di un eroe (`improve`) e l'eroe stesso (`TRAINED`).
- **Comandi** (`controls.ts` tastiera, mouse e controller, `touch.ts` dita): quale tasto fa che cosa sta in `keys.ts`, di serie (`DEFAULTS`) e secondo le scelte del giocatore, che «Configura controller» (`PadSetup.tsx`) salva sul dispositivo in `perfect-alliance/controller`; una nuova azione va aggiunta ad `ACTIONS`. Un gamepad si legge a ogni fotogramma con `poll()`, anche in pausa. La levetta nasce sotto il pollice e gli va dietro oltre `LEASH`; `keep` la lascia quando il suo dito non è più sullo schermo. La classe `is-touch` sulla schermata sceglie i comandi a tocco. Lo zoom è tolto in tutto il gioco da `src/ui/zoom.ts`, `app.css` e `index.html`: un nuovo `touch-action` può essere solo `none`, `pan-y` o `pan-x pan-y`.
- **Difficoltà:** `waves` e `more` di ogni missione, `HARDER` (quanto crescono i nemici a ogni tappa), `CHIEF` e `BOSS`. Ogni colpo pesante deve avere la sua zona rossa (`zones`). Per misurarla ci sono i giocatori simulati di `tests/arena-bot.ts`: `novice` è chi è alle prime partite, `casual` un giocatore medio, `bot` uno bravo.
- **Scena** (`stage.ts`, `figures.ts`): disegna il mondo e trasforma gli eventi in effetti. La telecamera segue due molle smorzate (`Spring`): non assegnarle mai una posizione di colpo. Figure ed effetti si creano tutti in `prepare`, prima di cominciare, perché crearli durante il combattimento ferma l'immagine; lì si disegna una volta anche ciò che dalla partenza non si vede. Se la scheda grafica non tiene il passo si alleggeriscono i compagni sullo sfondo e poi scende la nitidezza. Con le animazioni ridotte la telecamera non vibra.
- **Modellino nella scheda** (`viewer.ts`, `HeroModel.tsx` in `src/ui/components/`): la figura dell'arena accanto alla storia dell'eroe, visibile dove `heroModel` di `features.ts` è acceso. C'è una sola tela per tutto il gioco, che passa da una scheda all'altra; `size` di `figures.ts` misura la figura per inquadrarla. Se la grafica 3D manca il riquadro sparisce.
- **Aspetto di un eroe** (`looks.ts`): una riga per eroe, `id m|f[:altezza] s:pelle parola:colori…`, con le parole di `parts.ts` (vestiti, teste, capelli, ali, oggetti…); i colori sono di tre cifre. `smile` e `grim` danno l'espressione del ritratto. Ogni eroe nuovo del catalogo vuole la sua riga, altrimenti un test lo segnala: si scrive guardando il ritratto (capelli, barba, vestito, colori, oggetti, espressione), non solo la sua descrizione, e poi si confrontano le due immagini. Un altro test controlla che capelli, cappucci e cappelli non coprano il viso. I personaggi non umani devono sembrare tali: testa, pelle o corpo diversi (`head:`, `golem`, `robot`, `blob`, `trunk`, `swarm`), non solo il colore. Costumi scritti a mano in `costume.ts`.
- **Grafica Cinema e Classica** (D-107): la scelta è in `graphics.ts`, che non carica Three.js perché lo usa anche la home. `Stage.setGraphics` cambia sulla stessa scena: `CinemaRig` in `cinema.ts` ha luci, cielo, foschia, pavimenti (`litFloor`) e una tavolozza per luogo (`PALETTES`); le missioni con un `sky` proprio ne ricavano la loro (`paletteOf`). Di che cosa è fatto ogni pezzo di costume lo dice `surfaces.ts`, parola per parola: una parola nuova di `looks.ts` senza voce lì è «plain». La telecamera è in `stage.ts`: `danger` decide quanto alzarsi. Ciò che può coprire l'eroe vuole un `Cover` (`cover` in `goal-views.ts`), e ogni segnale di gioco deve passare da `crisp`. La qualità ha cinque livelli (`LEVELS` in `stage.ts`), scelti da `pace.ts`: si cercano i 60 fotogrammi al secondo finché l'immagine resta nitida, oltre si scende solo per restare sopra i 30. La Classica deve restare uguale, pixel per pixel, a com'era prima di D-107.
- **Cinema 2.0** (D-108, D-109): è la grafica di partenza, in `src/arena/cinema2/`; com'è fatta e come si cambia un luogo è in [CINEMA_2.md](CINEMA_2.md). La Cinema di D-107 resta come riserva e per il confronto nel Graphics Lab. Le qualità e le voci a scelta sono in `graphics.ts`; `gear.ts` scarica ciò che serve. I segnali di gioco vanno sullo strato `SIGNALS`: lì li mette `stage.ts` da solo, se il materiale è senza luce. Una texture nuova va elencata fra quelle del luogo e in [RISORSE_GRAFICHE.md](RISORSE_GRAFICHE.md), con la licenza. Un campo nuovo senza il suo luogo in `cinema2/places/` si gioca con la Cinema 1.0.
- **Modelli:** `npm run arena:assets` rigenera `src/arena/assets/personaggi.glb` dagli originali in `modelli-3d/`, che restano sul computer dell'autore.
- **Provare dalla console** (solo con `npm run dev`): durante un combattimento `window.arena` è la partita in corso, per esempio `arena.world` o `arena.stage.stats()`.

## Struttura del codice

```
src/
  domain/        motore puro (nessuna dipendenza da Preact/DOM/storage)
    types.ts       contratti dati
    config.ts      ruleset versionato (formule, limiti, draft, missioni, rating)
    rng.ts         RNG deterministico a stream
    catalog.ts     indicizzazione del catalogo e valori derivati (tag, overall, CaptainFit)
    validation.ts  validazione completa del catalogo con messaggi leggibili
    matching.ts    fattibilità del roster (matching bipartito; indice di Hall per le verifiche in blocco)
    offers.ts      strategie di offerta ("come arrivano gli eroi")
    modes.ts       registro delle modalità
    draft.ts       stato della partita, scelte, reroll, capitano, abilità speciali
    synergies.ts   valutatori di sinergie e passive
    missions.ts    missioni della partita, pescate dall'archivio con il seed (D-077)
    simulation.ts  formule della sezione 7
    analytics.ts   record, successi attesi, MVP, rating
  application/   reducer della macchina a stati, salvataggi, selettori per la UI;
                 progress.ts: serie della Daily, album, obiettivi (elenco `ACHIEVEMENTS`); story.ts: i momenti della simulazione (D-100)
  data/          catalogo JSON (poteri generati dal master, eroi, missioni, sinergie, tassonomia);
                 compact.ts: formato per colonne del catalogo nel file del gioco (D-044)
  arena/         arena 3D (D-091…D-109), caricata solo quando si apre: moves.ts, kits.ts, boons.ts, foes.ts, troops.ts, missions.ts, maps.ts,
                 terrain.ts, objectives.ts, task.ts e world.ts sono le regole, senza grafica; looks.ts, foe-looks.ts, parts.ts, costume.ts, surfaces.ts, figures.ts, badges.ts e flight.ts l'aspetto dei personaggi;
                 scene-kit.ts, scenery.ts, scenery-prime.ts, goals.ts, goal-views.ts e sideshow.ts campi, obiettivi e compagni sullo sfondo; cinema.ts la Cinema 1.0; cinema2/ la Cinema 2.0 con i suoi luoghi; graphics.ts, GraphicsPanel.tsx e pace.ts la scelta della grafica e la qualità; lab.ts e GraphicsLab.tsx il Graphics Lab; stage.ts, controls.ts, keys.ts, touch.ts, game.ts, PadSetup.tsx e ArenaScreen.tsx scena,
                 comandi e schermata; viewer.ts il modellino nella scheda dell'eroe
  service-worker.js  uso senza connessione (modello di dist/sw.js, D-040)
  ui/            Preact: schermate, componenti, stili, testi
    features.ts    cosa vedono i giocatori (modalità, seed, statistiche avanzate) e sezione «In arrivo»
    portraits/, portraits-grandi/  ritratti degli eroi a 128 e 256 px (D-049, D-076)
    share-image.ts immagine da condividere dei risultati, disegnata su canvas (D-076)
    playback.ts    ritmo della simulazione (D-100)
scripts/         import del master Excel, validazione dati, benchmark di bilanciamento, generazione di sw.js,
                 catalogo alleggerito nella build (D-042, D-044)
tests/           test Vitest (D01–D08, S01–S12, V01–V06, P01–P03, reducer, RNG); ui-*.test.tsx: le schermate nel
                 browser simulato happy-dom, usate con tocchi e tasti come farebbe una persona (D-046)
```

## Come estendere senza toccare il motore

| Cosa | Come |
|---|---|
| **Poteri** | Aggiornare il master Excel e lanciare `npm run import:powers` (aggiornare i conteggi attesi in `src/data/powers.import.json`). Per farli contare nelle missioni, mappare i tag in `src/data/power-tags.json`. |
| **Eroi** | Aggiungere voci a `src/data/heroes.json` (statistiche 0–99, affinità 0–100, poteri con padronanza 1–100, passiva, nome dell'abilità speciale diverso da tutti gli altri). `npm run validate:data` segnala ogni errore. Varianti: stesso `characterId`, `id` diverso. |
| **Missioni** | Aggiungere/modificare `src/data/missions.json`, l'archivio da cui ogni partita pesca le sue missioni. I pesi di statistiche e utilità devono sommare 1 e la difficoltà deve stare in una fascia. Quante missioni una partita pesca per categoria e fascia lo dice `classic.missionDraw`; la validazione controlla che l'archivio ne abbia abbastanza in ogni casella. Una missione nuova in una casella già coperta aggiunge varietà senza cambiare la struttura delle partite. |
| **Sinergie** | Regole dichiarative in `src/data/synergies.json` (duo, rivali, combinazioni di tag). Un duo nuovo è una voce di `duos` con i due eroi, il nome della mossa e le categorie. Per un *nuovo tipo* di regola: aggiungere il caso a `SynergyRule` (types.ts) e un valutatore in `synergies.ts`. |
| **Modo di proporre gli eroi** | Implementare un `OfferStrategy` in `offers.ts` e registrarlo con `registerOfferStrategy`. |
| **Obiettivi** | Aggiungere una voce a `ACHIEVEMENTS` in `src/application/progress.ts`: `run` per una condizione su una partita (riepilogo e, appena conclusa, risultato completo), `goal` per un traguardo con avanzamento (partite, serie, album). Non cambiare gli ID esistenti, che sono nei salvataggi. All'apertura il gioco sblocca da solo quelli già raggiunti dalle partite dello storico. |
| **Modalità** | Aggiungere una voce a `GAME_MODES` (strategia di offerta, set di missioni, opzioni di presentazione). Per mostrarla ai giocatori aggiungerne l'ID a `PLAYER_FEATURES.modes` in `src/ui/features.ts`; finché non c'è compare in «In arrivo». |
| **Far uscire una funzione nascosta** | In `src/ui/features.ts`, `PLAYER_FEATURES`: aggiungere una modalità a `modes`, oppure passare a `true` `seeds`, `advancedStats`, `versionInfo`, `catalog` (pagina Catalogo) o `draftCardDetails` (pulsante «Dettagli» sulle carte del draft) o `arena` (prototipo 3D, che non compare in «In arrivo»). La voce sparisce da sola da «In arrivo». Con `?dev` nell'indirizzo si vede già tutto. |
| **Idee per il futuro** | Aggiungere o togliere voci da `ROADMAP_IDEAS` in `src/ui/features.ts` (finestra «In arrivo» della home). |
| **Parametri di bilanciamento** | Modificare `DEFAULT_RULESET` e aumentarne la `version`; rieseguire `npm run balance`. I record salvati sono separati per versione del ruleset. |
