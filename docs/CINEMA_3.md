# Cinema 3.0 – Character Evolution

Terzo passo della grafica dell'arena (D-110), dopo [CINEMA_2.md](CINEMA_2.md): i personaggi. Qui c'è come sono fatti e come si cambiano; a che punto è ogni personaggio sta in [CINEMA_3_AVANZAMENTO.md](CINEMA_3_AVANZAMENTO.md).

## Prima

Misure del 2 gennaio 2027, prima di cominciare. Le foto sono in [cinema-3/prima-piloti.jpg](cinema-3/prima-piloti.jpg).

- Due corpi, maschile e femminile, che sono manichini da animazione con le giunture a vista. Il volto è liscio: occhi, sopracciglia e bocca sono pezzetti appoggiati sopra. I costumi sono colori sulle parti del corpo più forme semplici.
- 340 eroi, ognuno descritto da una riga di parole in `looks.ts` già confrontata con il ritratto (D-099), più 6 figure scritte a mano, gli sgherri e i superboss di `foe-looks.ts`.
- Scheletro di 53 ossa più 6 aggiunte (capelli, mantello, coda, ali, oggetti che girano), 21 animazioni fatte di sole rotazioni e dello spostamento del bacino.

| Pilota | Triangoli | Punti |
|---|---|---|
| Voltaria | 18.888 | 19.946 |
| Golem di Fonte | 2.288 | 6.816 |
| Lama Neon | 15.884 | 11.638 |
| Barbagianni | 15.166 | 12.635 |
| Lucerna | 18.992 | 19.909 |

Ogni personaggio è una chiamata di disegno, più quella dell'ombra. I tempi di un fotogramma nei sei luoghi sono quelli finali di Cinema 2.0, in `CINEMA_2.md`.

## Come si procede

Non si disegnano 340 modelli separati: peserebbero centinaia di megabyte e non si potrebbero correggere. Blender prepara una **libreria di pezzi** (corpi, volti, capelli, abiti, teste di creature, oggetti); il gioco scarica solo i pezzi che servono e **monta** il personaggio seguendo la sua ricetta, sempre uguale.

1. `scripts/personaggi/*.py`, eseguiti da Blender, modellano i pezzi.
2. `scripts/personaggi-impacca.ts` prepara i livelli di dettaglio e scrive i file della libreria.
3. `src/arena/cinema3/` monta i personaggi nel browser.

Corpi e volti partono dal corpo base di MakeHuman (CC0), che ha dita, palpebre e centinaia di deformazioni, e ha ossa con gli stessi nomi di quelle del gioco: le animazioni restano quelle.

### Comandi

| Comando | Che cosa fa |
|---|---|
| `npm run personaggi:genera` | rimodella tutto con Blender e impacchetta; con un nome (`-- capelli`) rifà solo quello |
| `npm run personaggi:impacca` | impacchetta ciò che è già modellato (`-- giacca` o `-- testa-*` solo alcuni pezzi) |
| `python scripts/personaggi/trame.py` | ridisegna le trame dei materiali (servono numpy e Pillow) |

I modelli di partenza stanno in `modelli-3d/cinema3/`, fuori dal repository; quelli del gioco in `src/arena/assets/p3/`.

### Il corpo

Una sola superficie di 27.316 triangoli (12.292, 4.370 e 1.364 negli altri livelli di dettaglio), con 246 deformazioni: sesso, muscoli, peso, età, origine e circa cento parametri con nome italiano, da `spalle` a `nasoGobba` (elenco in `scripts/personaggi/corpo.py`). È un manichino: petto, inguine e schiena sono lisci in ogni corporatura.

