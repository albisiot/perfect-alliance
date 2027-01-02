# Cinema 3.0 – Character Evolution

Terzo passo della grafica dell'arena (D-110, D-111), dopo [CINEMA_2.md](CINEMA_2.md): i personaggi. Qui c'è come sono fatti e come si cambiano; a che punto è ogni personaggio sta in [CINEMA_3_AVANZAMENTO.md](CINEMA_3_AVANZAMENTO.md).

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
