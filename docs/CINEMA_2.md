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
