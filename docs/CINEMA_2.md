# Cinema 2.0

Aggiornamento della grafica dell'arena chiesto dall'autore il 2027-01-01 (D-108 e seguenti). Cambia solo ciò che si vede: regole, missioni, collisioni, comandi e salvataggi restano quelli di prima. I modelli degli eroi saranno l'oggetto di Cinema 3.0.

Questo documento spiega com'è fatto. Le fonti delle texture sono in [RISORSE_GRAFICHE.md](RISORSE_GRAFICHE.md).

## Punto di partenza (Cinema 1.0, D-107)

Sistemi trovati: `scenery.ts` e `scenery-prime.ts` costruiscono i campi con forme semplici e colori uniformi; `cinema.ts` ci mette sopra sole, ombre, cielo sfumato, foschia e pavimenti che riflettono; `stage.ts` disegna personaggi ed effetti e sceglie fra cinque livelli di nitidezza con `pace.ts`; `surfaces.ts` dice quanto sono ruvidi i costumi. Non ci sono texture fotografiche, mappe normali, post-processing, vegetazione animata né acqua.

Misure su questo computer (Intel UHD Graphics integrata, Chromium, tempo di un fotogramma intero con la scheda grafica svuotata ogni volta; partita vera dopo 17 secondi di combattimento). È una scheda debole: vale come «portatile meno potente».

| Missione | Luogo | 1280×720 | 1920×1080 | Chiamate di disegno | Triangoli |
|---|---|---|---|---|---|
| boss | Eclipse | 18,0 ms | 17,0 ms | 55 | 259 mila |
| deliver | Rift | 17,8 ms | 18,1 ms | 98 | 439 mila |
| escape | Vulcano | 14,2 ms | 25,0 ms | 97 | 421 mila |
| escort | Ponte | 15,3 ms | 19,0 ms | 72 | 241 mila |
| capture | Luna park | 15,4 ms | 18,0 ms | 52 | 202 mila |
| protect | Astronave | 16,0 ms | 18,4 ms | 72 | 347 mila |

Peso dell'arena prima: 2,0 MB (codice 3D e personaggi), scaricati solo entrando nell'arena.

## Com'è fatto

Tutto sta in `src/arena/cinema2/`. Una scena (`Stage`) ha un aspetto solo: Classica, Cinema 1.0 o Cinema 2.0. Cambiando aspetto a metà partita si rifà la scena, non la partita. Classica e Cinema 1.0 passano dal codice di prima e danno le stesse immagini, pixel per pixel.

```
game.ts ──► gear.ts ──► scarica rig.ts, il luogo della missione e le sue texture
              │              (se non ci riesce: Cinema 1.0, e la partita va avanti)
              ▼
stage.ts ──► rig.ts ──► places/<luogo>.ts ──► workshop.ts   pezzi uniti per zona e per trasparenza
                   │                     ├──► floor.ts      pavimenti
                   │                     ├──► green.ts, water.ts, air.ts, glow.ts, bulbs.ts, traffic.ts
                   │                     └──► shapes.ts, machines.ts, vehicles.ts, props.ts
                   ├──► light.ts, sky.ts    luce, foschia e cielo comuni a tutti i materiali
                   └──► post.ts             dall'immagine calcolata a quella che si vede
```