- **Resta modellato a braccia a mezz'altezza.** La differenza rispetto alla posa a T delle animazioni sta nelle matrici delle ossa (`skeleton.ts`), così spalle e ascelle hanno la forma giusta dove servono di più.
- **Le torsioni si distribuiscono.** Accanto a braccia, avambracci e cosce c'è un osso che segue solo la piega: la superficie passa dall'uno all'altro lungo l'arto e i gomiti non si strozzano.
- **Pelle, viso e tute si dipingono.** La scheda grafica li dipinge una volta per personaggio (`paint.ts`), su due pagine: corpo e testa. Le forme sono descritte in metri sul corpo neutro, quindi una cucitura cade al posto giusto su ogni corporatura. Ogni strato ha forma, disegno, materiale, rilievo e bordino.
- **I pezzi seguono il corpo.** Ogni punto di un vestito ricorda a quali tre punti della pelle è attaccato: cambiando corporatura, il vestito cambia taglia da solo.

### Le corporature

Quattordici tipi in `corpi.ts`, ognuno per uomini, donne e figure né l'uno né l'altra: atletico, velocista, muscoloso, massiccio, gigante, snello, marziale, corazzato, acrobata, guerriero, androide, creatura, robusto, minuto. Un tipo decide muscoli, peso, slancio, statura e proporzioni; il personaggio ne corregge i particolari per nome. Hitbox, velocità e portata non leggono questi valori.

### I pezzi

Ogni personaggio è un corpo dipinto più un elenco di pezzi. I nomi dei file sono `<famiglia>-<nome>.glb`.

| Script | Pezzi | Che cosa contiene |
|---|---|---|
| `capelli.py` | `capelli-*`, `barba-*` | 44 acconciature a ciocche, 11 barbe |
| `vestiti.py` | `veste-*` | giacche, cappotti, tuniche, pantaloni, stivali, guanti, cinture, mantelli, sciarpe, borse: tessuto cucito sul corpo, i mantelli sono caduti davvero con il simulatore di Blender |
| `armature.py` | `arma-*`, `copri-*`, `volto-*` | corazze a strati, spallacci, schinieri, propulsori; elmi e cappelli; occhiali, visori, maschere |
| `teste.py` | `testa-*` | 45 teste non umane: bestie, macchine, pietre, piante |
| `natura.py` | `corpo-*`, `sparsi-*` | corpi che sostituiscono la pelle (massi, macchina, corteccia, cristalli, sciame, palla) e cose seminate sopra (piume, foglie, muschio, cristalli, spine, cavi…) |
| `ornamenti.py` | `orna-*` | corna, antenne, tentacoli, pinne, creste, aureole, placche ossee: ciò che toglie l'aria umana a un volto umano |
| `oggetti.py` | `mano-*`, `mani-*`, `ali-*`, `coda-*`, `orbita-*` | armi e attrezzi nel pugno, artigli e pugni speciali, ali, code, oggetti che girano intorno |
| `boss.py` | `boss-*`, `testa-*`, `arma-*`, `coda-idra`, `corpo-nervi`, `orbita-occhi`, `orbita-pianeti` | i dieci superboss e le teste dei loro servi |

Ogni pezzo segue la pelle che ha sotto: se la corporatura cambia, il vestito cambia con lei. Le parti coperte del corpo non si disegnano.

### L'aspetto di ogni personaggio

Si cerca in quest'ordine (`specOf` in `scheda.ts`):

1. una prova salvata dall'editor su quel dispositivo (solo nel Character Lab);
2. un file `src/arena/cinema3/schede/<id>.json`, esportato dall'editor;
3. la riga di parole di `looks.ts`, la stessa di Cinema 2.0, letta dal «sarto» (`parole.ts`) e corretta dalla riga scritta guardando il ritratto in `ritratti.ts`.

Il risultato è una scheda (`spec.ts`): corpo, viso, disegni sulla pelle, elenco di pezzi con colori e materiali. Dipende solo dall'ID, quindi è uguale in ogni partita. Non contiene né tocca statistiche o poteri.

