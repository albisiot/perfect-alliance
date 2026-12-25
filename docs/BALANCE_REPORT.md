# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-25.

- Ruleset `0.7.0-s99`, motore `1.3.0`, dati `0.15.0`.
- Catalogo: 315 varianti, 312 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.5 + 0.5 × affinità/100, ruolo non chiave ×0.8, distacco ×2 attorno a 65 (D-081).
- Probabilità: logistic((score − difficoltà − 5.6) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie; Worst solo i primi 2000); durata totale 903.7 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 60, affinità 80, nessun tag/potere/sinergia) e sceglie il capitano migliore; Worst usa la stessa stima ma prende apposta la scelta peggiore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Worst | 100.00% | 17.51 | 17.45 | 9.00 | 5 | 11 | 17 | 23 | 34 | 0.00% | 0.00% | 0.00% | 0.00% | 2.62e-55 |
| Random | 100.00% | 54.66 | 54.67 | 15.66 | 29 | 44 | 55 | 66 | 80 | 0.76% | 0.12% | 0.02% | 0.00% | 3.75e-5 |
| Overall greedy | 100.00% | 69.01 | 68.99 | 14.38 | 44 | 59 | 70 | 80 | 91 | 6.70% | 1.97% | 0.28% | 0.08% | 7.26e-4 |
| Role greedy | 100.00% | 75.54 | 75.52 | 12.36 | 54 | 67 | 76 | 85 | 95 | 13.52% | 5.07% | 0.88% | 0.26% | 0.294% |
| Balanced | 100.00% | 87.71 | 87.72 | 7.94 | 73 | 83 | 89 | 94 | 98 | 46.97% | 21.67% | 4.31% | 1.60% | 1.520% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 50–70 (D-081) | 54.66 | raggiunto |
| Balanced vs random | ≥ +20 (D-081) | +33.04 | raggiunto |
| Forbice delle squadre a caso (P95 − P5) | ≥ 35 (D-081) | 51 | raggiunto |
| Forbice delle squadre ragionate (P95 − P5) | ≥ 20 (D-081) | 25 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +18.70 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.60% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 1.60% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 13.06 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 193/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Worst | 161.03 | 9.90 |
| Random | 42.50 | 13.06 |
| Overall greedy | 45.79 | 12.31 |
| Role greedy | 41.70 | 11.63 |
| Balanced | 229.10 | 10.68 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Worst | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|---|
| combat (25) | 9.7% / 9.7% | 53.2% / 53.2% | 67.9% / 67.9% | 74.6% / 74.6% | 92.0% / 92.0% |
| rescue (15) | 28.9% / 28.8% | 76.6% / 76.5% | 86.5% / 86.4% | 91.8% / 91.8% | 97.3% / 97.4% |
| infiltration (10) | 22.2% / 22.3% | 56.5% / 56.6% | 75.3% / 75.3% | 83.5% / 83.4% | 86.8% / 86.6% |
| investigation (10) | 25.7% / 25.7% | 65.9% / 65.9% | 76.9% / 76.9% | 86.7% / 86.8% | 93.1% / 93.1% |
| magic (10) | 19.2% / 19.0% | 47.5% / 47.4% | 62.1% / 61.9% | 67.9% / 67.8% | 81.1% / 81.1% |
| cosmic (10) | 18.1% / 18.1% | 50.0% / 49.9% | 72.9% / 72.8% | 68.8% / 68.8% | 82.7% / 82.7% |
| mental (10) | 17.0% / 16.9% | 48.5% / 48.4% | 59.3% / 59.3% | 71.5% / 71.5% | 87.5% / 87.5% |
| catastrophe (5) | 6.8% / 6.4% | 37.1% / 37.3% | 48.9% / 48.9% | 61.2% / 61.4% | 77.6% / 77.8% |
| superboss (5) | 3.8% / 3.9% | 23.8% / 23.7% | 39.5% / 39.6% | 44.0% / 44.1% | 62.1% / 62.1% |

## Duo dinamici (D-086)

In 2 round a partita l’offerta contiene il compagno di un eroe già scelto. Se ognuno dei due è in uno dei suoi 2 ruoli migliori il duo è attivo: 2 punti in ogni missione e altri 8 nelle due categorie della sua mossa.

