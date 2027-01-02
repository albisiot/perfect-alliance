# Perfect Alliance · Hero Draft — Crisis 100

Gioco web di **draft strategico di supereroi**: in cinque estrazioni componi una squadra di cinque personaggi originali, uno per ruolo, e affronti **100 missioni** simulate. Ogni round propone due condizioni (fazione, origine, universo, categoria di potere…) e solo gli eroi che le rispettano entrambe. L'obiettivo è il 100-0.

**Gioca:** https://albisiot.github.io/perfect-alliance/

- 337 personaggi originali (340 varianti) in 25 fazioni (più gli Indipendenti) e 4 universi, 506 superpoteri dal master database, 200 missioni in 9 categorie: ogni partita ne pesca 100, sempre con le stesse quantità per categoria e difficoltà.
- Motore matematico trasparente: ogni missione mostra contributi, copertura dei poteri, capitano, sinergie, passive, abilità speciali, probabilità e tiro.
- Partite riproducibili tramite seed; modalità Classic, Hero IQ, Daily Challenge e *Pacchetto casuale* (sperimentale).
- Daily Challenge: ogni giorno la stessa partita per tutti, 5 tentativi, vale il migliore. In home c'è il risultato di oggi, nello storico il record di ogni giorno, e il testo da condividere dice di quale giorno è la sfida.
- Per ora i giocatori vedono una versione semplificata: Classic e Daily Challenge, senza seed né Catalogo, senza «Dettagli» sulle carte del draft e con le statistiche avanzate in una sezione chiusa. Le altre funzioni sono pronte e si attivano da `src/ui/features.ts`; aggiungendo `?dev` all'indirizzo si vede tutto, compreso il prototipo dell'arena 3D in cui si comanda di persona la squadra scelta nel draft, in otto missioni su sei campi, con la grafica Cinema 2.0 in quattro qualità e i personaggi di Cinema 3.0, o la Classica (D-091…D-110), il Graphics Lab con il Character Lab per provarle, e il modellino 3D nella scheda di ogni eroe (D-098). La home elenca ciò che è nascosto o in programma nella finestra «In arrivo», che si apre dalla barra in basso.
- Risultati illustrati: l'MVP in evidenza con il suo ritratto e la squadra con i cinque ritratti grandi. Si possono condividere come immagine (cartolina 1080×1350 con record, voto, MVP e squadra) dal pannello di condivisione del telefono, o scaricarla dal computer; il testo da copiare resta.
- Progressi: la serie di giorni di fila nella Daily (in home, nella scheda della sfida), 19 obiettivi da sbloccare (da «Prima alleanza» al 100-0, alle serie di 30 giorni e all'album completo) e l'album dei 337 eroi, che si riempie con quelli schierati. I risultati dicono cosa ha sbloccato la partita; tutto si vede nella pagina «Progressi» della home.
- Funziona interamente nel browser, senza account né server; salvataggio locale.
- Funziona anche senza connessione: dopo la prima apertura con la rete il gioco resta salvato sul dispositivo (service worker), anche quando è aperto dall'icona sulla schermata Home.

## Requisiti

Node.js 22.12 o successivo (testato con Node 24) e npm.

## Comandi

```bash
npm install            # dipendenze
npm run dev            # server di sviluppo su http://localhost:5173
npm test               # test automatici (Vitest), anche delle schermate in un browser simulato
npm run typecheck      # controllo dei tipi
npm run build          # validazione dati + typecheck + build di produzione in dist/
npm run preview        # serve la build di produzione in locale
npm run validate:data  # valida il catalogo (aggiungere -- --verbose per i poteri senza tag)
npm run import:powers  # rigenera src/data/powers.json dal master Excel
npm run arena:assets   # rigenera corpi e animazioni dell'arena 3D dagli originali in modelli-3d/
npm run personaggi:genera    # rimodella i personaggi di Cinema 3.0 con Blender e li prepara per il gioco
npm run personaggi:registro  # aggiorna docs/CINEMA_3_REGISTRO.md
npm run balance        # benchmark di bilanciamento (10.000 draft per strategia, 2.000 per Worst) → docs/BALANCE_REPORT.md
```

## Dati e master dei poteri

`src/data/powers.json` è **generato** dal file `Hero_Draft_Master_Database_Superpoteri.xlsx` (foglio *Database poteri*), che resta nella cartella locale dell'autore e non è pubblicato nel repository. Per aggiornare i poteri:

1. copiare il master aggiornato nella radice del progetto;
2. aggiornare `expectedCount` / `dataVersion` in `src/data/powers.import.json` se il numero di poteri è cambiato;
3. `npm run import:powers`, poi `npm run validate:data` e `npm test`.

L'import si blocca con l'elenco degli errori per riga se il master contiene ID duplicati, riferimenti mancanti, utilità fuori scala o categorie sconosciute. Gli esempi editoriali Marvel/DC del master non vengono inclusi nel catalogo pubblicato.

## Documentazione

- [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) — regole, formule, struttura del codice e come estendere eroi, poteri, missioni, sinergie, modalità.
- [docs/DECISIONS.md](docs/DECISIONS.md) — decisioni prese rispetto alla specifica (scala 0–99, strategie di offerta, sinergie…).
- [docs/CINEMA_2.md](docs/CINEMA_2.md) — la grafica Cinema 2.0 dell'arena: com'è fatta, misure, prove, Graphics Lab.
- [docs/CINEMA_3.md](docs/CINEMA_3.md) — i personaggi di Cinema 3.0: come sono fatti, Character Lab, misure, prove, confronti prima e dopo; lo stato di ognuno è in [CINEMA_3_REGISTRO.md](docs/CINEMA_3_REGISTRO.md).
- [docs/RISORSE_GRAFICHE.md](docs/RISORSE_GRAFICHE.md) — fonti e licenze delle texture e del corpo umano.
- [docs/BALANCE_REPORT.md](docs/BALANCE_REPORT.md) — risultati del benchmark e target raggiunti/non raggiunti.

## Pubblicazione

Ogni push su `main` esegue test e build e pubblica `dist/` su GitHub Pages (`.github/workflows/deploy.yml`).

La build genera anche `dist/sw.js`, il service worker per l'uso offline, da `src/service-worker.js` (plugin in `scripts/lib/service-worker-plugin.ts`): la versione è l'impronta dei file pubblicati, quindi a ogni pubblicazione i giocatori ricevono la nuova versione da soli. Il gioco è diviso in due file JavaScript, catalogo e codice del gioco (interfaccia in Preact): a un aggiornamento il service worker riscarica solo quelli cambiati e copia gli altri dalla versione già salvata; alla prima apertura riprende dalla cache del browser quelli che la pagina ha appena scaricato, invece di scaricarli una seconda volta. Nel file del catalogo i poteri non hanno i campi di sola documentazione del master (`origin`, `evidence`, `source`, `notes`), che restano in `src/data/powers.json`, e i dati sono scritti per colonne (formato in `src/data/compact.ts`), che il gioco riporta alla forma originale all'avvio (plugin in `scripts/lib/catalog-bundle-plugin.ts`). I file JSON in `src/data/` restano quelli da modificare. I ritratti grandi (`assets/grandi/`) e l'arena 3D (`assets/arena/`) sono l'eccezione: non si scaricano alla prima apertura, ma solo quando il gioco li usa; da lì restano salvati, anche nelle versioni successive. In sviluppo (`npm run dev`) il service worker non viene registrato; `npm run preview` lo registra su localhost.

## Contenuti

Tutti i personaggi, le missioni e i testi del gioco sono originali e fittizi. I ritratti sono illustrazioni originali generate con IA per tutti i 337 personaggi (vedi `docs/RITRATTI.md`). Se un ritratto manca, l'eroe usa le iniziali su colore.

Corpi base e animazioni dell'arena 3D vengono da *Universal Animation Library* 1 e 2 di [Quaternius](https://quaternius.com), licenza CC0 (pubblico dominio); costumi, colori ed effetti sono originali. Il corpo umano di Cinema 3.0 viene dai dati CC0 di [MakeHuman](https://github.com/makehumancommunity/mpfb2); capelli, abiti, armature, creature e oggetti sono modellati dal progetto.
