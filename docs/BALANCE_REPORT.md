# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-25.

- Ruleset `0.8.0-s99`, motore `1.4.0`, dati `0.16.0`.
- Catalogo: 315 varianti, 312 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.5 + 0.5 × affinità/100, ruolo non chiave ×0.8, distacco ×2 attorno a 65 (D-081).
- Probabilità: logistic((score − difficoltà − 10) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie; Worst solo i primi 2000); durata totale 920.2 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 60, affinità 80, nessun tag/potere/sinergia) e sceglie il capitano migliore; Worst usa la stessa stima ma prende apposta la scelta peggiore; le altre strategie usano il capitano predefinito.
- Abilità speciali (D-087): a squadra completa Random le assegna a caso, le strategie greedy dove ogni eroe è più forte, Balanced dove guadagna più successi attesi, Worst dove ne guadagna meno. Nessuna strategia ne tiene conto durante il draft.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Worst | 100.00% | 13.27 | 13.31 | 8.01 | 3 | 7 | 12 | 18 | 28 | 0.00% | 0.00% | 0.00% | 0.00% | 8.08e-71 |
| Random | 100.00% | 50.66 | 50.67 | 16.00 | 25 | 39 | 50 | 62 | 77 | 0.49% | 0.07% | 0.01% | 0.00% | 1.90e-5 |
| Overall greedy | 100.00% | 68.66 | 68.69 | 14.15 | 44 | 59 | 70 | 79 | 90 | 5.78% | 1.47% | 0.17% | 0.03% | 4.53e-4 |
| Role greedy | 100.00% | 75.50 | 75.50 | 12.13 | 54 | 68 | 76 | 85 | 94 | 12.64% | 4.14% | 0.46% | 0.14% | 0.153% |
| Balanced | 100.00% | 88.62 | 88.63 | 7.91 | 74 | 84 | 90 | 95 | 99 | 52.79% | 26.68% | 5.12% | 1.48% | 1.584% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 50–70 (D-081) | 50.66 | raggiunto |
| Balanced vs random | ≥ +20 (D-081) | +37.96 | raggiunto |
| Forbice delle squadre a caso (P95 − P5) | ≥ 35 (D-081) | 52 | raggiunto |
| Forbice delle squadre ragionate (P95 − P5) | ≥ 20 (D-081) | 25 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +19.96 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.48% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 1.48% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 8.92 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 194/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Worst | 144.95 | 8.76 |
| Random | 38.29 | 8.92 |
| Overall greedy | 45.78 | 9.54 |
| Role greedy | 42.08 | 8.76 |
| Balanced | 197.00 | 9.01 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Worst | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|---|
| combat (25) | 7.3% / 7.3% | 47.9% / 47.9% | 66.7% / 66.8% | 74.9% / 74.9% | 92.3% / 92.2% |
| rescue (15) | 22.5% / 22.5% | 72.3% / 72.5% | 84.3% / 84.3% | 89.7% / 89.7% | 97.8% / 97.8% |
| infiltration (10) | 15.8% / 15.8% | 53.1% / 53.0% | 77.8% / 77.9% | 88.3% / 88.3% | 89.1% / 89.1% |
| investigation (10) | 19.6% / 19.8% | 62.4% / 62.5% | 76.4% / 76.4% | 87.4% / 87.5% | 93.3% / 93.3% |
| magic (10) | 14.8% / 14.8% | 43.7% / 43.7% | 61.6% / 61.5% | 67.3% / 67.3% | 81.3% / 81.4% |
| cosmic (10) | 14.4% / 14.5% | 46.2% / 46.2% | 74.1% / 74.2% | 70.8% / 70.8% | 84.6% / 84.7% |
| mental (10) | 12.6% / 12.6% | 44.9% / 44.9% | 61.6% / 61.6% | 71.9% / 71.9% | 89.5% / 89.5% |
| catastrophe (5) | 4.4% / 4.7% | 34.2% / 34.2% | 49.8% / 50.0% | 57.5% / 57.5% | 82.3% / 82.3% |
| superboss (5) | 2.5% / 2.5% | 21.9% / 21.8% | 33.9% / 33.9% | 37.3% / 37.4% | 59.8% / 59.9% |

## Duo dinamici (D-086)

In 2 round a partita l’offerta contiene il compagno di un eroe già scelto. Se ognuno dei due è in uno dei suoi 2 ruoli migliori il duo è attivo: 2 punti in ogni missione e altri 8 nelle due categorie della sua mossa.

| Strategia | Draft con un duo | Con un duo attivo | Con due o più attivi | Missioni con mossa attiva (media) | Successi medi con duo attivo | Senza |
|---|---|---|---|---|---|---|
| Worst | 3.6% | 0.4% | 0.0% | 0.1 | 30.88 | 13.20 |
| Random | 22.2% | 17.9% | 0.9% | 4.3 | 64.46 | 47.65 |
| Overall greedy | 25.4% | 23.3% | 1.2% | 4.9 | 79.12 | 65.49 |
| Role greedy | 24.8% | 24.7% | 1.7% | 5.8 | 83.53 | 72.86 |
| Balanced | 84.3% | 82.1% | 24.9% | 22.5 | 89.51 | 84.56 |

## Abilità speciali (D-087)