| Strategia | Draft con un duo | Con un duo attivo | Con due o più attivi | Missioni con mossa attiva (media) | Successi medi con duo attivo | Senza |
|---|---|---|---|---|---|---|
| Worst | 3.3% | 0.4% | 0.0% | 0.1 | 30.86 | 17.47 |
| Random | 22.2% | 17.9% | 0.9% | 4.3 | 67.87 | 51.79 |
| Overall greedy | 25.4% | 23.3% | 1.2% | 4.9 | 80.05 | 65.65 |
| Role greedy | 24.8% | 24.7% | 1.7% | 5.8 | 84.26 | 72.67 |
| Balanced | 83.9% | 81.8% | 24.2% | 22.3 | 88.72 | 83.18 |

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
| Regina Nox | 0.5% | 2.6% | 16.4% | 1.9% | 6.7% | specialist |
| Meridiana | 0.1% | 2.1% | 11.4% | 4.9% | 6.6% | strategist |
| Tor-Velun | 0.5% | 1.9% | 10.4% | 1.0% | 6.2% | tank |
| Ysel | 0.0% | 1.7% | 10.2% | 1.1% | 5.8% | strategist |
| Ingegno | 1.0% | 2.9% | 11.1% | 3.3% | 5.7% | tank |
| Kor-Vath | 0.1% | 1.7% | 0.9% | 7.8% | 5.2% | tank |
| Astra Nova | 0.9% | 2.4% | 7.0% | 6.9% | 4.9% | assault |
| Ul-Mar | 2.1% | 2.2% | 3.5% | 1.0% | 4.9% | strategist |
| Ammiraglio Sereno | 0.4% | 1.8% | 2.6% | 5.1% | 4.8% | strategist |
| Martello | 0.0% | 2.5% | 2.1% | 0.9% | 4.5% | tank |
| Abissa | 0.6% | 2.3% | 9.2% | 0.6% | 4.4% | strategist |
| Gigante Rossa | 1.9% | 2.3% | 6.5% | 2.9% | 4.3% | assault |
| Barbagianni | 0.1% | 1.4% | 0.0% | 3.8% | 4.3% | strategist |
| Vecchio Faggio | 1.1% | 2.0% | 0.9% | 1.9% | 4.1% | tank |
| Madama Cromo | 1.7% | 1.9% | 2.6% | 5.4% | 4.0% | strategist |
| Cifra | 0.5% | 1.6% | 0.0% | 0.9% | 4.0% | strategist |
| Zolfo | 1.0% | 1.7% | 7.5% | 1.1% | 4.0% | assault |
| Capitana Ventura | 1.3% | 1.8% | 6.0% | 2.2% | 4.0% | strategist |
| Diga | 0.3% | 2.0% | 3.1% | 3.7% | 3.8% | tank |
| Fucina | 1.3% | 2.3% | 13.0% | 0.3% | 3.6% | support |
| Glossa | 0.1% | 1.8% | 0.0% | 0.7% | 3.5% | strategist |
| Morva | 0.4% | 2.1% | 6.8% | 2.7% | 3.5% | assault |
| Ceralacca | 0.4% | 1.5% | 1.8% | 1.3% | 3.4% | support |
| Esattore | 0.3% | 2.4% | 2.5% | 1.9% | 3.4% | tank |
| Voce Guida | 0.4% | 1.5% | 1.1% | 0.9% | 3.3% | strategist |
| Suggeritore | 0.1% | 1.5% | 2.4% | 3.0% | 3.3% | strategist |
| Orizzonte | 1.0% | 2.4% | 3.3% | 0.7% | 3.3% | assault |
| Locomotiva | 0.1% | 1.8% | 0.0% | 0.9% | 3.2% | tank |
| Bisestile | 0.1% | 1.0% | 0.0% | 1.9% | 3.2% | tank |
| Carezza | 0.9% | 1.3% | 7.3% | 3.7% | 3.1% | support |
| Caveau | 1.1% | 1.7% | 0.1% | 4.4% | 3.1% | tank |
| Astrolabio | 0.3% | 1.5% | 4.2% | 2.0% | 3.0% | specialist |
| Cambiale | 0.7% | 1.5% | 4.7% | 4.2% | 3.0% | strategist |
| Firn | 0.4% | 1.9% | 0.0% | 2.2% | 2.9% | strategist |
| Ferro Freddo | 0.1% | 1.4% | 5.1% | 0.4% | 2.9% | tank |
| Sussurro | 0.9% | 1.8% | 2.0% | 0.7% | 2.9% | strategist |
| Menhir | 0.2% | 1.6% | 0.0% | 2.4% | 2.9% | tank |
| Re Basalto | 0.8% | 1.8% | 2.6% | 3.2% | 2.8% | tank |
| Bidello | 1.5% | 2.7% | 0.2% | 1.5% | 2.8% | tank |
| Grandine | 0.1% | 1.5% | 3.0% | 2.2% | 2.8% | assault |
| Falena | 0.0% | 1.2% | 1.4% | 1.3% | 2.7% | assault |
| Oen-Sa | 0.2% | 1.4% | 0.5% | 1.8% | 2.7% | support |
| Colosso d'Acciaio | 0.2% | 1.7% | 1.1% | 6.6% | 2.6% | tank |
| Matriarca Umrith | 1.4% | 2.0% | 0.5% | 3.6% | 2.6% | strategist |
| Interruttore | 0.8% | 1.8% | 5.1% | 4.0% | 2.6% | specialist |
| Lega | 3.1% | 1.8% | 4.1% | 1.3% | 2.6% | tank |
| Doppiofondo | 0.6% | 1.9% | 0.1% | 3.7% | 2.5% | strategist |
| Gorgo | 1.9% | 1.7% | 0.9% | 0.4% | 2.5% | tank |
| Coincidenza | 0.3% | 1.4% | 0.1% | 1.8% | 2.5% | strategist |
| Capolinea | 0.3% | 1.4% | 2.0% | 3.8% | 2.5% | strategist |
| Buriana | 1.0% | 1.5% | 0.8% | 2.1% | 2.4% | assault |
| Pila | 1.1% | 2.1% | 1.5% | 0.1% | 2.4% | tank |
| Vecchia Salmastra | 1.0% | 1.9% | 0.0% | 1.8% | 2.4% | strategist |
| Pilastro | 0.8% | 1.8% | 0.0% | 2.5% | 2.4% | tank |
| Sfratto | 0.4% | 1.1% | 6.8% | 0.7% | 2.4% | assault |
| Vesk | 1.3% | 1.4% | 3.9% | 5.5% | 2.4% | assault |
| Mangiaspade | 0.1% | 1.5% | 0.0% | 1.0% | 2.3% | tank |
| Micelia | 0.1% | 1.1% | 1.5% | 0.2% | 2.3% | strategist |
| Zavorra | 0.4% | 1.7% | 3.0% | 0.2% | 2.3% | tank |
| Velo | 0.1% | 1.4% | 2.9% | 2.1% | 2.2% | specialist |
| Marconista | 0.4% | 1.4% | 1.2% | 2.3% | 2.2% | strategist |
| Esca | 0.8% | 1.6% | 0.0% | 2.0% | 2.2% | support |
| Re Frattura | 1.1% | 1.2% | 6.2% | 0.6% | 2.2% | strategist |
| Narvalo | 0.1% | 1.6% | 0.1% | 0.1% | 2.2% | tank |
| Risacca | 4.0% | 1.5% | 0.7% | 0.6% | 2.1% | assault |
| Clessidra | 1.3% | 1.2% | 0.3% | 2.1% | 2.1% | support |
| Galleria | 0.7% | 1.6% | 1.2% | 1.2% | 2.1% | assault |
| Fratello Sale | 1.3% | 2.7% | 0.1% | 0.2% | 2.1% | support |
| Segugio | 0.1% | 1.8% | 0.6% | 0.3% | 2.1% | assault |
| Argano | 0.3% | 1.9% | 2.7% | 0.1% | 2.1% | tank |
| Santona | 1.1% | 1.6% | 1.1% | 1.6% | 2.1% | support |
| Censore | 0.6% | 1.5% | 0.4% | 0.1% | 2.1% | strategist |
| Veth-Kar | 0.8% | 1.4% | 4.9% | 1.8% | 2.1% | assault |
| Mira-Esh | 0.3% | 1.1% | 2.7% | 4.3% | 2.1% | specialist |
| Lampara | 1.7% | 2.0% | 3.4% | 0.7% | 2.1% | assault |
| Chiromante | 0.3% | 1.5% | 0.0% | 0.3% | 2.0% | specialist |
| Contatore | 0.8% | 2.1% | 0.9% | 1.3% | 2.0% | strategist |
| Divoratrice | 2.2% | 2.3% | 7.2% | 4.8% | 2.0% | assault |
| Lanterna | 1.3% | 1.0% | 0.5% | 2.8% | 2.0% | specialist |
| Polena | 0.0% | 1.4% | 0.2% | 1.3% | 2.0% | tank |
| Pendolo | 2.1% | 1.9% | 0.8% | 0.8% | 2.0% | tank |
| Cercapersone | 1.7% | 1.7% | 0.0% | 0.7% | 1.9% | support |
| Vela Solare | 3.1% | 2.9% | 0.7% | 0.7% | 1.9% | support |
| Risorgiva | 2.6% | 1.7% | 0.8% | 0.4% | 1.9% | support |
| Barlume | 2.1% | 1.7% | 4.0% | 3.0% | 1.9% | support |
| Madre Aurel | 0.8% | 1.1% | 0.2% | 4.8% | 1.9% | support |
| Egida | 3.8% | 2.7% | 0.0% | 1.0% | 1.9% | tank |
| Eone | 0.7% | 1.3% | 1.7% | 0.8% | 1.9% | strategist |
| Riscatto | 0.8% | 1.3% | 0.9% | 1.9% | 1.9% | support |
| Doc Sutura | 1.0% | 1.8% | 0.0% | 8.3% | 1.8% | support |
| Corallina | 0.8% | 1.7% | 1.4% | 3.8% | 1.8% | tank |
| Cursore | 0.9% | 1.3% | 2.4% | 1.3% | 1.8% | specialist |
| Deltaplano | 1.4% | 2.2% | 0.0% | 0.1% | 1.8% | specialist |
| Mastino | 1.8% | 1.6% | 0.0% | 1.6% | 1.8% | tank |
| Vischio | 2.1% | 2.1% | 0.0% | 1.2% | 1.7% | assault |
| Obliteratrice | 3.5% | 2.4% | 6.2% | 1.7% | 1.7% | assault |
| Ultima Corsa | 1.4% | 1.3% | 5.3% | 2.7% | 1.7% | assault |
| Idrante | 1.7% | 1.9% | 0.0% | 0.4% | 1.7% | support |
| Vedetta | 0.1% | 1.4% | 0.0% | 0.5% | 1.7% | assault |
| Cavallone | 0.4% | 1.7% | 0.1% | 0.5% | 1.7% | tank |
| Faro | 1.1% | 1.9% | 7.2% | 1.3% | 1.7% | strategist |
| Cimice | 0.1% | 1.4% | 1.5% | 3.1% | 1.7% | specialist |
| Turbina | 0.4% | 1.6% | 6.2% | 1.3% | 1.7% | assault |
| Slavina | 0.4% | 1.4% | 0.0% | 0.8% | 1.7% | tank |
| Ambra | 0.1% | 1.1% | 2.5% | 1.6% | 1.7% | support |
| Galaverna | 1.6% | 1.8% | 1.2% | 0.3% | 1.7% | support |
| Lama Neon | 0.4% | 1.6% | 2.6% | 3.0% | 1.7% | specialist |
| Pulviscolo | 3.0% | 1.4% | 1.4% | 0.6% | 1.7% | support |
| Blindato | 0.8% | 1.8% | 4.2% | 4.3% | 1.7% | tank |
| Gargolla | 0.4% | 1.6% | 2.5% | 1.6% | 1.7% | assault |
| Zenit | 0.2% | 1.8% | 2.5% | 1.2% | 1.6% | assault |
| Ottavia | 0.9% | 1.5% | 0.4% | 1.7% | 1.6% | specialist |
| Bordone | 0.6% | 1.8% | 0.0% | 3.1% | 1.6% | tank |
| Balestriera Ilse | 0.4% | 2.0% | 4.6% | 1.1% | 1.6% | specialist |
| Leva | 0.4% | 1.4% | 4.6% | 1.2% | 1.6% | specialist |
| Vibrato | 0.5% | 1.1% | 4.4% | 0.2% | 1.6% | assault |
| Soglia | 2.4% | 1.8% | 0.3% | 0.5% | 1.6% | support |
| Necrologio | 1.3% | 1.2% | 3.6% | 0.7% | 1.6% | strategist |
| Rumore Bianco | 1.1% | 2.1% | 0.0% | 1.1% | 1.5% | specialist |
| Ruggine | 2.5% | 1.8% | 0.6% | 0.2% | 1.5% | tank |
| Sinapsi | 0.9% | 1.4% | 0.0% | 1.1% | 1.5% | strategist |
| Cavaliere Runico | 0.8% | 1.3% | 0.0% | 2.1% | 1.5% | tank |
| Libeccio | 0.3% | 1.1% | 3.4% | 0.5% | 1.5% | assault |
| Prestanome | 0.7% | 1.3% | 3.0% | 3.0% | 1.5% | specialist |
| Sala d'Attesa | 5.6% | 2.2% | 0.0% | 2.8% | 1.5% | support |
| Eclittica | 0.3% | 1.1% | 0.0% | 3.4% | 1.5% | specialist |
| Cartografa | 0.6% | 1.2% | 0.1% | 1.3% | 1.5% | strategist |
| Tagliola | 0.6% | 1.4% | 0.0% | 3.8% | 1.5% | assault |
| Edera | 2.4% | 2.0% | 0.7% | 0.3% | 1.5% | tank |
| Becchino | 3.1% | 2.6% | 0.4% | 0.6% | 1.5% | strategist |
| Plotone | 2.9% | 2.5% | 0.0% | 0.0% | 1.5% | tank |
| Letargo | 1.5% | 1.5% | 0.1% | 2.3% | 1.5% | support |
| Disturbo | 0.2% | 1.5% | 0.0% | 0.3% | 1.5% | specialist |
| Silenzio | 2.1% | 1.8% | 0.0% | 5.2% | 1.5% | support |
| Gelicidio | 0.8% | 1.4% | 6.8% | 6.2% | 1.4% | specialist |
| Passeggero | 0.7% | 1.3% | 0.3% | 1.8% | 1.4% | specialist |
| Nulla | 8.8% | 2.4% | 2.1% | 0.2% | 1.4% | specialist |
| Lucerna | 1.1% | 1.6% | 0.0% | 0.6% | 1.4% | support |
| Caravella | 2.2% | 1.5% | 2.5% | 3.4% | 1.4% | assault |
| Sonnambula | 1.2% | 1.4% | 0.0% | 0.7% | 1.4% | specialist |
| Carceriera Othul | 5.1% | 2.2% | 0.0% | 1.4% | 1.4% | support |
| Bruma | 1.7% | 1.8% | 1.4% | 2.5% | 1.4% | strategist |
| Giostraia | 1.1% | 1.2% | 4.8% | 1.2% | 1.4% | assault |
| Gravis | 1.3% | 1.9% | 1.5% | 0.2% | 1.4% | tank |
| Contrafforte | 1.6% | 2.1% | 0.0% | 1.2% | 1.4% | tank |
| Paravento | 0.9% | 1.5% | 1.2% | 1.5% | 1.4% | tank |
| Circuito | 1.3% | 1.2% | 0.0% | 4.1% | 1.4% | specialist |
| Talpa | 1.7% | 1.9% | 0.4% | 1.0% | 1.4% | specialist |
| Scialuppa | 3.9% | 2.4% | 1.3% | 0.7% | 1.4% | support |
| Isobara | 2.5% | 1.4% | 2.1% | 0.3% | 1.4% | strategist |
| Dravh | 1.9% | 1.6% | 0.6% | 0.3% | 1.4% | tank |
| Thessik | 1.7% | 1.4% | 1.4% | 2.5% | 1.4% | specialist |
| Nonno Tuono | 0.2% | 2.0% | 0.1% | 1.1% | 1.3% | assault |
| Asceta Ilun | 0.5% | 1.4% | 1.7% | 1.9% | 1.3% | support |
| Cardo | 0.4% | 1.2% | 0.0% | 0.6% | 1.3% | specialist |
| Quiete | 1.7% | 2.0% | 0.3% | 0.4% | 1.3% | support |
| Salvavita | 0.9% | 1.7% | 0.0% | 2.3% | 1.3% | tank |
| Airone Bianco | 0.1% | 1.2% | 0.0% | 5.1% | 1.3% | support |
| Megafono | 2.0% | 1.8% | 7.6% | 0.2% | 1.3% | strategist |
| Vipera | 3.5% | 1.5% | 0.0% | 1.5% | 1.3% | assault |
| Krill | 1.9% | 1.2% | 6.6% | 0.5% | 1.3% | tank |
| Parelio | 1.7% | 1.5% | 3.5% | 1.1% | 1.3% | assault |
| Bombo | 3.0% | 1.8% | 0.0% | 2.0% | 1.3% | tank |
| Gemma | 7.8% | 2.1% | 0.0% | 0.6% | 1.3% | support |
| Tregua | 0.2% | 1.0% | 0.0% | 0.9% | 1.3% | support |
| Comare Malocchio | 0.4% | 1.4% | 0.0% | 0.3% | 1.3% | strategist |
| Prisma | 2.2% | 1.4% | 0.4% | 0.1% | 1.2% | specialist |
| Stoppino | 3.3% | 2.2% | 0.0% | 0.3% | 1.2% | tank |
| Insonnia | 6.8% | 2.3% | 6.1% | 1.2% | 1.2% | support |
| Portinaia | 0.9% | 1.4% | 0.1% | 0.6% | 1.2% | support |
| Stormo | 1.4% | 1.8% | 0.8% | 0.5% | 1.2% | specialist |
| Cervo Bianco | 5.0% | 2.8% | 9.3% | 0.6% | 1.2% | support |
| Usbergo | 3.7% | 2.0% | 0.0% | 0.4% | 1.2% | tank |
| Tramontana | 1.4% | 1.4% | 4.6% | 0.1% | 1.2% | support |
| Coro | 1.3% | 1.5% | 0.1% | 0.7% | 1.2% | strategist |
| Brakk | 0.2% | 1.6% | 0.0% | 1.7% | 1.2% | tank |
| Murena | 0.3% | 1.1% | 0.0% | 0.3% | 1.2% | assault |
| Inchiostra | 0.6% | 1.3% | 0.6% | 0.4% | 1.2% | support |
| Faglia | 0.4% | 2.0% | 0.0% | 2.3% | 1.2% | assault |
| Panico | 0.9% | 1.1% | 7.0% | 0.4% | 1.2% | specialist |
| Calamita | 5.5% | 1.9% | 0.7% | 0.5% | 1.2% | assault |
| Fosforo | 0.1% | 1.2% | 0.0% | 0.4% | 1.2% | specialist |
| Mirino | 0.9% | 2.0% | 0.6% | 1.2% | 1.1% | specialist |
| Morena | 4.2% | 2.3% | 0.0% | 3.5% | 1.1% | tank |
| Conchiglia | 2.5% | 1.5% | 0.0% | 1.2% | 1.1% | support |
| Pantegana | 1.7% | 0.9% | 1.8% | 3.1% | 1.1% | specialist |
| Bordata | 1.9% | 1.1% | 0.2% | 0.6% | 1.1% | assault |
| Titanella | 0.4% | 1.1% | 0.0% | 2.1% | 1.1% | tank |
| Banchiera | 1.7% | 1.9% | 0.0% | 2.9% | 1.1% | strategist |
| Riflessa | 4.0% | 2.4% | 5.5% | 0.4% | 1.1% | specialist |
| Scia | 0.9% | 1.0% | 0.1% | 5.1% | 1.1% | specialist |
| Trapezista | 1.4% | 1.8% | 0.5% | 0.9% | 1.1% | support |
| Cordata | 3.4% | 2.1% | 0.5% | 0.3% | 1.1% | tank |
| Arcanista Veyra | 0.7% | 1.1% | 0.2% | 2.2% | 1.1% | support |
| Messaggera Tal | 1.5% | 1.7% | 0.0% | 0.3% | 1.1% | support |
| Bonaccia | 1.1% | 1.1% | 0.0% | 1.2% | 1.1% | support |
| Viatico | 0.8% | 1.6% | 0.0% | 3.7% | 1.1% | support |
| Zecca | 3.5% | 1.7% | 0.0% | 0.6% | 1.1% | specialist |
| Entropia | 4.3% | 2.5% | 3.5% | 0.6% | 1.1% | assault |
| Cantore Profondo | 0.3% | 1.4% | 0.0% | 0.2% | 1.0% | support |
| Scheggia | 2.1% | 1.3% | 0.8% | 1.1% | 1.0% | specialist |
| Mina | 0.6% | 1.1% | 0.7% | 0.4% | 1.0% | assault |
| Respingente | 1.8% | 2.1% | 0.0% | 4.7% | 1.0% | tank |
| Cometa | 0.3% | 1.2% | 0.9% | 1.1% | 1.0% | assault |
| Pettegola | 0.2% | 1.4% | 0.0% | 0.6% | 1.0% | strategist |
| Bastione | 0.3% | 1.3% | 0.0% | 3.0% | 1.0% | tank |
| Agente Zero | 0.1% | 0.8% | 2.3% | 1.5% | 1.0% | strategist |
| Golem di Fonte | 1.1% | 1.5% | 0.0% | 4.9% | 1.0% | tank |
| Scarica | 2.1% | 1.2% | 0.3% | 2.2% | 1.0% | assault |
| Dormiveglia | 0.4% | 1.1% | 1.3% | 0.7% | 1.0% | support |
| Cerino | 2.4% | 1.2% | 0.2% | 1.5% | 1.0% | assault |
| Pantomima | 1.7% | 1.5% | 0.3% | 0.7% | 1.0% | specialist |
| Gelo | 1.8% | 1.6% | 3.8% | 0.2% | 1.0% | assault |
| Almanacco | 0.2% | 1.1% | 0.3% | 1.3% | 1.0% | strategist |
| Voltaria | 3.0% | 1.9% | 2.0% | 8.3% | 1.0% | assault |
| Oracolo Sefira | 2.4% | 1.5% | 0.0% | 5.1% | 1.0% | strategist |
| Antenna | 1.7% | 2.0% | 0.0% | 0.7% | 1.0% | strategist |
| Fondale | 2.3% | 1.9% | 0.0% | 1.5% | 1.0% | strategist |
| Relitto | 0.7% | 1.2% | 0.0% | 1.3% | 0.9% | tank |
| Molla | 3.4% | 2.1% | 1.8% | 0.0% | 0.9% | tank |
| Penombra | 1.5% | 1.1% | 0.3% | 2.2% | 0.9% | specialist |
| Asteroide | 0.4% | 2.0% | 0.0% | 1.6% | 0.9% | tank |
| Rovo | 5.3% | 2.0% | 3.0% | 0.3% | 0.9% | support |
| Tecnoprete Ixil | 0.7% | 1.3% | 4.3% | 5.0% | 0.9% | strategist |
| Contrattempo | 2.6% | 1.3% | 2.3% | 0.6% | 0.9% | specialist |
| Muta | 5.0% | 2.5% | 0.1% | 0.4% | 0.9% | specialist |
| Maestrale | 1.3% | 1.3% | 0.0% | 1.0% | 0.9% | assault |
| Seppia | 1.2% | 1.0% | 0.0% | 0.1% | 0.9% | specialist |
| Traghettatore | 2.4% | 2.0% | 5.7% | 0.1% | 0.9% | strategist |
| Nebbia | 1.1% | 1.2% | 0.0% | 0.9% | 0.9% | specialist |
| Catenaria | 0.5% | 1.1% | 0.8% | 2.8% | 0.9% | assault |
| Scriba Oren | 0.1% | 1.0% | 2.5% | 0.4% | 0.9% | strategist |
| Miraggio | 0.9% | 1.2% | 3.6% | 2.0% | 0.9% | specialist |
| Inquisitrice Saal | 0.2% | 1.1% | 0.1% | 0.5% | 0.9% | specialist |
| Zephyra | 0.8% | 1.4% | 0.1% | 0.6% | 0.8% | specialist |
| Lancetta | 0.2% | 1.0% | 0.2% | 1.0% | 0.8% | specialist |
| Calice | 1.1% | 1.2% | 2.5% | 0.4% | 0.8% | specialist |
| Cartapesta | 1.2% | 1.6% | 0.7% | 0.2% | 0.8% | specialist |
| Stalattite | 0.8% | 1.7% | 0.0% | 1.8% | 0.8% | support |
| Lupo d'Argento | 1.1% | 2.2% | 0.0% | 1.6% | 0.8% | assault |
| Maschera | 1.2% | 1.3% | 0.1% | 0.3% | 0.8% | specialist |
| Vespa | 0.1% | 1.3% | 0.9% | 0.4% | 0.8% | specialist |
| Barelliera | 1.5% | 1.3% | 0.0% | 3.2% | 0.8% | support |
| Fuso | 0.9% | 1.4% | 0.0% | 1.7% | 0.8% | specialist |
| Memento | 1.7% | 1.6% | 0.3% | 0.3% | 0.8% | support |
| Spettro Lieve | 1.4% | 1.4% | 3.8% | 4.9% | 0.8% | specialist |
| Linfa | 5.5% | 1.8% | 0.0% | 5.9% | 0.8% | support |
| Ninnananna | 4.8% | 1.6% | 0.0% | 1.1% | 0.8% | specialist |
| Mozzo | 2.0% | 1.4% | 0.0% | 0.2% | 0.8% | specialist |
| Funambola | 1.1% | 1.7% | 0.0% | 0.5% | 0.8% | specialist |
| Imbonitore | 2.6% | 1.4% | 0.0% | 0.6% | 0.8% | strategist |
| Labirinto | 0.9% | 1.4% | 2.0% | 0.5% | 0.8% | strategist |
| Quell | 1.4% | 1.3% | 0.2% | 0.4% | 0.8% | support |
| Grimaldello | 0.3% | 1.2% | 0.0% | 0.7% | 0.7% | specialist |
| Lince Grigia | 4.9% | 1.5% | 0.1% | 5.5% | 0.7% | specialist |
| Brace | 0.9% | 0.9% | 1.8% | 3.3% | 0.7% | assault |
| Scafandro | 1.1% | 1.8% | 0.0% | 0.3% | 0.7% | support |
| Perla | 4.8% | 1.8% | 0.0% | 1.7% | 0.7% | support |
| Chiodo | 3.9% | 1.7% | 0.0% | 0.3% | 0.7% | tank |
| Nadir | 1.3% | 1.4% | 0.1% | 0.2% | 0.7% | support |
| Crepaccio | 2.5% | 1.6% | 3.2% | 1.3% | 0.7% | specialist |
| Sorella Lumen | 1.6% | 1.0% | 0.0% | 4.7% | 0.7% | support |
| Bullone | 1.3% | 1.5% | 0.0% | 0.7% | 0.7% | support |
| Ritornello | 1.5% | 1.8% | 0.3% | 1.1% | 0.7% | support |
| Fessura | 1.8% | 1.1% | 0.1% | 2.3% | 0.7% | specialist |
| Alchimista Tessa | 1.2% | 1.6% | 1.5% | 0.7% | 0.7% | specialist |
| Fiocina | 0.4% | 1.2% | 0.6% | 1.7% | 0.7% | assault |
| Brina | 2.9% | 1.5% | 0.0% | 0.1% | 0.7% | support |
| Cerotto | 3.5% | 1.5% | 0.0% | 1.8% | 0.7% | support |
| Disgelo | 3.3% | 1.2% | 0.0% | 1.0% | 0.7% | support |
| Inerzia | 2.4% | 2.3% | 0.0% | 0.8% | 0.6% | tank |
| Inquilino | 3.2% | 1.4% | 4.3% | 0.8% | 0.6% | specialist |
| Domatrice Xel | 2.8% | 1.5% | 3.4% | 1.0% | 0.6% | strategist |
| Vincola | 1.3% | 1.2% | 0.0% | 0.5% | 0.6% | strategist |
| Ancora | 1.1% | 1.9% | 0.0% | 4.1% | 0.6% | tank |
| Mano Lunga | 1.3% | 1.6% | 7.2% | 0.0% | 0.6% | tank |
| Viandante | 1.5% | 1.2% | 2.0% | 2.4% | 0.6% | specialist |
| Banchisa | 3.4% | 2.0% | 0.0% | 2.7% | 0.6% | tank |
| Lusinga | 1.5% | 1.5% | 0.0% | 0.1% | 0.5% | strategist |
| Dottor Morfeo | 3.1% | 1.2% | 2.0% | 0.1% | 0.5% | support |
| Solstizio | 5.0% | 1.8% | 0.0% | 0.7% | 0.5% | support |
| Protocollo | 1.1% | 1.1% | 0.1% | 0.4% | 0.5% | specialist |
| Polarità | 9.2% | 2.1% | 0.0% | 1.3% | 0.5% | assault |
| Cronista | 1.2% | 1.2% | 0.1% | 0.5% | 0.5% | strategist |
| Varco | 2.4% | 1.0% | 0.0% | 0.4% | 0.5% | specialist |
| Sciame | 3.5% | 1.5% | 2.7% | 0.9% | 0.5% | specialist |
| Babau | 0.4% | 1.5% | 0.6% | 0.2% | 0.5% | specialist |
| Tessitrice | 5.3% | 1.6% | 0.4% | 0.1% | 0.5% | specialist |
| Duna | 2.7% | 0.9% | 1.6% | 0.8% | 0.5% | specialist |
| Rintocco | 2.8% | 1.3% | 0.3% | 0.9% | 0.5% | specialist |
| Riverbero | 1.1% | 1.5% | 0.0% | 0.1% | 0.5% | assault |
| Ala Cremisi | 1.3% | 1.2% | 0.9% | 2.8% | 0.4% | specialist |
| Isotopo | 4.7% | 1.9% | 0.4% | 1.6% | 0.4% | assault |
| Spiffero | 0.1% | 0.9% | 0.0% | 0.6% | 0.4% | specialist |
| Ossaia | 4.0% | 1.8% | 0.1% | 0.1% | 0.4% | specialist |
| Specchio | 8.1% | 1.6% | 0.0% | 1.1% | 0.4% | specialist |
| Elementa | 1.1% | 1.1% | 0.2% | 0.4% | 0.4% | assault |
| Siero | 5.3% | 1.5% | 0.0% | 0.6% | 0.4% | specialist |
| Ghiandaia | 3.0% | 1.9% | 1.7% | 0.1% | 0.4% | strategist |
| Gabbiano | 0.5% | 1.5% | 0.0% | 0.1% | 0.4% | support |
| Sirena | 6.3% | 1.7% | 0.0% | 1.0% | 0.4% | support |
| Professor Oblio | 0.5% | 0.9% | 0.6% | 2.2% | 0.4% | strategist |
| Vetraia | 2.5% | 1.6% | 0.3% | 0.0% | 0.3% | tank |
| Raxa | 1.8% | 1.3% | 0.0% | 0.2% | 0.3% | specialist |
| Neutrino | 4.2% | 1.9% | 0.1% | 0.6% | 0.3% | strategist |
| Scalpello | 2.7% | 1.9% | 0.4% | 0.3% | 0.3% | assault |
| Malasorte | 4.3% | 1.2% | 0.0% | 0.2% | 0.3% | specialist |
| Strega di Cenere | 0.4% | 0.9% | 0.3% | 4.0% | 0.3% | assault |
| Babele | 0.8% | 1.1% | 0.0% | 0.2% | 0.3% | strategist |
| Spora | 4.0% | 1.7% | 0.1% | 0.2% | 0.2% | specialist |
| Fuliggine | 2.5% | 1.3% | 0.0% | 0.1% | 0.1% | specialist |
| Diapason | 2.4% | 1.0% | 0.1% | 2.5% | 0.1% | support |

