# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-26.

- Ruleset `0.8.0-s99`, motore `1.4.0`, dati `0.17.0`.
- Catalogo: 340 varianti, 337 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.5 + 0.5 × affinità/100, ruolo non chiave ×0.8, distacco ×2 attorno a 65 (D-081).
- Probabilità: logistic((score − difficoltà − 10) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie; Worst solo i primi 2000); durata totale 1759.3 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 60, affinità 80, nessun tag/potere/sinergia) e sceglie il capitano migliore; Worst usa la stessa stima ma prende apposta la scelta peggiore; le altre strategie usano il capitano predefinito.
- Abilità speciali (D-087): a squadra completa Random le assegna a caso, le strategie greedy dove ogni eroe è più forte, Balanced dove guadagna più successi attesi, Worst dove ne guadagna meno. Nessuna strategia ne tiene conto durante il draft.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Worst | 100.00% | 12.95 | 12.99 | 7.78 | 3 | 7 | 12 | 18 | 28 | 0.00% | 0.00% | 0.00% | 0.00% | 1.48e-89 |
| Random | 100.00% | 50.83 | 50.85 | 15.87 | 25 | 39 | 51 | 62 | 77 | 0.46% | 0.05% | 0.00% | 0.00% | 2.86e-6 |
| Overall greedy | 100.00% | 67.72 | 67.72 | 14.40 | 42 | 58 | 69 | 78 | 90 | 5.19% | 1.40% | 0.07% | 0.02% | 2.54e-4 |
| Role greedy | 100.00% | 75.75 | 75.75 | 12.10 | 54 | 68 | 77 | 85 | 94 | 13.03% | 4.13% | 0.57% | 0.12% | 0.164% |
| Balanced | 100.00% | 89.17 | 89.16 | 7.57 | 75 | 85 | 91 | 95 | 99 | 55.00% | 28.63% | 5.86% | 1.88% | 1.725% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 50–70 (D-081) | 50.83 | raggiunto |
| Balanced vs random | ≥ +20 (D-081) | +38.34 | raggiunto |
| Forbice delle squadre a caso (P95 − P5) | ≥ 35 (D-081) | 52 | raggiunto |
| Forbice delle squadre ragionate (P95 − P5) | ≥ 20 (D-081) | 24 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +21.46 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.88% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 1.88% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 25.90 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 194/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Worst | 404.79 | 24.09 |
| Random | 114.14 | 25.90 |
| Overall greedy | 113.81 | 23.46 |
| Role greedy | 86.19 | 17.98 |
| Balanced | 343.23 | 15.52 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Worst | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|---|
| combat (25) | 7.0% / 6.9% | 47.5% / 47.5% | 63.9% / 63.8% | 74.4% / 74.4% | 92.8% / 92.8% |
| rescue (15) | 21.4% / 21.3% | 71.8% / 71.7% | 81.8% / 81.8% | 89.2% / 89.2% | 97.7% / 97.8% |
| infiltration (10) | 16.2% / 16.2% | 52.9% / 52.9% | 77.7% / 77.7% | 86.8% / 86.8% | 88.9% / 88.9% |
| investigation (10) | 18.7% / 19.1% | 62.3% / 62.5% | 75.0% / 74.9% | 87.3% / 87.3% | 93.4% / 93.4% |
| magic (10) | 15.3% / 15.5% | 46.7% / 46.7% | 64.6% / 64.6% | 71.9% / 72.0% | 83.4% / 83.3% |
| cosmic (10) | 14.6% / 14.5% | 47.6% / 47.6% | 75.4% / 75.4% | 72.3% / 72.3% | 86.5% / 86.5% |
| mental (10) | 12.1% / 12.2% | 45.2% / 45.2% | 62.2% / 62.2% | 73.8% / 73.8% | 90.1% / 90.1% |
| catastrophe (5) | 3.4% / 3.5% | 31.7% / 31.8% | 45.4% / 45.6% | 52.2% / 52.1% | 80.1% / 80.2% |
| superboss (5) | 2.7% / 2.6% | 22.6% / 22.7% | 34.4% / 34.5% | 39.0% / 39.0% | 61.4% / 61.4% |

## Duo dinamici (D-086)

In 2 round a partita l’offerta contiene il compagno di un eroe già scelto. Se ognuno dei due è in uno dei suoi 2 ruoli migliori il duo è attivo: 2 punti in ogni missione e altri 8 nelle due categorie della sua mossa.

| Strategia | Draft con un duo | Con un duo attivo | Con due o più attivi | Missioni con mossa attiva (media) | Successi medi con duo attivo | Senza |
|---|---|---|---|---|---|---|
| Worst | 4.0% | 0.3% | 0.0% | 0.0 | 12.40 | 12.95 |
| Random | 23.4% | 19.3% | 0.9% | 4.7 | 63.67 | 47.76 |
| Overall greedy | 25.5% | 22.8% | 1.2% | 4.9 | 78.08 | 64.65 |
| Role greedy | 25.9% | 25.8% | 1.5% | 6.2 | 84.16 | 72.82 |
| Balanced | 86.5% | 84.6% | 26.9% | 24.1 | 89.87 | 85.35 |

## Abilità speciali (D-087)

Ogni eroe usa la sua in una categoria diversa, nelle 5 missioni più difficili che la partita ha lì: vale (contributo − 50) × 0.3, da 0 a 12 punti. Successi attesi della stessa squadra secondo come vengono assegnate:

| Squadra scelta da | Senza abilità | A caso | Dove l’eroe è più forte | Assegnate al meglio | Bene invece che a caso |
|---|---|---|---|---|---|
| Worst | 12.99 | 14.02 | 16.58 | 17.24 | +3.23 |
| Random | 49.04 | 50.89 | 54.53 | 56.06 | +5.17 |
| Overall greedy | 62.43 | 64.75 | 67.72 | 70.07 | +5.32 |
| Role greedy | 70.62 | 72.60 | 75.75 | 78.09 | +5.49 |
| Balanced | 84.50 | 85.63 | 87.07 | 89.16 | +3.53 |

Categorie scelte da Balanced: combat 71%, infiltration 65%, catastrophe 62%, superboss 59%, rescue 56%, cosmic 52%, investigation 47%, mental 45%, magic 44%.

## Offerte (stessa generazione per tutte le strategie fino alla prima scelta divergente; dati della strategia Random)

- Offerte generate: 50.000; con ≥ 3 identità eleggibili: 100.0%; fallback: 0.00%; offerte vuote: 0.

| Coppia di dimensioni | Frequenza |
|---|---|
| power + universe | 6.86% |
| origin + universe | 6.40% |
| origin + power | 6.13% |
| origin + role | 5.93% |
| power + role | 5.77% |
| role + universe | 5.56% |
| powerTier + universe | 5.31% |
| power + powerTier | 5.21% |
| faction + universe | 4.92% |
| origin + powerTier | 4.81% |
| faction + origin | 4.75% |
| faction + power | 4.71% |
| powerTier + role | 4.28% |
| alignment + power | 4.23% |
| faction + role | 4.10% |
| alignment + universe | 3.98% |
| faction + powerTier | 3.80% |
| alignment + origin | 3.78% |
| alignment + role | 3.31% |
| alignment + powerTier | 3.24% |
| alignment + faction | 2.93% |

## Utilizzo degli eroi (percentuale di draft in cui l’identità è scelta)