Ogni eroe usa la sua in una categoria diversa, nelle 5 missioni più difficili che la partita ha lì: vale (contributo − 50) × 0.3, da 0 a 12 punti. Successi attesi della stessa squadra secondo come vengono assegnate:

| Squadra scelta da | Senza abilità | A caso | Dove l’eroe è più forte | Assegnate al meglio | Bene invece che a caso |
|---|---|---|---|---|---|
| Worst | 13.31 | 14.35 | 16.98 | 17.60 | +3.25 |
| Random | 48.82 | 50.69 | 54.33 | 55.86 | +5.17 |
| Overall greedy | 63.39 | 65.70 | 68.69 | 71.01 | +5.31 |
| Role greedy | 70.53 | 72.46 | 75.50 | 77.85 | +5.39 |
| Balanced | 83.87 | 85.04 | 86.50 | 88.63 | +3.59 |

Categorie scelte da Balanced: combat 72%, infiltration 64%, catastrophe 60%, superboss 60%, rescue 57%, cosmic 51%, investigation 46%, magic 46%, mental 44%.

## Offerte (stessa generazione per tutte le strategie fino alla prima scelta divergente; dati della strategia Random)

- Offerte generate: 50.000; con ≥ 3 identità eleggibili: 100.0%; fallback: 0.00%; offerte vuote: 0.

| Coppia di dimensioni | Frequenza |
|---|---|
| power + universe | 6.81% |
| origin + universe | 6.20% |
| origin + power | 5.97% |
| origin + role | 5.92% |
| power + role | 5.76% |
| role + universe | 5.59% |
| power + powerTier | 5.36% |
| powerTier + universe | 5.33% |
| faction + universe | 4.93% |
| faction + power | 4.84% |
| faction + origin | 4.76% |
| origin + powerTier | 4.71% |
| powerTier + role | 4.42% |
| alignment + power | 4.24% |
| alignment + universe | 4.05% |
| faction + role | 4.01% |
| faction + powerTier | 3.86% |
| alignment + origin | 3.82% |
| alignment + role | 3.28% |
| alignment + powerTier | 3.22% |
| alignment + faction | 2.90% |

## Utilizzo degli eroi (percentuale di draft in cui l’identità è scelta)

