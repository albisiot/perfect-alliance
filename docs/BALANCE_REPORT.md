# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-24.

- Ruleset `0.6.0-s99`, motore `1.2.0`, dati `0.14.0`.
- Catalogo: 315 varianti, 312 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.5 + 0.5 × affinità/100, ruolo non chiave ×0.8, distacco ×2 attorno a 65 (D-081).
- Probabilità: logistic((score − difficoltà + 1.5) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie; Worst solo i primi 2000); durata totale 875.6 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 60, affinità 80, nessun tag/potere/sinergia) e sceglie il capitano migliore; Worst usa la stessa stima ma prende apposta la scelta peggiore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Worst | 100.00% | 25.95 | 26.03 | 10.93 | 9 | 18 | 25 | 33 | 45 | 0.00% | 0.00% | 0.00% | 0.00% | 3.28e-29 |
| Random | 100.00% | 61.18 | 61.22 | 14.04 | 37 | 52 | 62 | 71 | 84 | 1.45% | 0.38% | 0.02% | 0.00% | 4.13e-5 |
| Overall greedy | 100.00% | 74.98 | 74.99 | 12.15 | 53 | 67 | 76 | 84 | 93 | 11.07% | 3.59% | 0.58% | 0.31% | 0.198% |
| Role greedy | 100.00% | 79.90 | 79.92 | 10.11 | 62 | 73 | 81 | 88 | 95 | 18.31% | 6.05% | 1.03% | 0.48% | 0.433% |
| Balanced | 100.00% | 87.62 | 87.62 | 7.72 | 73 | 83 | 89 | 93 | 98 | 45.86% | 20.09% | 4.47% | 1.68% | 1.715% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 50–70 (D-081) | 61.18 | raggiunto |
| Balanced vs random | ≥ +20 (D-081) | +26.44 | raggiunto |
| Forbice delle squadre a caso (P95 − P5) | ≥ 35 (D-081) | 47 | raggiunto |
| Forbice delle squadre ragionate (P95 − P5) | ≥ 20 (D-081) | 25 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +12.64 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.68% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 1.68% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 13.23 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 190/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Worst | 182.34 | 12.32 |
| Random | 33.96 | 13.23 |
| Overall greedy | 38.88 | 13.60 |
| Role greedy | 32.58 | 11.37 |
| Balanced | 240.40 | 12.07 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Worst | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|---|
| combat (25) | 16.1% / 16.2% | 60.1% / 60.1% | 74.0% / 74.0% | 79.5% / 79.6% | 90.2% / 90.3% |
| rescue (15) | 41.5% / 41.6% | 83.2% / 83.2% | 91.4% / 91.4% | 94.7% / 94.6% | 97.4% / 97.3% |
| infiltration (10) | 33.6% / 33.7% | 63.2% / 63.1% | 80.5% / 80.5% | 86.2% / 86.3% | 87.1% / 87.1% |
| investigation (10) | 37.3% / 37.2% | 72.0% / 71.9% | 83.1% / 83.2% | 89.2% / 89.2% | 93.0% / 93.1% |
| magic (10) | 26.2% / 26.6% | 54.2% / 54.3% | 69.4% / 69.3% | 74.0% / 74.0% | 83.4% / 83.3% |
| cosmic (10) | 27.0% / 27.0% | 56.3% / 56.4% | 78.2% / 78.2% | 73.0% / 73.1% | 83.4% / 83.3% |
| mental (10) | 23.5% / 23.6% | 54.3% / 54.5% | 65.7% / 65.8% | 76.7% / 76.7% | 88.4% / 88.4% |
| catastrophe (5) | 11.7% / 11.7% | 44.7% / 44.9% | 57.4% / 57.4% | 68.8% / 68.8% | 76.4% / 76.5% |
| superboss (5) | 6.9% / 6.8% | 28.9% / 28.9% | 44.2% / 44.1% | 49.4% / 49.4% | 62.3% / 62.3% |

## Offerte (stessa generazione per tutte le strategie fino alla prima scelta divergente; dati della strategia Random)

- Offerte generate: 50.000; con ≥ 3 identità eleggibili: 100.0%; fallback: 0.00%; offerte vuote: 0.

| Coppia di dimensioni | Frequenza |
|---|---|
| faction + power | 6.95% |
| faction + universe | 6.87% |
| faction + origin | 6.86% |
| power + universe | 5.70% |
| origin + universe | 5.64% |
| faction + role | 5.60% |
| origin + power | 5.60% |
| faction + powerTier | 5.54% |
| origin + role | 4.86% |
| power + powerTier | 4.63% |
| powerTier + universe | 4.62% |
| power + role | 4.59% |
| role + universe | 4.50% |
| origin + powerTier | 4.45% |
| alignment + faction | 4.02% |
| powerTier + role | 3.64% |
| alignment + power | 3.58% |
| alignment + origin | 3.49% |
| alignment + universe | 3.36% |
| alignment + powerTier | 2.83% |
| alignment + role | 2.64% |