| File | Che cosa fa |
|---|---|
| `materials.ts` | Libreria dei materiali: 32 voci (cemento, asfalto, acciaio, verniciato, arrugginito, vetro, legno, roccia, terreno, erba, sabbia, neve, ghiaccio, crosta di lava, plastica, gomma, tecnologica, energia…). Ogni nome dice texture, metri coperti, metallo, ruvidità, tinta. Oggetti di materiali diversi stanno nella stessa superficie: il materiale è scritto nei vertici. |
| `textures.ts` | Le texture del luogo in due pile di immagini (`DataArrayTexture`), colore e superficie, con mipmap e filtro anisotropico. |
| `light.ts` | Sole con ombre, luce opposta, luce del cielo e del suolo, luce riflessa da lampade e neon (una mappa vista dall'alto), lampi dei colpi, foschia con la quota. Formule fisiche GGX. |
| `sky.ts` | Sole o luna, banchi di nuvole, stelle, nebulose, aurore: tutto calcolato. |
| `post.ts` | Bagliore, ombre negli angoli, raggi di sole, aria calda, sfocatura di movimento, profondità di campo, curva ACES, colori per luogo, vignettatura, bordi puliti. Ogni passaggio si accende da solo. |
| `workshop.ts` | L'officina: chi costruisce un luogo posa i pezzi uno per uno; alla fine si semplificano, si uniscono per zona e si ordinano da vicino a lontano. |
| `floor.ts` | Due materiali che si mescolano seguendo i loro rilievi, più segni dipinti, bagnato, ghiaccio e righe di luce. |
| `green.ts` | Erba, fiori, chiome, edera: migliaia di ciuffi con una chiamata, piegati dal vento e dai piedi dell'eroe. |
| `water.ts` | Lava, acqua e cascate. |
| `air.ts` | Neve, cenere, scintille, polline, foglie, coriandoli, fumo, vapore, nuvole, fuochi d'artificio, polvere sotto i passi. |
| `glow.ts` | Insegne, schermi, ologrammi, campi di forza, facciate con le stanze dietro le finestre. |
| `bulbs.ts`, `traffic.ts` | Lampadine che si rincorrono; macchine volanti, auto, navi. |
| `props.ts` | Gli oggetti delle missioni. Dove stanno lo decidono sempre `goals.ts` e `goal-views.ts`. |

Ciò che si muove lo calcola la scheda grafica a partire dall'ora: la CPU aggiorna una manciata di valori a fotogramma.

### Scelte tecniche

- **I segnali di gioco non passano dal post-processing.** Zone rosse, cerchi, frecce e numeri si disegnano dopo, su uno strato a parte (`SIGNALS`): niente sfocature, foschia o cambi di colore.
- **Materiale proprio invece di `MeshStandardMaterial` per i luoghi.** Le formule sono le stesse, ma una lampada sola, la luce riflessa già calcolata e un solo programma per quasi tutto costano molto meno. Gli eroi usano `MeshStandardMaterial`, come prima.
- **Riflessi.** Il luogo è ripreso una volta all'inizio e vale come ambiente; ad alta e ultra ciò che è liscio cerca il riflesso vero nel fotogramma di prima.
- **Rilievo.** Le mappe normali bastano a questa distanza; lo spostamento dei vertici è nella geometria, calcolato una volta (rocce, pareti, cumuli di neve).
- **Profondità di campo** solo quando la partita è finita; **sfocatura di movimento** spenta di serie, si accende dalle opzioni.
- **Ombre di contatto** sotto i personaggi, e ombre negli angoli calcolate sullo schermo ad alta e ultra.

### Qualità

| | Ultra | Alta | Media | Bassa |
|---|---|---|---|---|
| Risoluzione | 100% | 100% | 85% | 70% |
| Milioni di pixel al massimo | 8,5 | 3,7 | 2,1 | 1,2 |
| Texture | 1024 | 1024 | 512 | 512 |
| Ombre | 2048 | 1024 | 1024, un fotogramma sì e uno no | 512, un fotogramma sì e uno no |
| Dettagli minuti fino a | 70 m | 44 m | 30 m | 20 m |
| Vegetazione / particelle | 100% / 100% | 75% / 80% | 45% / 55% | 18% / 25% |
| Ombre negli angoli, raggi | sì | sì | no | no |
| Riflessi | completi | completi | semplici | semplici |
| Fumo, foschia bassa, aria calda | sì | sì | sì | no |
| Bagliore | sì | sì | sì | sì |

**Automatica** parte da un gradino scelto dal nome della scheda grafica e poi segue i fotogrammi veri: sette gradini (`LADDER` in `graphics.ts`), dall'alta al 48% della risoluzione. Sopra il quinto cerca i 60 fotogrammi, da lì in giù scende solo per restare sopra i 30. Il gradino trovato vale anche per la partita dopo.

### Aggiungere o cambiare un luogo

Un luogo è una funzione `build` che posa i pezzi e restituisce cielo, luci e ciò che si muove (`Scenery` in `rig.ts`), con l'elenco delle texture che usa. Una texture usata e non elencata dà subito un errore con il suo nome. Ciò che può coprire l'eroe va posato dentro `w.hide(cover, …)`. Nessun luogo decide collisioni o percorsi: quelli stanno in `maps.ts` e restano uguali per tutte le grafiche.

## I sei luoghi

Le immagini prima e dopo, con la stessa inquadratura, sono in [cinema-2](cinema-2/): [tutti insieme](cinema-2/tutti.jpg), [Rift](cinema-2/isole.jpg), [Eclipse](cinema-2/eclipse.jpg), [Vulcano](cinema-2/vulcano.jpg), [Ponte](cinema-2/ponte.jpg), [Astronave](cinema-2/astronave.jpg), [Luna park](cinema-2/lunapark.jpg).

| Luogo | Momenti della giornata | Che cosa c'è di nuovo |
|---|---|---|
| Rift | giorno, tramonto, notte | isole a strati con radici e cascate nel vuoto, prato al vento, ponti di assi irregolari con corde intrecciate, tempio in rovina, continente spezzato all'orizzonte, portali e cristalli |
| Eclipse | crepuscolo, eclissi, notte fonda | città di grattacieli con stanze dietro le finestre, insegne e ologrammi inventati, pozzanghere, condotti, traffico nell'aria e in strada, dirigibile |
| Vulcano | cielo di cenere, tramonto di fuoco, notte | lava che scorre con la crosta, cascate di magma, basalto a canne, cono in eruzione, aria che trema, osservatorio e tracce di una spedizione |
| Ponte | bufera all'ora blu, alba gelida, notte polare | asfalto rattoppato, segnaletica consumata, neve e ghiaccio, auto e scuolabus dettagliati, cavi e torri, fiume con le lastre, rompighiaccio, funivia |
| Astronave | orbita, allarme, lato in ombra, nave madre | pavimenti modulari, muri a pannelli, portelli, schermi, reattore, serra, scafo fino all'orizzonte, pianeti, flotta |
| Luna park | crepuscolo, tramonto d'oro, notte di festa | giostra con i cavallucci, ruota, montagne russe, calcinculo, nave dei pirati, bancarelle, migliaia di lampadine, fontane, fuochi d'artificio |

Nelle rivincite e nella caccia di notte il luogo prende i colori del superboss.

## Graphics Lab

Si apre dalla home con `?dev` («Graphics Lab»). È un combattimento vero in cui si può cambiare tutto, e non tocca salvataggi né progressi; anche la grafica scelta lì resta lì.

- **Luogo e missione, eroe:** tutti quelli dell'arena.
- **Nemici** sì o no, **eroe sempre pronto** (non perde vita, mosse subito pronte), **ferma il tempo**.
- **Telecamera libera:** si trascina per guardarsi intorno, `W A S D` per muoversi, `Q` ed `E` per scendere e salire.
- **Grafica:** le sei modalità più la Cinema 1.0, e ogni voce una per una. «Confronta 1.0 e 2.0» mette le due immagini una accanto all'altra dalla stessa inquadratura.
- **Luce:** momento della giornata, sole, ambiente, esposizione, foschia, effetti atmosferici.
- **Misure:** fotogrammi, chiamate di disegno, triangoli, forme, texture, programmi, memoria stimata.
- `H` nasconde i comandi, `P` salva una schermata.

## Misure

Stesso computer di prima (portatile con Intel UHD Graphics integrata, Chromium). Partita vera dopo 15 secondi di combattimento, fotogrammi al secondo effettivi con il limite dello schermo a 60.

**1280×720**

| Luogo | Cinema 1.0 | Bassa | Media | Alta | Ultra |
|---|---|---|---|---|---|
| Rift | 60 | 60 | 54 | 31 | 28 |
| Eclipse | 60 | 60 | 60 | 39 | 39 |
| Vulcano | 60 | 60 | 51 | 28 | 27 |
| Ponte | 60 | 60 | 51 | 28 | 27 |
| Astronave | 60 | 60 | 60 | 39 | 39 |
| Luna park | 60 | 59 | 58 | 33 | 31 |

**1920×1080**

| Luogo | Cinema 1.0 | Automatica | Alta |
|---|---|---|---|
| Rift | 60 | 49 | 17 |
| Eclipse | 60 | 57 | 19 |
| Vulcano | 60 | 43 | 14 |
| Ponte | 60 | 44 | 15 |
| Astronave | 60 | 57 | 19 |
| Luna park | 59 | 51 | 17 |

Alta e ultra sono pensate per computer con una scheda grafica vera: su questo portatile l'Automatica sceglie la bassa.

**Quanto si disegna e quanto costa un fotogramma** (tempo intero, CPU e scheda grafica una dopo l'altra; in partita lavorano insieme, quindi i fotogrammi sono di più). 1280×720.

| Luogo | 1.0: ms, chiamate, triangoli | Bassa | Alta |
|---|---|---|---|
| Rift | 15,0 · 102 · 449 mila | 22,7 · 151 · 672 mila | 36,7 · 188 · 1107 mila |
| Eclipse | 12,1 · 53 · 253 mila | 19,5 · 84 · 443 mila | 28,2 · 97 · 575 mila |
| Vulcano | 15,7 · 99 · 431 mila | 19,3 · 128 · 645 mila | 40,0 · 167 · 1203 mila |
| Ponte | 17,7 · 79 · 287 mila | 30,3 · 113 · 546 mila | 37,1 · 140 · 937 mila |
| Astronave | 15,7 · 72 · 357 mila | 20,1 · 121 · 539 mila | 29,3 · 162 · 718 mila |
| Luna park | 16,8 · 56 · 190 mila | 17,2 · 126 · 450 mila | 33,9 · 168 · 737 mila |

Da una prova all'altra questi tempi cambiano anche del 30%.

- **Apertura di una partita:** 1,4–3,0 secondi a bassa e 2,0–3,8 ad alta, contro 0,8–2,4 della 1.0. L'attesa sta dietro alla scritta di caricamento; durante il combattimento non si prepara più nulla.
- **Memoria sulla scheda grafica** (stimata): a bassa e media 55–80 MB di texture più 13–46 MB di immagini di lavoro; ad alta, 1600×900, 145–212 MB più 97.
- **Memoria nel tempo:** diciotto partite aperte e chiuse in tutti i luoghi, 25 MB di JavaScript alla fine come all'inizio; 80 secondi di partita continua, texture e programmi fermi e forme fra 178 e 194.

**Da scaricare**

| | Prima | Dopo |
|---|---|---|
| Codice del menu e del draft, compresso | 73 KB | 75 KB, nessuna texture |
| Classica o Cinema 1.0 | 1,3 MB | 1,3 MB |
| Primo luogo, bassa e media | | 2,3 MB |
| Primo luogo, alta e ultra | | 5,7 MB |
| Ogni altro luogo | | 0,2–0,5 MB a bassa, 0,5–2,1 MB ad alta |
| Tutto il sito pubblicato | 8,4 MB | 18,8 MB (10 MB sono texture, in due misure) |

Le texture si scaricano solo entrando nell'arena, solo per il luogo in cui si gioca e solo alla misura che serve; poi restano sul dispositivo.

## Prove

Tutte su questo computer: **nessuna è stata fatta su telefoni, tablet o Mac veri.** «Emulato» vuol dire stesso motore del browser e stessa misura dello schermo, ma scheda grafica di questo portatile.

| Prova | Come | Esito |
|---|---|---|
| Classica e Cinema 1.0 uguali alla versione pubblicata | stessa partita nelle due versioni, sette missioni, tre momenti ciascuna | 42 immagini su 42 identiche al pixel |
| Regole, missioni, salvataggi, comandi | test automatici | tutti passati |
| Sei luoghi, combattimenti, boss grandi, eroi volanti | Chromium, schermate | nessun errore WebGL |
| Safari | WebKit di Playwright, misure di iPhone e iPad (emulato) | i sei luoghi si disegnano, nessun errore |
| Telefono e tablet, verticale e orizzontale, con le dita | Chromium (emulato) | movimento, cambio eroe e rotazione funzionano |
| Senza rete | versione di produzione, server spento | il luogo già visto resta in 2.0; uno mai scaricato si apre in Cinema 1.0 |

## Limiti

- Alta e ultra chiedono una scheda grafica dedicata o un Apple Silicon: su quella integrata di prova non arrivano a 30 fotogrammi a 1920×1080.
- Le prove su iPhone, iPad e Android veri restano da fare. Conviene cominciare dall'Automatica e guardare i fotogrammi dalle opzioni.
- Texture in WebP e non in KTX2, e non oltre 1024: i motivi sono in [RISORSE_GRAFICHE.md](RISORSE_GRAFICHE.md).
- Gli eroi sono ancora quelli di prima, e accanto ai luoghi nuovi si nota: è il lavoro di Cinema 3.0.
- La prima apertura di un luogo su un dispositivo lento può durare qualche secondo in più, per preparare i materiali.