| Identità | Worst | Random | Overall greedy | Role greedy | Balanced | Ruolo più usato (Balanced) |
|---|---|---|---|---|---|---|
| Regina Nox | 0.5% | 2.6% | 16.4% | 1.9% | 6.1% | specialist |
| Tor-Velun | 0.3% | 1.9% | 10.4% | 1.0% | 6.0% | tank |
| Meridiana | 0.1% | 2.1% | 11.4% | 4.9% | 6.0% | strategist |
| Astra Nova | 0.9% | 2.4% | 7.0% | 6.9% | 5.9% | assault |
| Ingegno | 0.7% | 2.9% | 11.1% | 3.3% | 5.8% | strategist |
| Ysel | 0.0% | 1.7% | 10.2% | 1.1% | 5.6% | strategist |
| Kor-Vath | 0.3% | 1.7% | 0.9% | 7.8% | 5.5% | tank |
| Ul-Mar | 1.8% | 2.2% | 3.5% | 1.0% | 4.8% | strategist |
| Martello | 0.1% | 2.5% | 2.1% | 0.9% | 4.8% | tank |
| Abissa | 0.5% | 2.3% | 9.2% | 0.6% | 4.7% | strategist |
| Gigante Rossa | 2.1% | 2.3% | 6.5% | 2.9% | 4.6% | assault |
| Ammiraglio Sereno | 0.5% | 1.8% | 2.6% | 5.1% | 4.6% | strategist |
| Barbagianni | 0.2% | 1.4% | 0.0% | 3.8% | 4.5% | strategist |
| Vecchio Faggio | 1.3% | 2.0% | 0.9% | 1.9% | 4.3% | tank |
| Madama Cromo | 1.3% | 1.9% | 2.6% | 5.4% | 4.1% | strategist |
| Cifra | 0.7% | 1.6% | 0.0% | 0.9% | 4.1% | strategist |
| Capitana Ventura | 1.3% | 1.8% | 6.0% | 2.2% | 3.9% | strategist |
| Zolfo | 1.1% | 1.7% | 7.5% | 1.1% | 3.9% | assault |
| Diga | 0.7% | 2.0% | 3.1% | 3.7% | 3.7% | tank |
| Glossa | 0.3% | 1.8% | 0.0% | 0.7% | 3.7% | strategist |
| Ceralacca | 0.3% | 1.5% | 1.8% | 1.3% | 3.6% | support |
| Esattore | 0.3% | 2.4% | 2.5% | 1.9% | 3.6% | tank |
| Suggeritore | 0.0% | 1.5% | 2.4% | 3.0% | 3.5% | strategist |
| Voce Guida | 0.4% | 1.5% | 1.1% | 0.9% | 3.4% | strategist |
| Fucina | 1.8% | 2.3% | 13.0% | 0.3% | 3.3% | support |
| Morva | 0.7% | 2.1% | 6.8% | 2.7% | 3.3% | assault |
| Firn | 0.3% | 1.9% | 0.0% | 2.2% | 3.3% | strategist |
| Bisestile | 0.1% | 1.0% | 0.0% | 1.9% | 3.3% | tank |
| Orizzonte | 1.3% | 2.4% | 3.3% | 0.7% | 3.2% | assault |
| Coincidenza | 0.3% | 1.4% | 0.1% | 1.8% | 3.2% | strategist |
| Locomotiva | 0.1% | 1.8% | 0.0% | 0.9% | 3.1% | tank |
| Sussurro | 0.9% | 1.8% | 2.0% | 0.7% | 3.0% | strategist |
| Cambiale | 0.5% | 1.5% | 4.7% | 4.2% | 3.0% | strategist |
| Carezza | 1.1% | 1.3% | 7.3% | 3.7% | 2.9% | support |
| Buriana | 1.1% | 1.5% | 0.8% | 2.1% | 2.9% | assault |
| Falena | 0.0% | 1.2% | 1.4% | 1.3% | 2.8% | assault |
| Re Basalto | 0.9% | 1.8% | 2.6% | 3.2% | 2.8% | tank |
| Menhir | 0.2% | 1.6% | 0.0% | 2.4% | 2.8% | tank |
| Colosso d'Acciaio | 0.1% | 1.7% | 1.1% | 6.6% | 2.8% | tank |
| Interruttore | 0.5% | 1.8% | 5.1% | 4.0% | 2.8% | specialist |
| Caveau | 0.9% | 1.7% | 0.1% | 4.4% | 2.8% | tank |
| Ferro Freddo | 0.1% | 1.4% | 5.1% | 0.4% | 2.7% | tank |
| Bidello | 1.7% | 2.7% | 0.2% | 1.5% | 2.7% | tank |
| Matriarca Umrith | 1.4% | 2.0% | 0.5% | 3.6% | 2.7% | strategist |
| Gorgo | 2.3% | 1.7% | 0.9% | 0.4% | 2.6% | tank |
| Astrolabio | 0.3% | 1.5% | 4.2% | 2.0% | 2.6% | specialist |
| Esca | 0.8% | 1.6% | 0.0% | 2.0% | 2.5% | support |
| Grandine | 0.2% | 1.5% | 3.0% | 2.2% | 2.5% | assault |
| Micelia | 0.4% | 1.1% | 1.5% | 0.2% | 2.5% | support |
| Oen-Sa | 0.1% | 1.4% | 0.5% | 1.8% | 2.5% | support |
| Velo | 0.1% | 1.4% | 2.9% | 2.1% | 2.4% | specialist |
| Lega | 3.2% | 1.8% | 4.1% | 1.3% | 2.4% | tank |
| Pila | 1.4% | 2.1% | 1.5% | 0.1% | 2.4% | tank |
| Sfratto | 0.8% | 1.1% | 6.8% | 0.7% | 2.4% | assault |
| Capolinea | 0.4% | 1.4% | 2.0% | 3.8% | 2.4% | strategist |
| Mangiaspade | 0.3% | 1.5% | 0.0% | 1.0% | 2.3% | tank |
| Vela Solare | 2.9% | 2.9% | 0.7% | 0.7% | 2.3% | support |
| Vesk | 1.6% | 1.4% | 3.9% | 5.5% | 2.3% | assault |
| Argano | 0.4% | 1.9% | 2.7% | 0.1% | 2.2% | tank |
| Risacca | 3.6% | 1.5% | 0.7% | 0.6% | 2.2% | assault |
| Contatore | 0.7% | 2.1% | 0.9% | 1.3% | 2.2% | strategist |
| Segugio | 0.4% | 1.8% | 0.6% | 0.3% | 2.2% | assault |
| Doppiofondo | 0.5% | 1.9% | 0.1% | 3.7% | 2.2% | strategist |
| Pilastro | 1.3% | 1.8% | 0.0% | 2.5% | 2.2% | tank |
| Vecchia Salmastra | 0.8% | 1.9% | 0.0% | 1.8% | 2.1% | strategist |
| Fratello Sale | 1.1% | 2.7% | 0.1% | 0.2% | 2.1% | support |
| Marconista | 0.4% | 1.4% | 1.2% | 2.3% | 2.1% | strategist |
| Doc Sutura | 1.0% | 1.8% | 0.0% | 8.3% | 2.1% | support |
| Divoratrice | 2.3% | 2.3% | 7.2% | 4.8% | 2.1% | assault |
| Cercapersone | 1.8% | 1.7% | 0.0% | 0.7% | 2.1% | support |
| Santona | 1.1% | 1.6% | 1.1% | 1.6% | 2.1% | support |
| Polena | 0.0% | 1.4% | 0.2% | 1.3% | 2.1% | tank |
| Corallina | 0.5% | 1.7% | 1.4% | 3.8% | 2.0% | tank |
| Cimice | 0.1% | 1.4% | 1.5% | 3.1% | 2.0% | specialist |
| Rumore Bianco | 1.2% | 2.1% | 0.0% | 1.1% | 2.0% | specialist |
| Narvalo | 0.1% | 1.6% | 0.1% | 0.1% | 2.0% | tank |
| Censore | 0.9% | 1.5% | 0.4% | 0.1% | 2.0% | strategist |
| Lanterna | 1.1% | 1.0% | 0.5% | 2.8% | 2.0% | specialist |
| Chiromante | 0.1% | 1.5% | 0.0% | 0.3% | 2.0% | specialist |
| Veth-Kar | 0.5% | 1.4% | 4.9% | 1.8% | 2.0% | assault |
| Slavina | 0.3% | 1.4% | 0.0% | 0.8% | 2.0% | tank |
| Zavorra | 0.6% | 1.7% | 3.0% | 0.2% | 2.0% | tank |
| Cavallone | 0.4% | 1.7% | 0.1% | 0.5% | 2.0% | tank |
| Lampara | 2.8% | 2.0% | 3.4% | 0.7% | 1.9% | assault |
| Galleria | 0.7% | 1.6% | 1.2% | 1.2% | 1.9% | assault |
| Passeggero | 0.4% | 1.3% | 0.3% | 1.8% | 1.9% | specialist |
| Re Frattura | 0.9% | 1.2% | 6.2% | 0.6% | 1.9% | strategist |
| Clessidra | 1.5% | 1.2% | 0.3% | 2.1% | 1.9% | support |
| Zenit | 0.2% | 1.8% | 2.5% | 1.2% | 1.9% | assault |
| Lama Neon | 0.5% | 1.6% | 2.6% | 3.0% | 1.9% | specialist |
| Mira-Esh | 0.1% | 1.1% | 2.7% | 4.3% | 1.9% | specialist |
| Mastino | 2.0% | 1.6% | 0.0% | 1.6% | 1.8% | tank |
| Pendolo | 1.9% | 1.9% | 0.8% | 0.8% | 1.8% | tank |
| Circuito | 1.1% | 1.2% | 0.0% | 4.1% | 1.8% | specialist |
| Risorgiva | 2.9% | 1.7% | 0.8% | 0.4% | 1.8% | support |
| Madre Aurel | 0.8% | 1.1% | 0.2% | 4.8% | 1.8% | support |
| Eone | 0.7% | 1.3% | 1.7% | 0.8% | 1.8% | strategist |
| Vedetta | 0.1% | 1.4% | 0.0% | 0.5% | 1.8% | assault |
| Cursore | 0.9% | 1.3% | 2.4% | 1.3% | 1.8% | specialist |
| Riscatto | 0.7% | 1.3% | 0.9% | 1.9% | 1.8% | support |
| Obliteratrice | 3.4% | 2.4% | 6.2% | 1.7% | 1.8% | assault |
| Giostraia | 1.0% | 1.2% | 4.8% | 1.2% | 1.8% | assault |
| Deltaplano | 1.4% | 2.2% | 0.0% | 0.1% | 1.7% | specialist |
| Idrante | 1.8% | 1.9% | 0.0% | 0.4% | 1.7% | support |
| Gargolla | 0.4% | 1.6% | 2.5% | 1.6% | 1.7% | assault |
| Vischio | 2.3% | 2.1% | 0.0% | 1.2% | 1.7% | assault |
| Sala d'Attesa | 5.3% | 2.2% | 0.0% | 2.8% | 1.7% | support |
| Barlume | 2.4% | 1.7% | 4.0% | 3.0% | 1.7% | support |
| Tagliola | 0.8% | 1.4% | 0.0% | 3.8% | 1.7% | assault |
| Galaverna | 1.7% | 1.8% | 1.2% | 0.3% | 1.6% | support |
| Ultima Corsa | 1.6% | 1.3% | 5.3% | 2.7% | 1.6% | assault |
| Vibrato | 1.0% | 1.1% | 4.4% | 0.2% | 1.6% | assault |
| Ambra | 0.0% | 1.1% | 2.5% | 1.6% | 1.6% | support |
| Becchino | 2.9% | 2.6% | 0.4% | 0.6% | 1.6% | strategist |
| Blindato | 0.5% | 1.8% | 4.2% | 4.3% | 1.6% | tank |
| Gravis | 1.1% | 1.9% | 1.5% | 0.2% | 1.6% | tank |
| Egida | 3.5% | 2.7% | 0.0% | 1.0% | 1.6% | tank |
| Cartografa | 0.7% | 1.2% | 0.1% | 1.3% | 1.6% | strategist |
| Quiete | 1.4% | 2.0% | 0.3% | 0.4% | 1.6% | support |
| Pulviscolo | 2.8% | 1.4% | 1.4% | 0.6% | 1.6% | support |
| Cavaliere Runico | 0.7% | 1.3% | 0.0% | 2.1% | 1.6% | tank |
| Sinapsi | 1.0% | 1.4% | 0.0% | 1.1% | 1.6% | strategist |
| Turbina | 0.4% | 1.6% | 6.2% | 1.3% | 1.6% | assault |
| Brakk | 0.1% | 1.6% | 0.0% | 1.7% | 1.6% | tank |
| Faro | 1.1% | 1.9% | 7.2% | 1.3% | 1.6% | strategist |
| Eclittica | 0.3% | 1.1% | 0.0% | 3.4% | 1.6% | specialist |
| Thessik | 1.5% | 1.4% | 1.4% | 2.5% | 1.6% | specialist |
| Contrafforte | 1.7% | 2.1% | 0.0% | 1.2% | 1.5% | tank |
| Prestanome | 0.8% | 1.3% | 3.0% | 3.0% | 1.5% | specialist |
| Ottavia | 0.8% | 1.5% | 0.4% | 1.7% | 1.5% | specialist |
| Sonnambula | 0.9% | 1.4% | 0.0% | 0.7% | 1.5% | specialist |
| Nonno Tuono | 0.4% | 2.0% | 0.1% | 1.1% | 1.5% | assault |
| Edera | 2.4% | 2.0% | 0.7% | 0.3% | 1.5% | tank |
| Lucerna | 1.1% | 1.6% | 0.0% | 0.6% | 1.5% | support |
| Silenzio | 1.7% | 1.8% | 0.0% | 5.2% | 1.5% | support |
| Leva | 0.5% | 1.4% | 4.6% | 1.2% | 1.5% | specialist |
| Disturbo | 0.1% | 1.5% | 0.0% | 0.3% | 1.5% | specialist |
| Plotone | 2.9% | 2.5% | 0.0% | 0.0% | 1.5% | tank |
| Scialuppa | 3.0% | 2.4% | 1.3% | 0.7% | 1.5% | support |
| Gemma | 7.2% | 2.1% | 0.0% | 0.6% | 1.4% | support |
| Comare Malocchio | 0.3% | 1.4% | 0.0% | 0.3% | 1.4% | strategist |
| Titanella | 0.1% | 1.1% | 0.0% | 2.1% | 1.4% | tank |
| Bombo | 2.6% | 1.8% | 0.0% | 2.0% | 1.4% | tank |
| Gelicidio | 0.8% | 1.4% | 6.8% | 6.2% | 1.4% | specialist |
| Cardo | 0.3% | 1.2% | 0.0% | 0.6% | 1.4% | specialist |
| Soglia | 2.1% | 1.8% | 0.3% | 0.5% | 1.4% | support |
| Tregua | 0.2% | 1.0% | 0.0% | 0.9% | 1.4% | support |
| Balestriera Ilse | 0.7% | 2.0% | 4.6% | 1.1% | 1.4% | specialist |
| Ruggine | 2.4% | 1.8% | 0.6% | 0.2% | 1.4% | tank |
| Airone Bianco | 0.1% | 1.2% | 0.0% | 5.1% | 1.4% | support |
| Morena | 4.2% | 2.3% | 0.0% | 3.5% | 1.4% | tank |
| Salvavita | 0.9% | 1.7% | 0.0% | 2.3% | 1.4% | tank |
| Faglia | 0.4% | 2.0% | 0.0% | 2.3% | 1.3% | assault |
| Bruma | 1.9% | 1.8% | 1.4% | 2.5% | 1.3% | strategist |
| Dravh | 1.8% | 1.6% | 0.6% | 0.3% | 1.3% | tank |
| Letargo | 1.8% | 1.5% | 0.1% | 2.3% | 1.3% | support |
| Necrologio | 1.3% | 1.2% | 3.6% | 0.7% | 1.3% | strategist |
| Caravella | 2.1% | 1.5% | 2.5% | 3.4% | 1.3% | assault |
| Libeccio | 0.4% | 1.1% | 3.4% | 0.5% | 1.3% | specialist |
| Calamita | 5.8% | 1.9% | 0.7% | 0.5% | 1.3% | assault |
| Carceriera Othul | 5.2% | 2.2% | 0.0% | 1.4% | 1.3% | support |
| Bordone | 0.9% | 1.8% | 0.0% | 3.1% | 1.3% | tank |
| Coro | 1.1% | 1.5% | 0.1% | 0.7% | 1.3% | strategist |
| Trapezista | 1.1% | 1.8% | 0.5% | 0.9% | 1.3% | support |
| Insonnia | 6.7% | 2.3% | 6.1% | 1.2% | 1.3% | support |
| Viatico | 0.5% | 1.6% | 0.0% | 3.7% | 1.3% | support |
| Bastione | 0.4% | 1.3% | 0.0% | 3.0% | 1.2% | tank |
| Paravento | 0.9% | 1.5% | 1.2% | 1.5% | 1.2% | tank |
| Talpa | 1.9% | 1.9% | 0.4% | 1.0% | 1.2% | specialist |
| Pantegana | 1.9% | 0.9% | 1.8% | 3.1% | 1.2% | specialist |
| Banchiera | 1.6% | 1.9% | 0.0% | 2.9% | 1.2% | strategist |
| Asceta Ilun | 0.5% | 1.4% | 1.7% | 1.9% | 1.2% | support |
| Tramontana | 1.1% | 1.4% | 4.6% | 0.1% | 1.2% | support |
| Fosforo | 0.1% | 1.2% | 0.0% | 0.4% | 1.2% | specialist |
| Stoppino | 3.5% | 2.2% | 0.0% | 0.3% | 1.2% | tank |
| Megafono | 2.3% | 1.8% | 7.6% | 0.2% | 1.2% | assault |
| Krill | 1.9% | 1.2% | 6.6% | 0.5% | 1.2% | tank |
| Mina | 0.5% | 1.1% | 0.7% | 0.4% | 1.1% | assault |
| Nulla | 9.2% | 2.4% | 2.1% | 0.2% | 1.1% | specialist |
| Bordata | 2.1% | 1.1% | 0.2% | 0.6% | 1.1% | assault |
| Murena | 0.3% | 1.1% | 0.0% | 0.3% | 1.1% | assault |
| Isobara | 3.4% | 1.4% | 2.1% | 0.3% | 1.1% | strategist |
| Cervo Bianco | 5.1% | 2.8% | 9.3% | 0.6% | 1.1% | support |
| Usbergo | 3.0% | 2.0% | 0.0% | 0.4% | 1.1% | tank |
| Scia | 1.0% | 1.0% | 0.1% | 5.1% | 1.1% | specialist |
| Nebbia | 0.7% | 1.2% | 0.0% | 0.9% | 1.1% | specialist |
| Parelio | 1.8% | 1.5% | 3.5% | 1.1% | 1.1% | assault |
| Cometa | 0.1% | 1.2% | 0.9% | 1.1% | 1.1% | assault |
| Gelo | 1.8% | 1.6% | 3.8% | 0.2% | 1.1% | assault |
| Riflessa | 3.8% | 2.4% | 5.5% | 0.4% | 1.1% | specialist |
| Asteroide | 0.4% | 2.0% | 0.0% | 1.6% | 1.1% | tank |
| Conchiglia | 2.9% | 1.5% | 0.0% | 1.2% | 1.1% | support |
| Pettegola | 0.2% | 1.4% | 0.0% | 0.6% | 1.1% | strategist |
| Messaggera Tal | 1.2% | 1.7% | 0.0% | 0.3% | 1.1% | support |
| Cantore Profondo | 0.3% | 1.4% | 0.0% | 0.2% | 1.1% | support |
| Mirino | 0.7% | 2.0% | 0.6% | 1.2% | 1.1% | specialist |
| Stormo | 1.9% | 1.8% | 0.8% | 0.5% | 1.0% | specialist |
| Prisma | 2.5% | 1.4% | 0.4% | 0.1% | 1.0% | specialist |
| Inchiostra | 1.1% | 1.3% | 0.6% | 0.4% | 1.0% | support |
| Respingente | 1.7% | 2.1% | 0.0% | 4.7% | 1.0% | tank |
| Golem di Fonte | 0.9% | 1.5% | 0.0% | 4.9% | 1.0% | tank |
| Bonaccia | 1.4% | 1.1% | 0.0% | 1.2% | 1.0% | support |
| Vipera | 3.3% | 1.5% | 0.0% | 1.5% | 1.0% | assault |
| Seppia | 1.1% | 1.0% | 0.0% | 0.1% | 1.0% | specialist |
| Panico | 0.6% | 1.1% | 7.0% | 0.4% | 1.0% | specialist |
| Antenna | 1.8% | 2.0% | 0.0% | 0.7% | 1.0% | strategist |
| Cordata | 3.3% | 2.1% | 0.5% | 0.3% | 1.0% | tank |
| Zecca | 3.3% | 1.7% | 0.0% | 0.6% | 1.0% | specialist |
| Portinaia | 1.0% | 1.4% | 0.1% | 0.6% | 1.0% | support |
| Mozzo | 1.6% | 1.4% | 0.0% | 0.2% | 1.0% | specialist |
| Voltaria | 2.3% | 1.9% | 2.0% | 8.3% | 0.9% | assault |
| Arcanista Veyra | 0.4% | 1.1% | 0.2% | 2.2% | 0.9% | support |
| Scheggia | 2.1% | 1.3% | 0.8% | 1.1% | 0.9% | specialist |
| Scarica | 1.9% | 1.2% | 0.3% | 2.2% | 0.9% | assault |
| Barelliera | 1.4% | 1.3% | 0.0% | 3.2% | 0.9% | support |
| Penombra | 0.8% | 1.1% | 0.3% | 2.2% | 0.9% | specialist |
| Almanacco | 0.3% | 1.1% | 0.3% | 1.3% | 0.9% | strategist |
| Maestrale | 1.0% | 1.3% | 0.0% | 1.0% | 0.9% | assault |
| Lancetta | 0.1% | 1.0% | 0.2% | 1.0% | 0.9% | specialist |
| Pantomima | 1.6% | 1.5% | 0.3% | 0.7% | 0.9% | specialist |
| Fondale | 2.1% | 1.9% | 0.0% | 1.5% | 0.9% | strategist |
| Catenaria | 0.4% | 1.1% | 0.8% | 2.8% | 0.9% | assault |
| Fuso | 0.9% | 1.4% | 0.0% | 1.7% | 0.9% | specialist |
| Dormiveglia | 0.4% | 1.1% | 1.3% | 0.7% | 0.9% | support |
| Traghettatore | 2.1% | 2.0% | 5.7% | 0.1% | 0.9% | strategist |
| Lupo d'Argento | 1.1% | 2.2% | 0.0% | 1.6% | 0.9% | assault |
| Inquisitrice Saal | 0.2% | 1.1% | 0.1% | 0.5% | 0.9% | specialist |
| Tecnoprete Ixil | 0.8% | 1.3% | 4.3% | 5.0% | 0.9% | strategist |
| Muta | 5.3% | 2.5% | 0.1% | 0.4% | 0.9% | specialist |
| Funambola | 1.2% | 1.7% | 0.0% | 0.5% | 0.9% | specialist |
| Rovo | 5.8% | 2.0% | 3.0% | 0.3% | 0.8% | support |
| Scriba Oren | 0.1% | 1.0% | 2.5% | 0.4% | 0.8% | strategist |
| Miraggio | 0.9% | 1.2% | 3.6% | 2.0% | 0.8% | specialist |
| Entropia | 4.9% | 2.5% | 3.5% | 0.6% | 0.8% | assault |
| Fessura | 2.0% | 1.1% | 0.1% | 2.3% | 0.8% | specialist |
| Agente Zero | 0.1% | 0.8% | 2.3% | 1.5% | 0.8% | strategist |
| Linfa | 5.5% | 1.8% | 0.0% | 5.9% | 0.8% | support |
| Molla | 3.5% | 2.1% | 1.8% | 0.0% | 0.8% | tank |
| Zephyra | 0.7% | 1.4% | 0.1% | 0.6% | 0.8% | specialist |
| Cerotto | 4.0% | 1.5% | 0.0% | 1.8% | 0.8% | support |
| Oracolo Sefira | 2.4% | 1.5% | 0.0% | 5.1% | 0.8% | strategist |
| Scafandro | 0.9% | 1.8% | 0.0% | 0.3% | 0.8% | support |
| Grimaldello | 0.3% | 1.2% | 0.0% | 0.7% | 0.8% | specialist |
| Nadir | 0.9% | 1.4% | 0.1% | 0.2% | 0.8% | support |
| Stalattite | 1.2% | 1.7% | 0.0% | 1.8% | 0.8% | support |
| Quell | 1.7% | 1.3% | 0.2% | 0.4% | 0.8% | support |
| Calice | 1.0% | 1.2% | 2.5% | 0.4% | 0.8% | specialist |
| Cartapesta | 1.4% | 1.6% | 0.7% | 0.2% | 0.8% | specialist |
| Cerino | 3.0% | 1.2% | 0.2% | 1.5% | 0.8% | assault |
| Vespa | 0.0% | 1.3% | 0.9% | 0.4% | 0.8% | specialist |
| Memento | 1.8% | 1.6% | 0.3% | 0.3% | 0.8% | support |
| Chiodo | 4.0% | 1.7% | 0.0% | 0.3% | 0.8% | tank |
| Brace | 0.5% | 0.9% | 1.8% | 3.3% | 0.7% | assault |
| Perla | 5.2% | 1.8% | 0.0% | 1.7% | 0.7% | support |
| Relitto | 0.7% | 1.2% | 0.0% | 1.3% | 0.7% | tank |
| Spettro Lieve | 1.2% | 1.4% | 3.8% | 4.9% | 0.7% | specialist |
| Bullone | 1.1% | 1.5% | 0.0% | 0.7% | 0.7% | support |
| Ninnananna | 4.0% | 1.6% | 0.0% | 1.1% | 0.7% | specialist |
| Contrattempo | 2.7% | 1.3% | 2.3% | 0.6% | 0.7% | specialist |
| Imbonitore | 2.4% | 1.4% | 0.0% | 0.6% | 0.7% | strategist |
| Inerzia | 2.8% | 2.3% | 0.0% | 0.8% | 0.7% | tank |
| Vincola | 1.2% | 1.2% | 0.0% | 0.5% | 0.7% | strategist |
| Inquilino | 2.8% | 1.4% | 4.3% | 0.8% | 0.7% | specialist |
| Disgelo | 2.9% | 1.2% | 0.0% | 1.0% | 0.7% | support |
| Ancora | 1.2% | 1.9% | 0.0% | 4.1% | 0.6% | tank |
| Sorella Lumen | 1.5% | 1.0% | 0.0% | 4.7% | 0.6% | support |
| Lusinga | 1.2% | 1.5% | 0.0% | 0.1% | 0.6% | strategist |
| Fiocina | 0.4% | 1.2% | 0.6% | 1.7% | 0.6% | assault |
| Maschera | 1.7% | 1.3% | 0.1% | 0.3% | 0.6% | specialist |
| Babau | 0.2% | 1.5% | 0.6% | 0.2% | 0.6% | specialist |
| Mano Lunga | 1.3% | 1.6% | 7.2% | 0.0% | 0.6% | tank |
| Labirinto | 1.6% | 1.4% | 2.0% | 0.5% | 0.6% | strategist |
| Brina | 2.9% | 1.5% | 0.0% | 0.1% | 0.6% | support |
| Alchimista Tessa | 1.1% | 1.6% | 1.5% | 0.7% | 0.6% | specialist |
| Solstizio | 4.3% | 1.8% | 0.0% | 0.7% | 0.6% | support |
| Lince Grigia | 5.1% | 1.5% | 0.1% | 5.5% | 0.6% | specialist |
| Varco | 2.1% | 1.0% | 0.0% | 0.4% | 0.6% | specialist |
| Ritornello | 1.8% | 1.8% | 0.3% | 1.1% | 0.6% | support |
| Domatrice Xel | 2.6% | 1.5% | 3.4% | 1.0% | 0.5% | strategist |
| Viandante | 1.8% | 1.2% | 2.0% | 2.4% | 0.5% | specialist |
| Riverbero | 1.3% | 1.5% | 0.0% | 0.1% | 0.5% | assault |
| Banchisa | 2.8% | 2.0% | 0.0% | 2.7% | 0.5% | tank |
| Ghiandaia | 2.5% | 1.9% | 1.7% | 0.1% | 0.5% | strategist |
| Protocollo | 0.9% | 1.1% | 0.1% | 0.4% | 0.5% | specialist |
| Crepaccio | 2.9% | 1.6% | 3.2% | 1.3% | 0.5% | specialist |
| Ala Cremisi | 1.3% | 1.2% | 0.9% | 2.8% | 0.5% | specialist |
| Specchio | 7.9% | 1.6% | 0.0% | 1.1% | 0.5% | specialist |
| Sciame | 3.6% | 1.5% | 2.7% | 0.9% | 0.5% | specialist |
| Isotopo | 5.0% | 1.9% | 0.4% | 1.6% | 0.5% | assault |
| Spiffero | 0.1% | 0.9% | 0.0% | 0.6% | 0.5% | specialist |
| Duna | 2.9% | 0.9% | 1.6% | 0.8% | 0.4% | specialist |
| Elementa | 1.1% | 1.1% | 0.2% | 0.4% | 0.4% | assault |
| Tessitrice | 5.2% | 1.6% | 0.4% | 0.1% | 0.4% | specialist |
| Polarità | 8.6% | 2.1% | 0.0% | 1.3% | 0.4% | support |
| Ossaia | 4.0% | 1.8% | 0.1% | 0.1% | 0.4% | specialist |
| Dottor Morfeo | 2.9% | 1.2% | 2.0% | 0.1% | 0.4% | support |
| Cronista | 1.1% | 1.2% | 0.1% | 0.5% | 0.4% | strategist |
| Siero | 5.3% | 1.5% | 0.0% | 0.6% | 0.4% | specialist |
| Gabbiano | 0.6% | 1.5% | 0.0% | 0.1% | 0.4% | support |
| Rintocco | 2.6% | 1.3% | 0.3% | 0.9% | 0.4% | specialist |
| Scalpello | 2.7% | 1.9% | 0.4% | 0.3% | 0.4% | assault |
| Professor Oblio | 0.7% | 0.9% | 0.6% | 2.2% | 0.3% | strategist |
| Strega di Cenere | 0.4% | 0.9% | 0.3% | 4.0% | 0.3% | assault |
| Sirena | 6.3% | 1.7% | 0.0% | 1.0% | 0.3% | support |
| Vetraia | 3.3% | 1.6% | 0.3% | 0.0% | 0.3% | support |
| Malasorte | 4.1% | 1.2% | 0.0% | 0.2% | 0.3% | specialist |
| Neutrino | 4.3% | 1.9% | 0.1% | 0.6% | 0.3% | strategist |
| Raxa | 2.2% | 1.3% | 0.0% | 0.2% | 0.3% | specialist |
| Spora | 4.2% | 1.7% | 0.1% | 0.2% | 0.3% | specialist |
| Babele | 0.5% | 1.1% | 0.0% | 0.2% | 0.3% | strategist |
| Fuliggine | 2.3% | 1.3% | 0.0% | 0.1% | 0.2% | specialist |
| Diapason | 2.6% | 1.0% | 0.1% | 2.5% | 0.1% | support |