## Utilizzo degli eroi (percentuale di draft in cui l’identità è scelta)

| Identità | Worst | Random | Overall greedy | Role greedy | Balanced | Ruolo più usato (Balanced) |
|---|---|---|---|---|---|---|
| Regina Nox | 0.3% | 2.8% | 16.3% | 2.3% | 8.7% | specialist |
| Meridiana | 0.0% | 2.3% | 12.8% | 6.2% | 7.7% | strategist |
| Ingegno | 1.7% | 3.2% | 12.9% | 3.1% | 7.5% | tank |
| Ysel | 0.0% | 1.7% | 9.3% | 1.2% | 6.4% | support |
| Tor-Velun | 0.2% | 2.1% | 9.6% | 1.2% | 5.7% | tank |
| Gigante Rossa | 1.8% | 2.9% | 6.0% | 3.0% | 4.8% | assault |
| Ammiraglio Sereno | 0.3% | 2.1% | 2.6% | 4.4% | 4.8% | strategist |
| Diga | 0.1% | 2.2% | 3.4% | 3.8% | 4.7% | tank |
| Abissa | 0.5% | 2.7% | 11.3% | 0.7% | 4.7% | strategist |
| Zolfo | 0.8% | 1.8% | 6.9% | 1.3% | 4.7% | assault |
| Kor-Vath | 0.1% | 1.7% | 0.5% | 5.5% | 4.6% | tank |
| Morva | 0.5% | 2.4% | 8.3% | 2.9% | 4.5% | assault |
| Astra Nova | 1.5% | 2.7% | 6.4% | 6.6% | 4.2% | assault |
| Orizzonte | 1.1% | 2.5% | 4.0% | 0.8% | 4.1% | assault |
| Barbagianni | 0.1% | 1.6% | 0.0% | 3.8% | 3.9% | strategist |
| Cifra | 0.5% | 1.7% | 0.0% | 1.1% | 3.8% | strategist |
| Doppiofondo | 0.4% | 1.8% | 0.2% | 3.1% | 3.7% | strategist |
| Glossa | 0.2% | 1.7% | 0.0% | 0.7% | 3.5% | strategist |
| Divoratrice | 3.6% | 2.7% | 7.4% | 5.5% | 3.4% | assault |
| Carezza | 0.4% | 1.3% | 7.9% | 4.3% | 3.4% | support |
| Esattore | 0.3% | 2.4% | 2.0% | 2.0% | 3.3% | tank |
| Suggeritore | 0.1% | 1.5% | 3.0% | 3.1% | 3.3% | strategist |
| Caveau | 0.9% | 1.9% | 0.1% | 4.5% | 3.3% | tank |
| Sussurro | 1.2% | 1.8% | 2.5% | 0.7% | 3.3% | strategist |
| Bidello | 1.1% | 2.5% | 0.2% | 2.0% | 3.3% | tank |
| Martello | 0.1% | 2.7% | 2.5% | 1.1% | 3.2% | tank |
| Locomotiva | 0.0% | 1.9% | 0.0% | 0.9% | 3.2% | tank |
| Ferro Freddo | 0.1% | 1.4% | 3.0% | 0.4% | 3.2% | tank |
| Re Frattura | 0.9% | 1.4% | 6.5% | 0.9% | 3.2% | strategist |
| Fucina | 1.2% | 2.1% | 11.8% | 0.3% | 3.1% | support |
| Zavorra | 0.3% | 1.9% | 3.8% | 0.1% | 3.1% | tank |
| Interruttore | 0.4% | 1.7% | 6.1% | 4.0% | 3.0% | specialist |
| Lega | 2.0% | 1.8% | 2.5% | 1.3% | 3.0% | tank |
| Re Basalto | 0.9% | 1.9% | 1.8% | 3.8% | 2.9% | tank |
| Madama Cromo | 1.4% | 1.7% | 3.1% | 6.2% | 2.8% | strategist |
| Pilastro | 0.5% | 1.7% | 0.0% | 2.2% | 2.8% | tank |
| Firn | 0.6% | 1.8% | 0.0% | 1.6% | 2.8% | strategist |
| Grandine | 0.2% | 1.4% | 3.5% | 2.1% | 2.8% | assault |
| Vecchia Salmastra | 1.4% | 1.8% | 0.0% | 2.0% | 2.7% | strategist |
| Voce Guida | 0.1% | 1.6% | 1.0% | 0.6% | 2.7% | strategist |
| Colosso d'Acciaio | 0.1% | 1.7% | 0.7% | 5.3% | 2.7% | tank |
| Capolinea | 0.1% | 1.2% | 1.9% | 4.3% | 2.7% | strategist |
| Ul-Mar | 1.7% | 2.0% | 3.4% | 0.9% | 2.7% | strategist |
| Madre Aurel | 0.8% | 1.2% | 0.1% | 5.1% | 2.6% | support |
| Segugio | 0.6% | 1.8% | 0.6% | 0.2% | 2.6% | assault |
| Vischio | 1.8% | 2.2% | 0.0% | 1.5% | 2.6% | assault |
| Mangiaspade | 0.1% | 1.6% | 0.0% | 1.1% | 2.6% | tank |
| Capitana Ventura | 0.8% | 1.9% | 6.1% | 1.7% | 2.6% | strategist |
| Cambiale | 1.0% | 1.7% | 4.8% | 4.2% | 2.6% | strategist |
| Risorgiva | 1.5% | 1.6% | 0.7% | 0.4% | 2.5% | support |
| Marconista | 0.4% | 1.6% | 1.8% | 2.5% | 2.5% | strategist |
| Pila | 0.9% | 1.7% | 1.7% | 0.1% | 2.5% | tank |
| Falena | 0.1% | 1.4% | 1.7% | 1.4% | 2.5% | assault |
| Obliteratrice | 2.7% | 2.4% | 6.8% | 1.2% | 2.4% | assault |
| Micelia | 0.3% | 1.2% | 1.7% | 0.2% | 2.4% | strategist |
| Ambra | 0.1% | 1.1% | 3.0% | 2.1% | 2.4% | support |
| Gorgo | 2.1% | 1.9% | 1.2% | 0.4% | 2.4% | tank |
| Scialuppa | 5.4% | 2.6% | 2.0% | 1.0% | 2.4% | support |
| Ceralacca | 0.5% | 1.4% | 1.0% | 1.1% | 2.4% | support |
| Lama Neon | 0.4% | 1.6% | 2.8% | 3.6% | 2.4% | specialist |
| Pendolo | 2.1% | 1.7% | 0.9% | 0.6% | 2.3% | tank |
| Balestriera Ilse | 0.5% | 1.8% | 5.2% | 1.3% | 2.3% | specialist |
| Menhir | 0.4% | 1.8% | 0.0% | 2.6% | 2.3% | tank |
| Esca | 0.8% | 1.7% | 0.0% | 2.6% | 2.3% | support |
| Caravella | 2.3% | 1.6% | 2.4% | 4.1% | 2.3% | assault |
| Astrolabio | 0.4% | 1.5% | 2.9% | 1.9% | 2.3% | strategist |
| Mastino | 1.9% | 2.1% | 0.1% | 2.3% | 2.3% | assault |
| Vibrato | 0.4% | 1.0% | 5.0% | 0.2% | 2.2% | assault |
| Censore | 0.5% | 1.3% | 0.5% | 0.1% | 2.2% | strategist |
| Vedetta | 0.1% | 1.5% | 0.1% | 0.4% | 2.2% | assault |
| Cercapersone | 1.8% | 1.8% | 0.0% | 0.8% | 2.2% | support |
| Vecchio Faggio | 1.3% | 1.7% | 0.7% | 1.9% | 2.2% | tank |
| Plotone | 3.6% | 2.6% | 0.0% | 0.1% | 2.2% | tank |
| Prestanome | 0.8% | 1.2% | 2.9% | 3.1% | 2.2% | specialist |
| Lampara | 2.2% | 2.1% | 3.4% | 0.5% | 2.1% | assault |
| Mira-Esh | 0.1% | 1.1% | 2.4% | 3.8% | 2.1% | specialist |
| Becchino | 4.4% | 2.9% | 0.7% | 1.0% | 2.1% | strategist |
| Santona | 0.9% | 1.5% | 1.5% | 1.1% | 2.1% | support |
| Gelicidio | 0.5% | 1.5% | 6.8% | 6.3% | 2.1% | specialist |
| Corallina | 0.8% | 1.9% | 1.8% | 4.3% | 2.1% | tank |
| Fratello Sale | 1.0% | 2.8% | 0.2% | 0.3% | 2.1% | support |
| Faro | 1.0% | 1.7% | 7.2% | 1.5% | 2.1% | strategist |
| Nonno Tuono | 0.3% | 2.1% | 0.1% | 0.7% | 2.1% | assault |
| Barlume | 1.7% | 1.5% | 4.2% | 2.7% | 2.1% | support |
| Necrologio | 0.8% | 1.2% | 3.0% | 0.5% | 2.0% | strategist |
| Matriarca Umrith | 2.1% | 2.1% | 0.7% | 4.3% | 2.0% | strategist |
| Argano | 0.5% | 1.8% | 3.1% | 0.3% | 2.0% | tank |
| Vesk | 1.5% | 1.7% | 3.7% | 6.3% | 2.0% | assault |
| Oen-Sa | 0.4% | 1.5% | 0.4% | 1.8% | 1.9% | support |
| Polena | 0.0% | 1.3% | 0.4% | 1.3% | 1.9% | tank |
| Eone | 0.7% | 1.6% | 1.9% | 0.9% | 1.9% | strategist |
| Sonnambula | 1.3% | 1.4% | 0.0% | 0.8% | 1.9% | specialist |
| Coincidenza | 0.4% | 1.3% | 0.2% | 1.2% | 1.9% | strategist |
| Contatore | 0.8% | 2.1% | 1.0% | 1.4% | 1.9% | strategist |
| Stormo | 1.1% | 1.9% | 0.9% | 0.8% | 1.8% | specialist |
| Cursore | 1.4% | 1.2% | 2.4% | 1.2% | 1.8% | specialist |
| Tagliola | 0.1% | 1.1% | 0.0% | 3.9% | 1.8% | assault |
| Cervo Bianco | 4.3% | 2.6% | 10.0% | 0.8% | 1.8% | support |
| Veth-Kar | 0.5% | 1.6% | 4.8% | 1.8% | 1.8% | assault |
| Velo | 0.1% | 1.3% | 3.5% | 2.1% | 1.8% | specialist |
| Entropia | 4.9% | 3.5% | 3.1% | 0.9% | 1.8% | assault |
| Pantomima | 1.7% | 1.5% | 0.3% | 0.9% | 1.8% | specialist |
| Giostraia | 1.6% | 1.4% | 5.5% | 1.6% | 1.8% | assault |
| Deltaplano | 1.1% | 2.0% | 0.0% | 0.1% | 1.8% | specialist |
| Riscatto | 1.1% | 1.3% | 0.6% | 1.3% | 1.7% | support |
| Cimice | 0.2% | 1.3% | 1.7% | 2.5% | 1.7% | specialist |
| Doc Sutura | 0.4% | 1.6% | 0.0% | 6.8% | 1.7% | support |
| Ottavia | 0.9% | 1.5% | 0.5% | 1.9% | 1.7% | specialist |
| Letargo | 1.8% | 1.5% | 0.0% | 2.9% | 1.7% | support |
| Mirino | 1.5% | 2.2% | 0.8% | 1.6% | 1.7% | specialist |
| Ruggine | 1.3% | 1.8% | 0.9% | 0.3% | 1.7% | tank |
| Contrafforte | 1.8% | 2.1% | 0.1% | 1.2% | 1.7% | tank |
| Megafono | 1.1% | 1.8% | 6.2% | 0.3% | 1.7% | assault |
| Quiete | 1.6% | 2.0% | 0.1% | 0.2% | 1.6% | support |
| Bruma | 2.2% | 1.7% | 1.4% | 2.1% | 1.6% | strategist |
| Sala d'Attesa | 5.5% | 2.3% | 0.0% | 2.6% | 1.6% | support |
| Narvalo | 0.1% | 1.5% | 0.3% | 0.1% | 1.6% | tank |
| Insonnia | 6.3% | 2.3% | 5.2% | 1.2% | 1.6% | support |
| Agente Zero | 0.1% | 0.9% | 2.2% | 1.2% | 1.6% | strategist |
| Carceriera Othul | 5.8% | 2.2% | 0.0% | 1.5% | 1.6% | support |
| Cavaliere Runico | 0.6% | 1.3% | 0.0% | 1.6% | 1.5% | tank |
| Talpa | 2.6% | 1.8% | 0.5% | 0.9% | 1.5% | specialist |
| Gargolla | 0.3% | 1.4% | 2.5% | 0.7% | 1.5% | assault |
| Gravis | 1.4% | 2.0% | 1.6% | 0.2% | 1.5% | tank |
| Buriana | 1.1% | 1.3% | 1.0% | 1.7% | 1.5% | assault |
| Rumore Bianco | 1.9% | 2.2% | 0.1% | 1.0% | 1.5% | specialist |
| Salvavita | 1.1% | 1.6% | 0.0% | 2.2% | 1.5% | tank |
| Krill | 1.3% | 1.2% | 4.9% | 0.5% | 1.5% | tank |
| Respingente | 1.2% | 1.9% | 0.0% | 4.6% | 1.5% | tank |
| Fosforo | 0.3% | 1.2% | 0.0% | 0.4% | 1.5% | specialist |
| Paravento | 1.3% | 1.3% | 1.1% | 1.6% | 1.4% | tank |
| Pulviscolo | 3.1% | 1.4% | 0.8% | 0.5% | 1.4% | support |
| Inchiostra | 0.8% | 1.4% | 0.7% | 0.4% | 1.4% | support |
| Chiromante | 0.4% | 1.5% | 0.0% | 0.2% | 1.4% | strategist |
| Cerino | 2.5% | 1.2% | 0.3% | 1.5% | 1.4% | assault |
| Turbina | 0.2% | 1.5% | 6.6% | 1.4% | 1.4% | assault |
| Labirinto | 1.0% | 1.5% | 2.2% | 0.7% | 1.4% | strategist |
| Bisestile | 0.1% | 1.1% | 0.0% | 1.7% | 1.4% | tank |
| Arcanista Veyra | 0.7% | 1.0% | 0.2% | 1.8% | 1.4% | support |
| Cavallone | 0.4% | 1.5% | 0.1% | 0.6% | 1.4% | tank |
| Pantegana | 1.1% | 1.1% | 1.4% | 3.0% | 1.4% | specialist |
| Blindato | 1.1% | 1.9% | 5.0% | 4.6% | 1.4% | tank |
| Banchiera | 1.7% | 1.8% | 0.0% | 2.6% | 1.3% | strategist |
| Cantore Profondo | 0.3% | 1.2% | 0.1% | 0.2% | 1.3% | support |
| Egida | 3.5% | 2.6% | 0.0% | 0.9% | 1.3% | tank |
| Scarica | 1.9% | 1.3% | 0.5% | 2.6% | 1.3% | assault |
| Zenit | 0.1% | 1.4% | 2.2% | 0.8% | 1.3% | assault |
| Tregua | 0.2% | 1.0% | 0.0% | 0.9% | 1.3% | support |
| Galaverna | 1.7% | 1.9% | 1.2% | 0.3% | 1.3% | support |
| Panico | 0.5% | 1.1% | 5.8% | 0.4% | 1.3% | specialist |
| Bordone | 1.1% | 1.7% | 0.0% | 3.2% | 1.3% | tank |
| Galleria | 0.6% | 1.5% | 0.9% | 0.9% | 1.3% | assault |
| Cartografa | 0.5% | 1.1% | 0.1% | 1.0% | 1.3% | strategist |
| Cordata | 2.6% | 2.0% | 0.6% | 0.2% | 1.3% | tank |
| Cometa | 0.1% | 1.2% | 0.7% | 1.1% | 1.3% | assault |
| Faglia | 0.4% | 1.7% | 0.0% | 2.6% | 1.3% | assault |
| Leva | 0.1% | 1.5% | 4.9% | 1.4% | 1.3% | assault |
| Disturbo | 0.4% | 1.6% | 0.0% | 0.3% | 1.3% | specialist |
| Almanacco | 0.3% | 1.2% | 0.4% | 1.4% | 1.3% | strategist |
| Traghettatore | 2.4% | 1.6% | 4.2% | 0.3% | 1.2% | strategist |
| Tramontana | 1.3% | 1.3% | 4.5% | 0.1% | 1.2% | support |
| Parelio | 2.0% | 1.5% | 2.5% | 0.9% | 1.2% | assault |
| Lupo d'Argento | 1.0% | 2.4% | 0.0% | 1.6% | 1.2% | assault |
| Slavina | 0.4% | 1.3% | 0.0% | 0.8% | 1.2% | tank |
| Calice | 0.8% | 1.3% | 2.6% | 0.7% | 1.2% | specialist |
| Comare Malocchio | 0.4% | 1.5% | 0.0% | 0.4% | 1.2% | strategist |
| Brakk | 0.1% | 1.6% | 0.0% | 1.5% | 1.2% | tank |
| Coro | 1.2% | 1.4% | 0.1% | 0.8% | 1.2% | strategist |
| Thessik | 2.1% | 1.4% | 1.2% | 1.8% | 1.2% | specialist |
| Fondale | 1.8% | 1.9% | 0.0% | 1.5% | 1.1% | strategist |
| Clessidra | 1.0% | 1.1% | 0.3% | 1.5% | 1.1% | support |
| Muta | 4.7% | 2.8% | 0.1% | 0.5% | 1.1% | specialist |
| Quell | 1.4% | 1.3% | 0.4% | 0.4% | 1.1% | support |
| Calamita | 5.5% | 1.9% | 1.0% | 0.7% | 1.1% | assault |
| Eclittica | 0.5% | 1.0% | 0.0% | 2.8% | 1.1% | specialist |
| Cardo | 0.7% | 1.3% | 0.0% | 0.8% | 1.1% | specialist |
| Molla | 2.9% | 2.1% | 2.3% | 0.0% | 1.1% | tank |
| Riflessa | 4.8% | 2.3% | 4.9% | 0.4% | 1.1% | specialist |
| Nulla | 7.0% | 2.4% | 2.1% | 0.3% | 1.1% | support |
| Mina | 0.4% | 1.1% | 0.8% | 0.5% | 1.1% | assault |
| Stalattite | 1.1% | 1.5% | 0.0% | 2.1% | 1.1% | support |
| Bordata | 2.6% | 1.1% | 0.3% | 0.6% | 1.1% | assault |
| Sfratto | 0.7% | 1.1% | 6.2% | 0.5% | 1.1% | assault |
| Silenzio | 2.5% | 1.9% | 0.0% | 4.7% | 1.1% | support |
| Asceta Ilun | 0.7% | 1.1% | 0.7% | 1.3% | 1.1% | support |
| Rovo | 5.3% | 2.3% | 3.4% | 0.4% | 1.1% | support |
| Contrattempo | 1.8% | 1.3% | 2.3% | 0.6% | 1.1% | specialist |
| Tecnoprete Ixil | 0.5% | 1.3% | 4.9% | 4.6% | 1.1% | strategist |
| Scia | 0.8% | 0.9% | 0.1% | 3.6% | 1.1% | specialist |
| Linfa | 4.8% | 1.7% | 0.0% | 6.4% | 1.1% | support |
| Zecca | 3.9% | 1.7% | 0.0% | 0.8% | 1.1% | specialist |
| Portinaia | 0.4% | 1.3% | 0.1% | 0.4% | 1.1% | support |
| Airone Bianco | 0.0% | 1.4% | 0.0% | 5.2% | 1.1% | support |
| Scriba Oren | 0.2% | 1.0% | 3.7% | 0.5% | 1.1% | strategist |
| Vela Solare | 3.5% | 2.5% | 0.6% | 0.6% | 1.1% | support |
| Mozzo | 3.7% | 1.5% | 0.0% | 0.3% | 1.1% | specialist |
| Stoppino | 4.0% | 2.4% | 0.0% | 0.5% | 1.1% | tank |
| Viatico | 0.6% | 1.8% | 0.0% | 3.6% | 1.0% | support |
| Morena | 4.5% | 1.9% | 0.0% | 3.6% | 1.0% | tank |
| Ritornello | 2.2% | 2.1% | 0.2% | 1.3% | 1.0% | support |
| Antenna | 1.0% | 1.9% | 0.0% | 0.9% | 1.0% | strategist |
| Catenaria | 0.8% | 1.2% | 0.8% | 2.5% | 1.0% | assault |
| Brace | 0.6% | 0.8% | 1.9% | 2.2% | 1.0% | assault |
| Dravh | 2.1% | 1.9% | 0.4% | 0.3% | 1.0% | tank |
| Soglia | 2.0% | 1.6% | 0.3% | 0.3% | 1.0% | support |
| Relitto | 0.4% | 1.1% | 0.0% | 1.3% | 1.0% | tank |
| Edera | 2.4% | 2.1% | 0.6% | 0.3% | 1.0% | tank |
| Cartapesta | 1.2% | 1.6% | 0.9% | 0.3% | 1.0% | specialist |
| Pettegola | 0.3% | 1.3% | 0.0% | 0.9% | 1.0% | strategist |
| Bonaccia | 0.9% | 1.0% | 0.0% | 1.4% | 1.0% | support |
| Lince Grigia | 5.6% | 1.5% | 0.1% | 5.8% | 1.0% | specialist |
| Conchiglia | 1.7% | 1.4% | 0.0% | 1.4% | 1.0% | support |
| Crepaccio | 2.0% | 1.5% | 2.4% | 1.1% | 1.0% | specialist |
| Inquilino | 2.9% | 1.4% | 4.1% | 0.7% | 0.9% | specialist |
| Passeggero | 0.9% | 1.3% | 0.2% | 1.2% | 0.9% | specialist |
| Idrante | 1.3% | 1.7% | 0.0% | 0.4% | 0.9% | tank |
| Maschera | 0.9% | 1.2% | 0.4% | 0.3% | 0.9% | specialist |
| Imbonitore | 2.6% | 1.6% | 0.0% | 0.7% | 0.9% | strategist |
| Penombra | 2.1% | 1.2% | 0.2% | 2.2% | 0.9% | specialist |
| Voltaria | 3.4% | 1.9% | 2.3% | 7.0% | 0.9% | assault |
| Lanterna | 2.9% | 1.1% | 0.5% | 3.0% | 0.9% | specialist |
| Miraggio | 0.4% | 1.1% | 3.1% | 1.9% | 0.9% | specialist |
| Ultima Corsa | 1.7% | 1.4% | 6.2% | 2.4% | 0.9% | assault |
| Nebbia | 1.1% | 1.1% | 0.0% | 0.9% | 0.8% | specialist |
| Libeccio | 0.3% | 0.9% | 3.0% | 0.8% | 0.8% | assault |
| Scheggia | 1.7% | 1.2% | 0.9% | 1.3% | 0.8% | specialist |
| Bombo | 2.9% | 1.7% | 0.0% | 2.1% | 0.8% | tank |
| Sinapsi | 0.5% | 1.2% | 0.0% | 1.3% | 0.8% | strategist |
| Asteroide | 0.4% | 2.1% | 0.0% | 1.6% | 0.8% | tank |
| Circuito | 1.8% | 1.0% | 0.0% | 3.5% | 0.8% | strategist |
| Sorella Lumen | 1.7% | 0.9% | 0.0% | 4.3% | 0.8% | support |
| Prisma | 1.3% | 1.1% | 0.3% | 0.2% | 0.8% | specialist |
| Mano Lunga | 1.1% | 1.6% | 7.0% | 0.0% | 0.8% | tank |
| Perla | 4.6% | 1.8% | 0.0% | 1.8% | 0.8% | support |
| Banchisa | 3.5% | 1.9% | 0.0% | 3.3% | 0.8% | tank |
| Professor Oblio | 0.3% | 1.0% | 0.3% | 2.3% | 0.8% | strategist |
| Isotopo | 5.2% | 1.5% | 0.4% | 1.9% | 0.8% | assault |
| Zephyra | 0.7% | 1.3% | 0.0% | 0.7% | 0.8% | specialist |
| Ghiandaia | 3.6% | 1.9% | 1.8% | 0.1% | 0.8% | specialist |
| Domatrice Xel | 2.8% | 1.5% | 3.1% | 1.0% | 0.8% | strategist |
| Oracolo Sefira | 3.6% | 1.4% | 0.0% | 4.9% | 0.7% | strategist |
| Spettro Lieve | 1.8% | 1.4% | 3.9% | 4.9% | 0.7% | specialist |
| Risacca | 3.5% | 1.2% | 0.8% | 0.7% | 0.7% | assault |
| Golem di Fonte | 0.9% | 1.3% | 0.0% | 4.1% | 0.7% | tank |
| Isobara | 2.1% | 1.5% | 1.5% | 0.2% | 0.7% | strategist |
| Gemma | 8.0% | 1.8% | 0.0% | 0.7% | 0.7% | support |
| Viandante | 1.5% | 1.6% | 1.9% | 2.1% | 0.7% | specialist |
| Bastione | 0.4% | 1.3% | 0.0% | 3.2% | 0.7% | tank |
| Ancora | 1.7% | 1.8% | 0.0% | 4.7% | 0.7% | tank |
| Trapezista | 1.1% | 1.5% | 0.6% | 1.2% | 0.7% | support |
| Titanella | 0.1% | 1.1% | 0.0% | 2.3% | 0.7% | tank |
| Nadir | 1.1% | 1.3% | 0.1% | 0.1% | 0.7% | support |
| Cerotto | 2.6% | 1.6% | 0.0% | 2.8% | 0.7% | support |
| Tessitrice | 5.3% | 1.6% | 0.4% | 0.1% | 0.7% | specialist |
| Disgelo | 2.6% | 1.3% | 0.0% | 0.6% | 0.7% | support |
| Vetraia | 1.6% | 1.4% | 0.3% | 0.1% | 0.7% | tank |
| Fuso | 1.0% | 1.2% | 0.0% | 1.4% | 0.7% | specialist |
| Duna | 2.7% | 0.9% | 1.6% | 0.9% | 0.7% | specialist |
| Funambola | 1.3% | 1.4% | 0.0% | 0.6% | 0.7% | specialist |
| Dormiveglia | 0.4% | 1.0% | 1.1% | 0.5% | 0.7% | support |
| Memento | 1.7% | 1.5% | 0.4% | 0.3% | 0.7% | support |
| Polarità | 8.8% | 2.4% | 0.0% | 1.7% | 0.7% | assault |
| Sciame | 2.8% | 1.6% | 3.5% | 1.1% | 0.7% | specialist |
| Lancetta | 0.1% | 0.9% | 0.1% | 1.1% | 0.7% | specialist |
| Messaggera Tal | 2.1% | 1.5% | 0.0% | 0.3% | 0.6% | support |
| Seppia | 1.5% | 1.0% | 0.0% | 0.1% | 0.6% | specialist |
| Vincola | 1.2% | 1.1% | 0.0% | 0.4% | 0.6% | strategist |
| Bullone | 0.8% | 1.3% | 0.0% | 0.7% | 0.6% | support |
| Protocollo | 0.8% | 1.0% | 0.0% | 0.5% | 0.6% | specialist |
| Vespa | 0.1% | 1.4% | 1.0% | 0.5% | 0.6% | specialist |
| Babau | 0.7% | 1.4% | 0.5% | 0.2% | 0.6% | specialist |
| Varco | 1.6% | 0.9% | 0.0% | 0.5% | 0.6% | specialist |
| Usbergo | 3.5% | 1.8% | 0.0% | 0.5% | 0.6% | tank |
| Specchio | 8.3% | 1.9% | 0.0% | 1.5% | 0.6% | specialist |
| Ninnananna | 4.5% | 1.7% | 0.0% | 1.1% | 0.6% | specialist |
| Ossaia | 4.5% | 1.7% | 0.1% | 0.2% | 0.6% | specialist |
| Fiocina | 0.1% | 1.1% | 0.9% | 2.1% | 0.6% | assault |
| Grimaldello | 0.4% | 1.1% | 0.0% | 0.7% | 0.6% | specialist |
| Ala Cremisi | 1.6% | 1.1% | 0.7% | 2.6% | 0.5% | specialist |
| Gabbiano | 0.9% | 1.5% | 0.0% | 0.1% | 0.5% | support |
| Riverbero | 1.4% | 1.4% | 0.0% | 0.2% | 0.5% | tank |
| Lucerna | 1.7% | 1.5% | 0.0% | 0.3% | 0.5% | support |
| Fessura | 1.8% | 1.1% | 0.2% | 2.2% | 0.5% | specialist |
| Alchimista Tessa | 1.0% | 1.4% | 1.7% | 0.8% | 0.5% | strategist |
| Murena | 0.1% | 1.2% | 0.0% | 0.3% | 0.5% | specialist |
| Inquisitrice Saal | 0.1% | 0.9% | 0.1% | 0.4% | 0.5% | specialist |
| Solstizio | 4.9% | 1.5% | 0.0% | 0.5% | 0.5% | support |
| Barelliera | 1.3% | 1.5% | 0.0% | 3.7% | 0.5% | support |
| Rintocco | 2.3% | 1.3% | 0.5% | 1.1% | 0.4% | specialist |
| Lusinga | 1.8% | 1.5% | 0.0% | 0.2% | 0.4% | strategist |
| Inerzia | 2.4% | 2.5% | 0.0% | 1.0% | 0.4% | tank |
| Scafandro | 1.4% | 1.6% | 0.0% | 0.2% | 0.4% | support |
| Cronista | 0.8% | 1.2% | 0.1% | 0.6% | 0.4% | strategist |
| Spora | 4.3% | 1.9% | 0.1% | 0.2% | 0.4% | specialist |
| Sirena | 6.9% | 1.9% | 0.0% | 1.2% | 0.4% | support |
| Maestrale | 1.6% | 1.1% | 0.0% | 0.5% | 0.4% | assault |
| Siero | 6.4% | 1.7% | 0.0% | 0.7% | 0.4% | specialist |
| Neutrino | 3.8% | 2.1% | 0.2% | 0.9% | 0.4% | specialist |
| Chiodo | 3.9% | 1.6% | 0.0% | 0.5% | 0.4% | tank |
| Gelo | 1.5% | 1.5% | 3.1% | 0.2% | 0.4% | assault |
| Elementa | 1.1% | 0.9% | 0.3% | 0.5% | 0.4% | assault |
| Vipera | 3.1% | 1.4% | 0.0% | 2.1% | 0.3% | specialist |
| Spiffero | 0.1% | 1.0% | 0.0% | 0.8% | 0.3% | specialist |
| Scalpello | 3.3% | 2.0% | 0.3% | 0.3% | 0.3% | assault |
| Raxa | 2.0% | 1.3% | 0.0% | 0.3% | 0.3% | specialist |
| Dottor Morfeo | 2.9% | 1.0% | 1.8% | 0.1% | 0.3% | support |
| Babele | 0.7% | 1.1% | 0.0% | 0.3% | 0.3% | strategist |
| Malasorte | 4.7% | 1.5% | 0.0% | 0.2% | 0.3% | specialist |
| Brina | 2.4% | 1.1% | 0.0% | 0.1% | 0.3% | support |
| Strega di Cenere | 0.8% | 0.9% | 0.2% | 3.8% | 0.3% | assault |
| Fuliggine | 2.1% | 1.4% | 0.0% | 0.0% | 0.2% | specialist |
| Diapason | 2.7% | 0.9% | 0.0% | 1.9% | 0.1% | support |