| Identità | Worst | Random | Overall greedy | Role greedy | Balanced | Ruolo più usato (Balanced) |
|---|---|---|---|---|---|---|
| Regina Nox | 0.7% | 2.7% | 15.6% | 1.8% | 6.2% | specialist |
| Tor-Velun | 0.3% | 1.9% | 10.1% | 1.0% | 5.8% | tank |
| Meridiana | 0.3% | 2.0% | 10.9% | 4.6% | 5.6% | strategist |
| Astra Nova | 0.7% | 2.5% | 6.6% | 6.4% | 5.5% | assault |
| Kor-Vath | 0.1% | 1.6% | 0.8% | 6.7% | 5.1% | tank |
| Ingegno | 1.0% | 2.8% | 10.0% | 2.7% | 5.0% | strategist |
| Ysel | 0.0% | 1.4% | 9.5% | 0.9% | 5.0% | strategist |
| Abissa | 0.4% | 2.0% | 9.1% | 0.5% | 4.4% | strategist |
| Ul-Mar | 2.1% | 1.7% | 3.4% | 0.5% | 4.4% | strategist |
| Martello | 0.1% | 2.4% | 2.2% | 0.8% | 4.4% | tank |
| Gigante Rossa | 2.6% | 2.1% | 6.1% | 2.8% | 4.3% | assault |
| Ammiraglio Sereno | 0.4% | 1.7% | 2.4% | 4.4% | 4.3% | strategist |
| Barbagianni | 0.1% | 1.3% | 0.0% | 2.5% | 4.0% | strategist |
| Cifra | 0.4% | 1.5% | 0.0% | 0.7% | 3.7% | strategist |
| Vecchio Faggio | 1.4% | 1.6% | 0.5% | 0.8% | 3.7% | tank |
| Zolfo | 1.1% | 1.9% | 7.4% | 0.8% | 3.7% | assault |
| Madama Cromo | 1.4% | 1.7% | 2.5% | 5.6% | 3.6% | strategist |
| Capitana Ventura | 1.3% | 1.8% | 5.1% | 1.8% | 3.5% | strategist |
| Scettro | 1.3% | 1.9% | 0.9% | 2.1% | 3.4% | strategist |
| Bussola | 0.3% | 1.8% | 0.3% | 4.8% | 3.4% | strategist |
| Diga | 0.5% | 1.9% | 3.2% | 3.3% | 3.4% | tank |
| Firn | 0.1% | 1.9% | 0.0% | 1.6% | 3.3% | strategist |
| Morva | 0.4% | 1.9% | 6.8% | 2.5% | 3.1% | assault |
| Voce Guida | 0.1% | 1.4% | 0.8% | 0.7% | 3.1% | strategist |
| Glossa | 0.3% | 1.6% | 0.0% | 0.6% | 3.1% | strategist |
| Esattore | 0.4% | 2.0% | 1.8% | 1.6% | 3.1% | tank |
| Re Basalto | 1.0% | 1.9% | 2.8% | 3.5% | 3.0% | tank |
| Fucina | 1.8% | 1.9% | 11.9% | 0.2% | 3.0% | support |
| Ceralacca | 0.3% | 1.6% | 1.9% | 1.3% | 3.0% | support |
| Bisestile | 0.3% | 1.0% | 0.1% | 1.3% | 2.9% | tank |
| Carezza | 1.3% | 1.0% | 7.4% | 3.4% | 2.9% | support |
| Locomotiva | 0.2% | 1.8% | 0.0% | 0.9% | 2.8% | tank |
| Cambiale | 0.5% | 1.3% | 5.1% | 3.7% | 2.8% | strategist |
| Caveau | 1.3% | 1.6% | 0.1% | 4.1% | 2.7% | tank |
| Suggeritore | 0.0% | 1.5% | 1.9% | 2.1% | 2.6% | strategist |
| Sussurro | 0.8% | 1.5% | 1.4% | 0.6% | 2.6% | strategist |
| Menhir | 0.3% | 1.7% | 0.0% | 2.3% | 2.6% | tank |
| Colosso d'Acciaio | 0.1% | 1.8% | 0.9% | 6.6% | 2.6% | tank |
| Falena | 0.0% | 1.2% | 1.1% | 0.9% | 2.6% | assault |
| Interruttore | 0.9% | 1.4% | 4.9% | 3.4% | 2.6% | specialist |
| Bidello | 1.6% | 2.6% | 0.1% | 1.4% | 2.5% | tank |
| Trefauci | 0.1% | 1.6% | 0.0% | 1.0% | 2.5% | tank |
| Gorgo | 1.9% | 1.8% | 0.7% | 0.3% | 2.5% | tank |
| Astrolabio | 0.2% | 1.3% | 3.9% | 1.6% | 2.5% | specialist |
| Mangiaspade | 0.1% | 1.6% | 0.4% | 0.5% | 2.5% | tank |
| Ferro Freddo | 0.1% | 1.2% | 3.7% | 0.3% | 2.5% | tank |
| Grandine | 0.1% | 1.3% | 2.9% | 1.7% | 2.4% | assault |
| Buriana | 0.5% | 1.3% | 0.6% | 1.7% | 2.4% | assault |
| Coincidenza | 0.1% | 1.5% | 0.1% | 1.3% | 2.4% | strategist |
| Trebbiatrice | 1.5% | 1.8% | 0.1% | 1.8% | 2.4% | assault |
| Orizzonte | 0.9% | 2.1% | 3.3% | 0.6% | 2.3% | assault |
| Matriarca Umrith | 0.9% | 1.6% | 0.5% | 3.0% | 2.3% | support |
| Cercapersone | 1.1% | 1.6% | 0.0% | 0.5% | 2.3% | support |
| Esca | 0.4% | 1.6% | 0.0% | 2.1% | 2.3% | support |
| Fossile | 1.6% | 2.0% | 0.1% | 3.7% | 2.3% | strategist |
| Segugio | 0.1% | 1.6% | 0.5% | 0.2% | 2.2% | assault |
| Oen-Sa | 0.3% | 1.6% | 0.6% | 1.6% | 2.2% | support |
| Polena | 0.1% | 1.2% | 0.2% | 1.0% | 2.2% | tank |
| Argano | 0.4% | 1.8% | 2.4% | 0.1% | 2.2% | tank |
| Pila | 1.1% | 1.7% | 1.2% | 0.1% | 2.1% | tank |
| Vela Solare | 2.6% | 2.6% | 0.8% | 0.6% | 2.1% | support |
| Eone | 0.4% | 1.3% | 1.9% | 0.8% | 2.1% | strategist |
| Doppiofondo | 0.5% | 1.7% | 0.4% | 3.1% | 2.1% | strategist |
| Lega | 2.7% | 1.9% | 3.5% | 1.2% | 2.1% | tank |
| Contatore | 0.6% | 1.9% | 1.2% | 0.7% | 2.1% | strategist |
| Lama Neon | 0.3% | 1.4% | 2.6% | 3.3% | 2.1% | specialist |
| Divoratrice | 2.1% | 2.5% | 7.0% | 5.1% | 2.1% | assault |
| Sonda | 1.4% | 1.8% | 2.7% | 2.0% | 2.0% | specialist |
| Sala d'Attesa | 4.1% | 1.8% | 0.0% | 1.9% | 2.0% | support |
| Vesk | 0.9% | 1.5% | 3.3% | 4.9% | 2.0% | assault |
| Velo | 0.1% | 1.3% | 2.6% | 1.9% | 2.0% | specialist |
| Sfratto | 0.7% | 1.1% | 6.1% | 0.5% | 2.0% | assault |
| Gramigna | 0.3% | 1.7% | 1.3% | 4.0% | 2.0% | tank |
| Narvalo | 0.1% | 1.5% | 0.1% | 0.1% | 2.0% | tank |
| Mastino | 1.6% | 1.7% | 0.1% | 1.3% | 2.0% | assault |
| Re Frattura | 1.3% | 1.1% | 6.4% | 0.6% | 2.0% | strategist |
| Micelia | 0.0% | 1.2% | 1.1% | 0.2% | 2.0% | strategist |
| Capolinea | 0.1% | 1.3% | 1.9% | 3.9% | 2.0% | strategist |
| Marconista | 0.4% | 1.4% | 1.2% | 1.7% | 2.0% | strategist |
| Lanterna | 0.9% | 1.1% | 0.4% | 2.4% | 1.9% | specialist |
| Blindato | 0.7% | 1.5% | 3.9% | 4.1% | 1.9% | tank |
| Cavallone | 0.4% | 1.4% | 0.1% | 0.5% | 1.9% | tank |
| Veth-Kar | 0.5% | 1.5% | 5.1% | 1.8% | 1.9% | assault |
| Mira-Esh | 0.1% | 1.1% | 2.4% | 3.6% | 1.9% | specialist |
| Censore | 1.2% | 1.3% | 0.4% | 0.2% | 1.9% | strategist |
| Pilastro | 1.1% | 1.4% | 0.0% | 2.3% | 1.9% | tank |
| Risorgiva | 2.1% | 1.3% | 0.6% | 0.3% | 1.9% | support |
| Rumore Bianco | 1.1% | 2.1% | 0.0% | 0.7% | 1.8% | specialist |
| Madre Aurel | 1.0% | 1.1% | 0.2% | 4.8% | 1.8% | support |
| Cimice | 0.1% | 1.4% | 1.0% | 2.9% | 1.8% | specialist |
| Giocoliera | 0.4% | 1.1% | 6.3% | 2.2% | 1.8% | assault |
| Santona | 1.4% | 1.5% | 0.6% | 1.5% | 1.8% | support |
| Risacca | 3.4% | 1.1% | 0.5% | 0.7% | 1.8% | assault |
| Doc Sutura | 0.9% | 1.9% | 0.0% | 8.0% | 1.8% | support |
| Vecchia Salmastra | 0.8% | 1.7% | 0.0% | 1.4% | 1.8% | strategist |
| Vibrato | 0.8% | 1.1% | 4.4% | 0.2% | 1.8% | assault |
| Zavorra | 0.4% | 1.6% | 2.9% | 0.2% | 1.8% | tank |
| Riscatto | 0.7% | 1.3% | 0.9% | 1.6% | 1.7% | support |
| Quadrante | 0.7% | 1.6% | 2.1% | 3.4% | 1.7% | strategist |
| Corallina | 0.6% | 1.5% | 1.4% | 3.1% | 1.7% | tank |
| Egida | 2.9% | 2.1% | 0.0% | 0.8% | 1.7% | tank |
| Ambra | 0.1% | 1.2% | 2.7% | 1.9% | 1.7% | support |
| Zenit | 0.1% | 1.3% | 2.2% | 0.9% | 1.7% | assault |
| Clessidra | 1.4% | 1.1% | 0.7% | 1.3% | 1.7% | support |
| Galaverna | 1.5% | 1.9% | 0.9% | 0.2% | 1.7% | support |
| Vedetta | 0.1% | 1.2% | 0.1% | 0.4% | 1.7% | assault |
| Becchino | 3.1% | 2.4% | 0.6% | 0.7% | 1.6% | strategist |
| Nonno Tuono | 0.7% | 1.8% | 0.1% | 0.5% | 1.6% | assault |
| Contrafforte | 1.4% | 2.0% | 0.1% | 1.1% | 1.6% | tank |
| Slavina | 0.4% | 1.3% | 0.0% | 0.5% | 1.6% | tank |
| Krill | 1.4% | 1.3% | 6.4% | 0.6% | 1.6% | tank |
| Giostraia | 0.9% | 1.3% | 3.4% | 0.6% | 1.6% | assault |
| Lampara | 2.5% | 1.8% | 3.0% | 0.5% | 1.6% | assault |
| Chiglia | 0.5% | 1.1% | 0.2% | 4.9% | 1.6% | tank |
| Idrante | 1.6% | 1.6% | 0.0% | 0.3% | 1.6% | support |
| Galleria | 0.4% | 1.3% | 1.3% | 0.9% | 1.6% | assault |
| Soglia | 2.1% | 1.7% | 0.4% | 0.3% | 1.6% | support |
| Cursore | 0.9% | 1.2% | 1.6% | 0.8% | 1.6% | specialist |
| Gargolla | 0.4% | 1.4% | 2.1% | 1.2% | 1.6% | assault |
| Passeggero | 0.4% | 1.1% | 0.3% | 1.3% | 1.6% | specialist |
| Fratello Sale | 1.1% | 2.4% | 0.1% | 0.3% | 1.6% | support |
| Titanella | 0.2% | 1.3% | 0.0% | 1.8% | 1.5% | tank |
| Gelicidio | 0.5% | 1.3% | 5.8% | 5.8% | 1.5% | specialist |
| Thessik | 0.9% | 1.6% | 1.4% | 2.2% | 1.5% | specialist |
| Scaleno | 2.8% | 1.6% | 0.0% | 1.1% | 1.5% | specialist |
| Emicrania | 0.4% | 0.9% | 0.3% | 3.2% | 1.5% | assault |
| Ultima Corsa | 1.3% | 1.3% | 5.9% | 2.7% | 1.5% | assault |
| Carceriera Othul | 3.9% | 2.2% | 0.0% | 1.5% | 1.5% | support |
| Banchiera | 1.5% | 2.0% | 0.0% | 3.2% | 1.5% | strategist |
| Faro | 1.5% | 1.6% | 6.7% | 0.9% | 1.5% | strategist |
| Pendolo | 1.4% | 1.9% | 0.5% | 0.4% | 1.5% | tank |
| Vischio | 2.1% | 1.8% | 0.0% | 0.9% | 1.5% | assault |
| Obliteratrice | 3.1% | 2.2% | 6.2% | 1.0% | 1.5% | assault |
| Airone Bianco | 0.2% | 1.1% | 0.0% | 4.8% | 1.5% | support |
| Chiromante | 0.2% | 1.4% | 0.0% | 0.1% | 1.5% | specialist |
| Insonnia | 5.8% | 2.1% | 5.6% | 1.0% | 1.5% | support |
| Quiete | 1.3% | 1.8% | 0.3% | 0.3% | 1.5% | support |
| Prestanome | 0.8% | 1.2% | 2.6% | 2.6% | 1.4% | specialist |
| Sinapsi | 0.9% | 1.2% | 0.0% | 0.8% | 1.4% | strategist |
| Sonnambula | 1.0% | 1.4% | 0.0% | 0.5% | 1.4% | specialist |
| Brakk | 0.1% | 1.3% | 0.0% | 1.3% | 1.4% | tank |
| Gravis | 0.9% | 1.6% | 1.6% | 0.2% | 1.4% | tank |
| Ruspa | 0.4% | 1.4% | 0.1% | 2.5% | 1.4% | assault |
| Ruggine | 3.4% | 1.7% | 0.7% | 0.2% | 1.4% | tank |
| Ottavia | 1.1% | 1.4% | 0.3% | 1.1% | 1.3% | specialist |
| Leva | 0.4% | 1.3% | 3.8% | 0.3% | 1.3% | specialist |
| Pulviscolo | 3.1% | 1.2% | 1.6% | 0.3% | 1.3% | support |
| Calamita | 5.5% | 1.8% | 0.5% | 0.3% | 1.3% | assault |
| Disturbo | 0.1% | 1.2% | 0.0% | 0.2% | 1.3% | specialist |
| Refuso | 0.5% | 1.3% | 0.0% | 0.9% | 1.3% | specialist |
| Necrologio | 0.9% | 1.1% | 3.6% | 0.5% | 1.3% | strategist |
| Circuito | 0.9% | 1.1% | 0.0% | 3.7% | 1.3% | specialist |
| Calice | 0.9% | 1.3% | 2.5% | 0.5% | 1.3% | specialist |
| Cardo | 0.3% | 1.3% | 0.0% | 0.5% | 1.3% | specialist |
| Morena | 4.0% | 1.9% | 0.0% | 2.9% | 1.3% | tank |
| Tagliola | 0.7% | 1.3% | 0.0% | 3.3% | 1.3% | assault |
| Salterio | 1.5% | 1.6% | 0.0% | 4.9% | 1.3% | support |
| Balestriera Ilse | 1.0% | 1.7% | 3.8% | 0.9% | 1.3% | specialist |
| Gemma | 7.0% | 1.7% | 0.0% | 0.5% | 1.3% | support |
| Bombo | 3.5% | 1.6% | 0.0% | 1.5% | 1.3% | tank |
| Dravh | 1.8% | 1.5% | 0.7% | 0.3% | 1.3% | tank |
| Megafono | 1.9% | 1.5% | 7.3% | 0.2% | 1.3% | assault |
| Deltaplano | 0.7% | 2.0% | 0.0% | 0.1% | 1.2% | specialist |
| Faglia | 0.4% | 1.5% | 0.0% | 1.6% | 1.2% | assault |
| Ala Cremisi | 1.3% | 0.9% | 0.9% | 3.5% | 1.2% | specialist |
| Edera | 2.4% | 1.7% | 0.4% | 0.1% | 1.2% | tank |
| Scialuppa | 3.2% | 2.2% | 1.2% | 0.8% | 1.2% | support |
| Letargo | 1.7% | 1.3% | 0.0% | 1.9% | 1.2% | support |
| Semaforo | 1.0% | 1.4% | 0.7% | 1.7% | 1.2% | assault |
| Turbina | 0.5% | 1.4% | 5.9% | 0.9% | 1.2% | assault |
| Cartografa | 0.9% | 1.3% | 0.5% | 1.0% | 1.2% | strategist |
| Cavaliere Runico | 0.7% | 1.3% | 0.0% | 1.7% | 1.2% | tank |
| Cervo Bianco | 4.7% | 2.5% | 8.6% | 0.7% | 1.2% | support |
| Lucerna | 1.0% | 1.6% | 0.0% | 0.4% | 1.2% | support |
| Eclittica | 0.2% | 1.0% | 0.0% | 2.3% | 1.2% | specialist |
| Silenzio | 1.8% | 1.8% | 0.0% | 4.5% | 1.2% | support |
| Lampadina | 2.8% | 1.7% | 0.0% | 2.5% | 1.2% | strategist |
| Barlume | 1.2% | 1.5% | 3.9% | 1.4% | 1.1% | support |
| Comare Malocchio | 0.3% | 1.3% | 0.0% | 0.4% | 1.1% | strategist |
| Salvavita | 0.8% | 1.7% | 0.1% | 1.7% | 1.1% | tank |
| Tregua | 0.1% | 1.1% | 0.0% | 0.7% | 1.1% | support |
| Coro | 0.9% | 1.4% | 0.2% | 0.6% | 1.1% | strategist |
| Riflessa | 2.9% | 2.1% | 5.3% | 0.4% | 1.1% | specialist |
| Almanacco | 0.1% | 1.2% | 0.4% | 1.0% | 1.1% | strategist |
| Anatema | 0.4% | 1.1% | 5.0% | 2.0% | 1.1% | assault |
| Trapezista | 0.9% | 1.7% | 0.2% | 0.7% | 1.1% | support |
| Solitario | 0.3% | 1.5% | 0.2% | 1.1% | 1.1% | assault |
| Paravento | 1.5% | 1.5% | 1.5% | 1.1% | 1.1% | tank |
| Fosforo | 0.4% | 1.0% | 0.0% | 0.3% | 1.1% | specialist |
| Stoppino | 2.6% | 1.9% | 0.0% | 0.2% | 1.1% | tank |
| Viatico | 0.4% | 1.4% | 0.0% | 2.4% | 1.1% | support |
| Bastione | 0.2% | 1.0% | 0.0% | 3.2% | 1.1% | tank |
| Isobara | 3.3% | 1.3% | 1.9% | 0.2% | 1.1% | strategist |
| Zecca | 3.1% | 1.6% | 0.0% | 0.5% | 1.1% | specialist |
| Cometa | 0.1% | 1.2% | 0.9% | 0.8% | 1.1% | assault |
| Sargasso | 6.5% | 1.8% | 1.8% | 4.0% | 1.1% | specialist |
| Talpa | 1.5% | 1.7% | 0.3% | 0.7% | 1.1% | specialist |
| Pettegola | 0.1% | 1.2% | 0.0% | 0.8% | 1.1% | strategist |
| Bonaccia | 1.1% | 0.9% | 0.0% | 0.8% | 1.1% | support |
| Gelo | 1.8% | 1.6% | 3.7% | 0.1% | 1.0% | assault |
| Strega di Cenere | 0.4% | 0.8% | 0.4% | 3.8% | 1.0% | strategist |
| Asteroide | 0.0% | 1.7% | 0.0% | 1.4% | 1.0% | tank |
| Bruma | 2.4% | 1.6% | 1.5% | 2.0% | 1.0% | strategist |
| Respingente | 2.0% | 2.1% | 0.0% | 4.4% | 1.0% | tank |
| Pantegana | 1.4% | 0.9% | 1.5% | 3.0% | 1.0% | specialist |
| Plotone | 3.0% | 1.9% | 0.0% | 0.1% | 1.0% | tank |
| Linfa | 5.0% | 1.8% | 0.0% | 5.8% | 1.0% | support |
| Scheggia | 2.4% | 1.1% | 0.8% | 1.0% | 1.0% | specialist |
| Maestrale | 1.0% | 1.2% | 0.0% | 0.8% | 1.0% | assault |
| Voltaria | 2.5% | 1.8% | 1.9% | 7.3% | 1.0% | assault |
| Stormo | 1.6% | 1.6% | 0.9% | 0.4% | 1.0% | specialist |
| Bordone | 1.0% | 1.8% | 0.0% | 2.5% | 1.0% | tank |
| Scia | 0.5% | 1.0% | 0.1% | 4.7% | 1.0% | specialist |
| Arcanista Veyra | 0.4% | 1.2% | 0.1% | 2.1% | 1.0% | support |
| Seppia | 1.4% | 1.0% | 0.0% | 0.2% | 1.0% | specialist |
| Mongolfiera | 1.1% | 1.5% | 0.0% | 3.6% | 1.0% | support |
| Mirino | 0.8% | 1.9% | 0.5% | 0.9% | 1.0% | specialist |
| Asceta Ilun | 0.5% | 1.1% | 1.5% | 1.0% | 1.0% | support |
| Tendone | 3.4% | 1.6% | 0.0% | 3.0% | 1.0% | support |
| Traghettatore | 1.8% | 1.9% | 5.9% | 0.2% | 0.9% | strategist |
| Messaggera Tal | 1.5% | 1.5% | 0.0% | 0.3% | 0.9% | support |
| Pantomima | 1.7% | 1.3% | 0.4% | 0.6% | 0.9% | specialist |
| Rovo | 5.2% | 2.2% | 2.7% | 0.5% | 0.9% | support |
| Nulla | 7.3% | 2.2% | 2.1% | 0.1% | 0.9% | specialist |
| Portinaia | 0.9% | 1.2% | 0.1% | 0.4% | 0.9% | support |
| Parelio | 2.4% | 1.2% | 3.1% | 0.8% | 0.9% | assault |
| Bordata | 2.0% | 1.1% | 0.2% | 0.4% | 0.9% | assault |
| Inquisitrice Saal | 0.1% | 1.1% | 0.1% | 0.3% | 0.9% | specialist |
| Chiocciola | 5.1% | 2.0% | 8.2% | 1.0% | 0.9% | specialist |
| Lupo d'Argento | 0.9% | 2.0% | 0.0% | 1.3% | 0.9% | assault |
| Antenna | 1.2% | 1.7% | 0.0% | 0.5% | 0.9% | support |
| Fondale | 2.1% | 1.7% | 0.0% | 1.1% | 0.9% | support |
| Cantore Profondo | 0.2% | 1.3% | 0.0% | 0.3% | 0.9% | support |
| Scriba Oren | 0.2% | 0.9% | 1.3% | 0.4% | 0.9% | strategist |
| Scarica | 2.1% | 1.3% | 0.3% | 2.1% | 0.9% | assault |
| Golem di Fonte | 0.4% | 1.3% | 0.0% | 4.5% | 0.9% | tank |
| Zephyra | 0.4% | 1.2% | 0.1% | 0.5% | 0.9% | specialist |
| Tecnoprete Ixil | 0.5% | 1.1% | 4.2% | 4.8% | 0.9% | strategist |
| Penombra | 0.8% | 1.0% | 0.3% | 1.7% | 0.9% | specialist |
| Caravella | 2.4% | 1.4% | 2.5% | 3.3% | 0.9% | assault |
| Libeccio | 0.2% | 1.1% | 2.7% | 0.3% | 0.9% | assault |
| Catenaria | 0.6% | 1.1% | 0.7% | 2.3% | 0.9% | assault |
| Vipera | 4.0% | 1.4% | 0.0% | 1.4% | 0.9% | assault |
| Murena | 0.3% | 1.1% | 0.0% | 0.3% | 0.9% | assault |
| Prisma | 2.5% | 1.1% | 0.4% | 0.2% | 0.9% | specialist |
| Lancetta | 0.4% | 1.0% | 0.2% | 0.8% | 0.9% | specialist |
| Imbonitore | 2.3% | 1.5% | 0.0% | 0.6% | 0.9% | strategist |
| Usbergo | 2.5% | 1.8% | 0.0% | 0.3% | 0.8% | tank |
| Cordata | 2.9% | 1.9% | 0.4% | 0.3% | 0.8% | support |
| Panico | 0.8% | 0.9% | 6.2% | 0.4% | 0.8% | specialist |
| Mozzo | 1.4% | 1.3% | 0.0% | 0.3% | 0.8% | specialist |
| Dormiveglia | 0.3% | 1.1% | 1.4% | 0.5% | 0.8% | support |
| Cerino | 2.4% | 0.9% | 0.1% | 1.0% | 0.8% | assault |
| Agente Zero | 0.1% | 0.7% | 2.0% | 1.1% | 0.8% | strategist |
| Mina | 0.8% | 1.2% | 0.6% | 0.4% | 0.8% | assault |
| Entropia | 4.3% | 2.4% | 3.4% | 0.5% | 0.8% | assault |
| Molla | 2.6% | 1.9% | 1.7% | 0.0% | 0.8% | tank |
| Scafandro | 1.1% | 1.5% | 0.0% | 0.3% | 0.8% | support |
| Miraggio | 0.5% | 1.1% | 3.3% | 1.5% | 0.8% | specialist |
| Tramontana | 1.2% | 1.3% | 4.0% | 0.1% | 0.8% | support |
| Inchiostra | 0.8% | 1.2% | 0.8% | 0.4% | 0.8% | support |
| Conchiglia | 2.0% | 1.2% | 0.0% | 1.0% | 0.8% | support |
| Cartapesta | 1.0% | 1.3% | 1.1% | 0.3% | 0.8% | specialist |
| Brace | 0.9% | 0.9% | 2.0% | 3.2% | 0.7% | assault |
| Relitto | 0.6% | 1.1% | 0.0% | 1.1% | 0.7% | tank |
| Nebbia | 0.7% | 1.0% | 0.1% | 0.7% | 0.7% | specialist |
| Perla | 5.0% | 1.6% | 0.0% | 1.3% | 0.7% | support |
| Funambola | 1.3% | 1.6% | 0.0% | 0.4% | 0.7% | specialist |
| Stalattite | 0.9% | 1.5% | 0.0% | 1.4% | 0.7% | support |
| Sorella Lumen | 1.3% | 0.9% | 0.0% | 4.4% | 0.7% | support |
| Ancora | 1.1% | 1.7% | 0.0% | 4.1% | 0.7% | tank |
| Vespa | 0.1% | 1.3% | 0.7% | 0.4% | 0.7% | specialist |
| Fuso | 0.9% | 1.2% | 0.0% | 0.9% | 0.7% | specialist |
| Maschera | 1.8% | 1.1% | 0.1% | 0.3% | 0.7% | specialist |
| Barelliera | 1.6% | 1.1% | 0.0% | 2.3% | 0.7% | support |
| Inquilino | 2.3% | 1.1% | 4.1% | 0.7% | 0.7% | specialist |
| Spettro Lieve | 1.8% | 1.1% | 4.0% | 4.6% | 0.7% | specialist |
| Babau | 0.4% | 1.2% | 0.7% | 0.1% | 0.7% | specialist |
| Mano Lunga | 1.3% | 1.4% | 6.9% | 0.0% | 0.7% | tank |
| Contrattempo | 2.0% | 1.2% | 1.7% | 0.5% | 0.7% | specialist |
| Grimaldello | 0.3% | 1.1% | 0.0% | 0.6% | 0.7% | specialist |
| Riverbero | 1.4% | 1.4% | 0.0% | 0.1% | 0.7% | tank |
| Oracolo Sefira | 1.7% | 1.2% | 0.0% | 4.3% | 0.6% | strategist |
| Muta | 4.5% | 2.3% | 0.0% | 0.4% | 0.6% | specialist |
| Quell | 1.5% | 1.1% | 0.1% | 0.5% | 0.6% | support |
| Cerotto | 3.6% | 1.4% | 0.0% | 1.7% | 0.6% | support |
| Solstizio | 4.1% | 1.6% | 0.0% | 0.5% | 0.6% | support |
| Bullone | 0.9% | 1.1% | 0.0% | 0.7% | 0.6% | support |
| Viandante | 1.6% | 1.4% | 1.9% | 2.5% | 0.6% | specialist |
| Nadir | 0.9% | 1.1% | 0.1% | 0.2% | 0.6% | strategist |
| Chiodo | 3.8% | 1.5% | 0.0% | 0.2% | 0.6% | tank |
| Fessura | 1.6% | 1.1% | 0.2% | 2.0% | 0.6% | specialist |
| Ninnananna | 3.3% | 1.4% | 0.0% | 0.8% | 0.6% | specialist |
| Domatrice Xel | 2.5% | 1.4% | 3.1% | 0.8% | 0.6% | strategist |
| Alchimista Tessa | 1.2% | 1.6% | 1.5% | 0.5% | 0.6% | specialist |
| Ossaia | 3.6% | 1.5% | 0.1% | 0.1% | 0.6% | specialist |
| Memento | 2.3% | 1.4% | 0.3% | 0.3% | 0.6% | support |
| Ritornello | 2.5% | 1.8% | 0.4% | 1.1% | 0.6% | support |
| Soriana | 1.1% | 1.4% | 2.5% | 4.1% | 0.6% | specialist |
| Vincola | 0.9% | 1.1% | 0.0% | 0.5% | 0.6% | strategist |
| Fiocina | 0.6% | 1.1% | 0.3% | 1.3% | 0.6% | assault |
| Neutrino | 2.9% | 1.8% | 0.0% | 0.2% | 0.6% | strategist |
| Lince Grigia | 4.5% | 1.4% | 0.0% | 4.9% | 0.5% | specialist |
| Inerzia | 2.0% | 2.0% | 0.0% | 0.6% | 0.5% | tank |
| Labirinto | 1.6% | 1.3% | 2.4% | 0.4% | 0.5% | strategist |
| Crepaccio | 2.5% | 1.6% | 2.4% | 1.1% | 0.5% | specialist |
| Cronista | 1.3% | 1.2% | 0.1% | 0.5% | 0.5% | strategist |
| Protocollo | 1.1% | 1.2% | 0.1% | 0.5% | 0.5% | specialist |
| Professor Oblio | 0.7% | 0.7% | 0.5% | 1.6% | 0.5% | strategist |
| Ghiandaia | 3.3% | 1.7% | 1.6% | 0.1% | 0.5% | specialist |
| Lusinga | 1.5% | 1.4% | 0.0% | 0.1% | 0.4% | specialist |
| Dottor Morfeo | 2.1% | 1.2% | 2.1% | 0.1% | 0.4% | support |
| Varco | 2.1% | 1.2% | 0.0% | 0.4% | 0.4% | specialist |
| Disgelo | 2.7% | 1.2% | 0.0% | 0.7% | 0.4% | support |
| Spiffero | 0.1% | 0.7% | 0.0% | 0.6% | 0.4% | specialist |
| Abat-jour | 1.7% | 1.0% | 0.0% | 4.2% | 0.4% | support |
| Rintocco | 2.8% | 1.0% | 0.4% | 0.6% | 0.4% | specialist |
| Duna | 2.5% | 0.8% | 1.3% | 0.6% | 0.4% | specialist |
| Brina | 2.0% | 1.3% | 0.0% | 0.1% | 0.4% | support |
| Tessitrice | 4.5% | 1.5% | 0.3% | 0.1% | 0.4% | specialist |
| Polarità | 8.3% | 2.2% | 0.0% | 0.9% | 0.4% | assault |
| Isotopo | 5.6% | 1.6% | 0.2% | 1.6% | 0.4% | assault |
| Specchio | 6.7% | 1.8% | 0.0% | 0.9% | 0.4% | specialist |
| Banchisa | 3.3% | 1.8% | 0.0% | 1.8% | 0.4% | tank |
| Sciame | 3.2% | 1.2% | 2.5% | 0.6% | 0.4% | specialist |
| Siero | 5.1% | 1.5% | 0.0% | 0.6% | 0.3% | specialist |
| Malasorte | 3.9% | 1.2% | 0.0% | 0.1% | 0.3% | specialist |
| Gabbiano | 0.5% | 1.4% | 0.0% | 0.1% | 0.3% | support |
| Scalpello | 2.5% | 2.1% | 0.4% | 0.3% | 0.3% | tank |
| Babele | 0.9% | 1.1% | 0.0% | 0.2% | 0.3% | strategist |
| Elementa | 0.9% | 0.9% | 0.0% | 0.2% | 0.3% | assault |
| Vetraia | 2.9% | 1.4% | 0.2% | 0.1% | 0.3% | support |
| Sirena | 6.0% | 1.5% | 0.0% | 1.2% | 0.2% | support |
| Raxa | 2.5% | 1.2% | 0.0% | 0.2% | 0.2% | specialist |
| Spora | 4.2% | 1.5% | 0.1% | 0.2% | 0.2% | specialist |
| Fuliggine | 2.5% | 1.2% | 0.0% | 0.1% | 0.1% | specialist |
| Diapason | 2.9% | 0.8% | 0.1% | 1.6% | 0.1% | support |