Parole di `ritratti.ts`, separate da spazi: `corpo:muscoloso`, `volto:duro`, `eta:.6`, `origine:africa`, `pelle:c98f6c`, `capelli:corti,543`, `barba:corta,543`, `ombra:.4` (barba di un giorno), `forma:spalle=.3,pancia=.4`, `umore:sorriso=.5`, `occhi:iride,luce,tipo`, `efelidi:.6`, `labbra:a33,.5`, `trucco:.6,546`, `+pezzo:colore/materiale/luce,…` per aggiungere o rifare un pezzo, `-pezzo` per toglierlo, `~disegno:colore` per cicatrici, circuiti e rune.

Altre parole, quando quelle sopra non bastano:

- `-parola` toglie una parola della riga di `looks.ts`; `=parola:colori` ne aggiunge o sostituisce una (`-coat =jacket:1c2430,2a3444`).
- `scelta:nome=numero,…` fissa ciò che altrimenti esce a caso ma sempre uguale: taglio della tuta (`taglio=6` è liscia, senza pannelli), `collo`, `cinta`, `gin` (ginocchiere), `giacca` (0 tecnica, 1 tessuto, 2 cuoio), `aperta`, `felpa`, `cappotto`, `chiuso`, `veste`.
- `scelta:completo=0…2` è la stoffa dell'abito elegante (panno, tessuto, satinato); `forma:pancione=.6` una pancia vera, più grande di `pancia`.
- `+testa-…` prende il posto della testa umana, `+corpo-…` del corpo (tranne `corpo-palla`, che è un busto tondo sopra un corpo vestito, e `corpo-braccia`).
- `occhio:iride,luce` per l'occhio destro diverso dall'altro; `ciglia:spessore,altezza,inclinazione` per le sopracciglia.
- un disegno per intero, in JSON e senza spazi, dipinto sopra la tuta: `{"y":[1.25,1.5],"shape":"scollo","s":[1.3,0.9],"color":"e6f1fa","matter":"kevlar","relief":1.2,"edge":[0.004,"163763"]}`. I campi sono quelli di `Layer` in `paint.ts`: `y` e `arm` in metri, forma, trama, colore, materiale, rilievo in millimetri, bordo. Il collo finisce a 1,5: più in alto si dipinge il mento.

### Nemici e boss

Stanno in `scripts/personaggi/boss.py` (qui i nomi dei pezzi si scrivono con il prefisso: `npm run personaggi:genera -- boss.py testa-idra`). Le righe sono in fondo a `ritratti.ts`; grandezza, colore del bordo e posa restano quelli di `foe-looks.ts`, così il gioco non cambia.

| Boss | Che cosa lo fa riconoscere | Il suo servo |
| --- | --- | --- |
| Tiranno | elmo a secchio con le corna, fornace nel petto, spallacci a cupola con le punte | automa: lo stesso elmo, senza corna |
| Regina degli Incubi | un occhio solo, incoronato, e altri sette che le girano intorno | ombra: cappuccio vuoto con tre occhi |
| Sovrano | teschio con corna enormi e criniera di fuoco, ali, pelle di roccia e lava | demone |
| Idra | tre colli che si muovono da soli, pancia a scudi, coda grossa | rettile: un collo solo |
| Eclissi | disco nero con la corona di raggi, pianeti in orbita, niente gambe | frammento di cristallo |
| Matrona | testa da mantide, addome pieno di uova, quattro zampe in più, falci | larva |
| Re Spettrale | corona altissima sul cappuccio vuoto, costole, falce, nebbia | spettro: teschio e coda di fumo |
| Colosso | spalle di cemento con i tondini, testa liscia con una crepa accesa | maceria |
| Mente Prima | cervello con un occhio solo su un fascio di nervi | servo: un cervello piccolo sopra una tuta |
| Tessitore | quadrante d'orologio, clessidra nel petto, sei zampe da ragno | ingranaggio |

Il mestiere di ogni nemico (tiratore, scudiere, guaritore…) si legge come prima dal segno di `badges.ts`, che non è cambiato. I capi (`automa+`, …) sono la stessa figura, più grande e con il bordo d'oro.