## Oracle (ricerca offline, intero catalogo)

Successi attesi in una partita media; P(100-0) media su 200 partite di prova.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Pulviscolo (support), Kor-Vath (tank), Astra Nova (assault), Passeggero (specialist), Meridiana (strategist) | Kor-Vath | 99.91 | 91.483% |
| 2 | Ammiraglio Sereno (strategist), Madre Aurel (support), Bisestile (tank), Interruttore (specialist), Astra Nova (assault) | Ammiraglio Sereno | 99.91 | 91.483% |
| 3 | Sussurro (strategist), Madre Aurel (support), Kor-Vath (tank), Astra Nova (assault), Interruttore (specialist) | Kor-Vath | 99.91 | 91.483% |
| 4 | Eclittica (specialist), Brakk (tank), Cifra (support), Ul-Mar (strategist), Tor-Velun (assault) | Tor-Velun | 99.91 | 91.478% |
| 5 | Tor-Velun (tank), Caveau (support), Ul-Mar (strategist), Vesk (assault), Interruttore (specialist) | Tor-Velun | 99.91 | 91.475% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 53. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **190/200** (tutto l’archivio).
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **114/200**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Golem di fango alla cava | combat | Faglia (51) | +99.5% | Regina Nox (64) | +0.0% |
| Il labirinto dei ricordi | mental | Silenzio (48) | +99.5% | Regina Nox (64) | +0.0% |
| La setta dello sguardo vuoto | mental | Silenzio (48) | +99.5% | Regina Nox (64) | +0.0% |
| Il sigillo spezzato | magic | Arcanista Veyra (52) | +99.4% | Regina Nox (64) | +0.0% |
| Il portale delle fate | magic | Arcanista Veyra (52) | +99.5% | Regina Nox (64) | +0.0% |
| Il gemello psichico | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |
| La runa del gelo eterno | magic | Santona (51) | +99.4% | Regina Nox (64) | +0.0% |
| Il burattinaio | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022, D-077, D-081 e D-082.