## Oracle (ricerca offline, intero catalogo)

Successi attesi e P(100-0) sono medie su 200 partite di prova, con le abilità speciali assegnate al meglio in ognuna.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Tor-Velun (assault), Sala d'Attesa (support), Capolinea (strategist), Brakk (tank), Thessik (specialist) | Tor-Velun | 99.00 | 33.535% |
| 2 | Interruttore (specialist), Madre Aurel (support), Astra Nova (assault), Kor-Vath (tank), Ammiraglio Sereno (strategist) | Kor-Vath | 99.00 | 33.535% |
| 3 | Ceralacca (support), Tor-Velun (tank), Regina Nox (specialist), Vesk (assault), Sussurro (strategist) | Tor-Velun | 99.00 | 33.523% |
| 4 | Dottor Morfeo (support), Brakk (tank), Tor-Velun (assault), Regina Nox (specialist), Ul-Mar (strategist) | Tor-Velun | 99.00 | 33.513% |
| 5 | Cambiale (strategist), Ceralacca (support), Tor-Velun (tank), Scaleno (specialist), Vesk (assault) | Tor-Velun | 99.00 | 33.457% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 53. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **194/200** (tutto l’archivio).
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **102/200**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Frana sul villaggio di montagna | rescue | Bastione (51) | +99.5% | Regina Nox (64) | +0.0% |
| Il quartiere sommerso | rescue | Scia (52) | +99.4% | Regina Nox (64) | +0.0% |
| Incubo collettivo | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |
| Lo specchio che inghiotte | magic | Arcanista Veyra (52) | +99.4% | Regina Nox (64) | +0.0% |
| Il bosco degli spiriti inquieti | magic | Santona (51) | +99.4% | Regina Nox (64) | +0.0% |
| La palestra dei campioni caduti | combat | Trebbiatrice (51) | +99.4% | Regina Nox (64) | +0.0% |
| La maledizione del villaggio | magic | Santona (51) | +99.4% | Regina Nox (64) | +0.0% |
| Il contagio della rabbia | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022, D-077, D-081, D-082, D-086 e D-087.