## Oracle (ricerca offline, intero catalogo)

Successi attesi in una partita media; P(100-0) media su 200 partite di prova.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Ammiraglio Sereno (strategist), Madre Aurel (support), Kor-Vath (tank), Astra Nova (assault), Interruttore (specialist) | Ammiraglio Sereno | 99.64 | 69.329% |
| 2 | Madre Aurel (support), Kor-Vath (tank), Regina Nox (assault), Marconista (specialist), Ammiraglio Sereno (strategist) | Ammiraglio Sereno | 99.64 | 69.315% |
| 3 | Ceralacca (support), Tor-Velun (tank), Mira-Esh (specialist), Vesk (assault), Capolinea (strategist) | Tor-Velun | 99.64 | 69.146% |
| 4 | Tor-Velun (tank), Ceralacca (support), Matriarca Umrith (strategist), Fessura (specialist), Vesk (assault) | Tor-Velun | 99.64 | 68.810% |
| 5 | Kor-Vath (tank), Ammiraglio Sereno (strategist), Astra Nova (assault), Insonnia (support), Passeggero (specialist) | Ammiraglio Sereno | 99.64 | 68.799% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 53. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **193/200** (tutto l’archivio).
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **104/200**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Lo specchio che inghiotte | magic | Arcanista Veyra (52) | +99.5% | Regina Nox (64) | +0.0% |
| Il prigioniero della mente | mental | Silenzio (48) | +99.5% | Regina Nox (64) | +0.0% |
| Il treno senza freni | rescue | Scia (52) | +99.5% | Regina Nox (64) | +0.0% |
| Le voci della radio pirata | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |
| Il portale delle fate | magic | Arcanista Veyra (52) | +99.4% | Regina Nox (64) | +0.0% |
| Il necromante del cimitero | magic | Sorella Lumen (50) | +99.4% | Regina Nox (64) | +0.0% |
| Il conclave dei negromanti | magic | Sorella Lumen (50) | +99.4% | Regina Nox (64) | +0.0% |
| Il prigioniero dei sogni ricorrenti | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022, D-077, D-081, D-082 e D-086.