## Oracle (ricerca offline, intero catalogo)

Successi attesi e P(100-0) sono medie su 200 partite di prova, con le abilità speciali assegnate al meglio in ognuna.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Tor-Velun (assault), Thessik (specialist), Cambiale (strategist), Ceralacca (support), Brakk (tank) | Tor-Velun | 99.00 | 33.535% |
| 2 | Ammiraglio Sereno (strategist), Madre Aurel (support), Kor-Vath (tank), Astra Nova (assault), Interruttore (specialist) | Ammiraglio Sereno | 99.00 | 33.535% |
| 3 | Cimice (specialist), Sorella Lumen (support), Kor-Vath (tank), Ammiraglio Sereno (strategist), Astra Nova (assault) | Ammiraglio Sereno | 99.00 | 33.533% |
| 4 | Madre Aurel (support), Kor-Vath (tank), Regina Nox (assault), Marconista (specialist), Ammiraglio Sereno (strategist) | Ammiraglio Sereno | 99.00 | 33.526% |
| 5 | Ceralacca (support), Tor-Velun (tank), Vesk (assault), Sussurro (strategist), Regina Nox (specialist) | Tor-Velun | 99.00 | 33.523% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 53. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **194/200** (tutto l’archivio).
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **103/200**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Frana sul villaggio di montagna | rescue | Bastione (51) | +99.5% | Regina Nox (64) | +0.0% |
| Il quartiere sommerso | rescue | Scia (52) | +99.4% | Regina Nox (64) | +0.0% |
| Incubo collettivo | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |
| Lo specchio che inghiotte | magic | Arcanista Veyra (52) | +99.4% | Regina Nox (64) | +0.0% |
| Il bosco degli spiriti inquieti | magic | Santona (51) | +99.4% | Regina Nox (64) | +0.0% |
| La maledizione del villaggio | magic | Santona (51) | +99.4% | Regina Nox (64) | +0.0% |
| Il contagio della rabbia | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |
| Il treno senza freni | rescue | Scia (52) | +99.4% | Regina Nox (64) | +0.0% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022, D-077, D-081, D-082, D-086 e D-087.