`scelta:brache=0` toglie i calzoncini che si mettono da soli a chi è senza vestiti: serve alle creature.

### Movimenti secondari

Mantelli, falde, sciarpe, capelli lunghi, code, colli dell'Idra, nervi e ciò che pende da una mano o da una cintura hanno ossa loro (`catene` nei pezzi) e si muovono con `src/arena/cinema3/springs.ts`: ogni punta è un peso con una molla, frenata dall'aria. Accelerare, frenare, saltare, cadere, volare e girarsi si vedono da soli, perché si guarda solo di quanto si è mossa la figura.

- **Comportamento** (`KIND`): rigidezza, aria, freno interno, peso, vento, angolo massimo, quanto pende dal corpo. Una parte nuova sceglie uno dei comportamenti scritti lì: `mantello`, `falda`, `sciarpa`, `capelli`, `coda`, `molla`, `pendolo` (cerca sempre la verticale: lanterna, rete, mazza a catena, borsa, chiavi), `collo`, `addome`, `nervo`. `ala`, `insetto` e `orbita` girano senza molla.
- **Corpo**: `LIMBS` sono undici tratti (busto, spalle, cosce, polpacci, braccia) che le parti mobili non attraversano. Nella posa di partenza non spingono mai.
- **Vento**: `AIR`, uguale per tutti; lo mette la scena.
- **Quanto** (`liveliness`): 2 tutto, 1 senza il corpo di mezzo, 0 ferme. Dal terzo livello di dettaglio si passa a 1, al quarto a 0.
- Negli script: `appeso(...)` in `stoffa.py` e `pende=` in `oggetti.py` danno un osso che dondola a un oggetto.

Costano meno di un decimo di millisecondo per personaggio sul computer di prova.

### In partita

Con una delle qualità Cinema 2.0 l'arena usa i personaggi nuovi; **Personaggi: di prima** nelle impostazioni grafiche riporta quelli di Cinema 2.0, e Classica e Cinema 1.0 usano sempre i loro. Anche la scheda dell'eroe mostra il modello nuovo, con la stessa regola. Se qualcosa non si scarica o non si monta, si gioca con le figure di prima.

- **Chi serve** (`cast.ts`): squadra, boss, capi, servitori e personaggi della missione. Si scaricano solo i loro pezzi, e comincia già la schermata della missione; la schermata principale e il draft non scaricano nulla. I personaggi già montati restano pronti per la partita dopo (16, 9 sui telefoni), i meno recenti se ne vanno.
- **Disegni**: pelle, tute e volti si dipingono sulla scheda grafica una volta sola, mentre si prepara il luogo (`paint.ts`). Ogni motivo ha un programma suo e si preparano solo quelli richiesti. Su Windows si scrive un'immagine per volta: con quattro insieme il browser rifà i programmi al primo disegno e ferma tutto per secondi.
- **Livello di dettaglio**: lo decide quanto è alto il personaggio sullo schermo (`STEPS`), con un margine perché non vada avanti e indietro. Chi è in campo ne riceve di più; gli altri passano al secondo livello solo da molto vicino, tranne in qualità ultra. La qualità del dispositivo abbassa tutte le soglie.
- **Mantelli e capelli** (impostazione): completi, semplici, fermi. Il quarto livello di dettaglio li ferma comunque.
- **Chi è fuori dall'inquadratura** non si disegna; le copie dello stesso personaggio hanno in comune forme e disegni.

| Livello | Uso | Triangoli tipici | Dal decimo al novantesimo su cento | Richiesti |
|---|---|---|---|---|
| 0 | Character Lab, primi piani | 65.000 | 47.000–82.000 | 40.000–70.000 |
| 1 | eroe in campo | 26.000 | 20.000–37.000 | 15.000–30.000 |
| 2 | compagni, nemici, boss | 8.200 | 6.600–10.800 | 5.000–12.000 |
| 3 | lontani | 2.000 | 1.700–2.800 | 1.000–4.000 |

Il più pesante è la Matrona (119.000, 58.000, 17.000, 4.200): otto zampe, ali, addome e falci.

Tempo di un fotogramma in millisecondi, aspettando ogni volta che la scheda grafica finisca, sul portatile di prova (scheda integrata) a 1600×900 in qualità alta, con il bot che gioca la stessa partita:

| Luogo | Personaggi di prima | Cinema 3.0 | Personaggi in scena |
|---|---|---|---|
| Isole del Rift | 45,4 | 48,0 | 19 |
| Tetto di Eclipse | 39,8 | 44,3 | 21 |
| Vulcano | 55,3 | 57,6 | 15 |
| Ponte ghiacciato | 50,5 | 51,5 | 12 |
| Luna park | 45,8 | 45,5 | 10 |
| Astronave | 41,6 | 44,5 | 17 |
| Telefono emulato, qualità media | 22,5 | 23,2 | 14 |
| Telefono emulato, qualità bassa | 15,2 | 15,3 | 14 |

Aspettare la scheda grafica a ogni fotogramma allunga i tempi: servono a confrontare, non dicono i fotogrammi al secondo. La qualità automatica resta quella che tiene fluido il gioco.

- **Preparazione**: la prima partita aspetta circa 8 secondi invece di 4,5; dalla seconda 3–5. Memoria grafica dei personaggi: 170–195 MB in qualità alta, 54 MB sui telefoni.
- **Cambi di eroe**: trenta secondi cambiando eroe ogni secondo e mezzo, nessuno scatto e nessun programma preparato a metà partita.
- **Dopo la partita** non restano forme né texture in memoria (otto partite di fila, quattro squadre diverse).

## Character Lab

Con `?dev`: home → **Graphics Lab** → **Personaggi**. Fuori dalle partite, non tocca salvataggi né progressi.

- **Elenco**: ricerca per nome; filtri per ruolo, identità (eroi, eroi con più versioni, nemici, boss), variante, corporatura, stato. Il pallino dice lo stato: verde verificato, giallo da rivedere, azzurro su misura, grigio automatico.
- **Confronto**: ritratto, modello di Cinema 2.0, modello di Cinema 3.0, con la stessa luce e la stessa animazione.
- **Camera**: si trascina per girare, con Maiusc o il tasto destro per salire e scendere, rotella o due dita per lo zoom; viste pronte di fronte, tre quarti, lato, spalle, volto, come in gioco.
- **Luce e materiali**: studio o uno dei sei luoghi; sfondo; materiali finali o una sola componente; reticolo; scheletro; livello di dettaglio.
- **Animazione**: tutte quelle del gioco, velocità, pausa, volo per chi vola, espressioni.
- **Misure**: triangoli, vertici, ossa, materiali, chiamate di disegno, peso dei file, memoria, tempo di montaggio, fotogrammi al secondo.
- **Salva immagine** ed **Esporta GLB** (modello con scheletro e mappe, per Blender o altri programmi).

### Editor

**Modifica aspetto** apre corpo, volto, capelli e barba, costume e accessori, tuta e disegni, luce. `Ctrl+Z` annulla, `Ctrl+Maiusc+Z` ripristina. **Salva su questo dispositivo** tiene la prova nel browser; **Torna all'originale** la scarta.

Per portare una modifica nel gioco: **Esporta JSON**, mettere il file in `src/arena/cinema3/schede/` con il nome `<id>.json`, lanciare `npx vitest run tests/arena-cinema3.test.ts` e `npm run personaggi:registro`.

### Registro

`npm run personaggi:registro` scrive [CINEMA_3_REGISTRO.md](CINEMA_3_REGISTRO.md): corpo, volto, costume, accessori, materiali, stato e problemi di ogni personaggio. Chi è stato controllato davvero si segna in `registro.ts`.
