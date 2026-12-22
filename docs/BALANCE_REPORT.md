# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-22.

- Ruleset `0.5.0-s99`, motore `1.2.0`, dati `0.11.0`.
- Catalogo: 267 varianti, 264 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.5 + 0.5 × affinità/100, ruolo non chiave ×0.8, distacco ×2 attorno a 65 (D-081).
- Probabilità: logistic((score − difficoltà + 3.5) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie; Worst solo i primi 2000); durata totale 3552.2 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 60, affinità 80, nessun tag/potere/sinergia) e sceglie il capitano migliore; Worst usa la stessa stima ma prende apposta la scelta peggiore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Worst | 100.00% | 27.68 | 27.77 | 11.17 | 11 | 20 | 27 | 35 | 47 | 0.00% | 0.00% | 0.00% | 0.00% | 9.60e-44 |
| Random | 100.00% | 60.80 | 60.81 | 13.61 | 38 | 52 | 61 | 70 | 82 | 1.13% | 0.32% | 0.01% | 0.00% | 9.47e-5 |
| Overall greedy | 100.00% | 75.28 | 75.28 | 11.26 | 55 | 68 | 76 | 83 | 93 | 9.76% | 3.33% | 0.60% | 0.18% | 0.198% |
| Role greedy | 100.00% | 78.37 | 78.40 | 10.01 | 61 | 72 | 79 | 85 | 94 | 13.25% | 4.67% | 1.09% | 0.49% | 0.415% |
| Balanced | 100.00% | 86.44 | 86.44 | 7.98 | 72 | 81 | 87 | 93 | 98 | 38.44% | 17.19% | 3.87% | 1.57% | 1.635% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 50–70 (D-081) | 60.80 | raggiunto |
| Balanced vs random | ≥ +20 (D-081) | +25.64 | raggiunto |
| Forbice delle squadre a caso (P95 − P5) | ≥ 35 (D-081) | 44 | raggiunto |
| Forbice delle squadre ragionate (P95 − P5) | ≥ 20 (D-081) | 26 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +11.16 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.57% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 1.57% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 12.02 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 190/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Worst | 185.22 | 13.08 |
| Random | 30.37 | 12.02 |
| Overall greedy | 36.88 | 13.22 |
| Role greedy | 32.81 | 11.80 |
| Balanced | 263.67 | 13.37 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Worst | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|---|
| combat (25) | 19.0% / 19.1% | 62.1% / 62.1% | 79.2% / 79.3% | 82.6% / 82.7% | 90.9% / 91.0% |
| rescue (15) | 47.5% / 47.7% | 84.9% / 84.9% | 94.2% / 94.1% | 95.3% / 95.3% | 97.8% / 97.8% |
| infiltration (10) | 38.4% / 38.4% | 66.5% / 66.5% | 82.3% / 82.3% | 88.5% / 88.5% | 88.4% / 88.5% |
| investigation (10) | 42.6% / 42.8% | 74.7% / 74.7% | 85.2% / 85.2% | 90.1% / 90.3% | 93.6% / 93.6% |
| magic (10) | 14.9% / 14.9% | 32.8% / 32.8% | 42.7% / 42.7% | 45.8% / 45.8% | 62.9% / 62.8% |
| cosmic (10) | 28.1% / 28.2% | 57.4% / 57.5% | 82.4% / 82.4% | 73.7% / 73.7% | 84.9% / 84.9% |
| mental (10) | 22.6% / 22.7% | 53.8% / 53.8% | 63.2% / 63.2% | 74.3% / 74.3% | 88.5% / 88.5% |
| catastrophe (5) | 15.3% / 15.1% | 50.2% / 50.1% | 67.3% / 67.3% | 74.2% / 74.2% | 79.7% / 79.6% |
| superboss (5) | 7.4% / 7.3% | 30.1% / 30.2% | 48.0% / 48.0% | 49.5% / 49.5% | 64.3% / 64.4% |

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
| Regina Nox | 0.7% | 3.4% | 19.3% | 2.6% | 10.6% | specialist |
| Meridiana | 0.0% | 2.4% | 14.1% | 7.0% | 8.6% | strategist |
| Ingegno | 2.3% | 3.8% | 13.8% | 4.5% | 8.2% | tank |
| Ysel | 0.0% | 2.0% | 10.2% | 1.5% | 7.2% | support |
| Morva | 0.7% | 3.4% | 9.8% | 6.6% | 6.6% | assault |
| Tor-Velun | 0.3% | 2.5% | 11.3% | 1.2% | 6.5% | tank |
| Abissa | 0.7% | 3.0% | 13.5% | 0.9% | 6.3% | strategist |
| Kor-Vath | 0.2% | 1.9% | 0.5% | 5.8% | 5.5% | tank |
| Gigante Rossa | 1.8% | 3.1% | 6.8% | 3.7% | 5.5% | assault |
| Ammiraglio Sereno | 0.6% | 2.4% | 2.8% | 5.1% | 5.5% | strategist |
| Zolfo | 0.8% | 2.0% | 7.9% | 1.4% | 5.5% | assault |
| Diga | 0.3% | 2.5% | 4.7% | 4.7% | 5.4% | tank |
| Orizzonte | 0.7% | 3.2% | 4.1% | 1.3% | 4.8% | assault |
| Glossa | 0.3% | 2.1% | 0.0% | 0.8% | 4.7% | strategist |
| Astra Nova | 1.6% | 3.1% | 7.1% | 6.8% | 4.5% | assault |
| Micelia | 0.1% | 1.5% | 1.6% | 1.2% | 4.3% | strategist |
| Ul-Mar | 2.0% | 2.5% | 2.2% | 1.3% | 4.2% | strategist |
| Zavorra | 0.3% | 2.1% | 4.2% | 0.2% | 4.2% | tank |
| Vecchia Salmastra | 0.9% | 2.4% | 0.0% | 2.4% | 4.2% | strategist |
| Cifra | 0.4% | 1.7% | 0.0% | 1.2% | 4.1% | strategist |
| Bidello | 1.3% | 3.0% | 0.3% | 2.3% | 4.1% | tank |
| Ferro Freddo | 0.0% | 1.7% | 2.8% | 0.9% | 4.0% | tank |
| Interruttore | 0.4% | 1.9% | 7.2% | 4.2% | 4.0% | specialist |
| Lega | 1.4% | 2.3% | 4.1% | 2.3% | 3.8% | tank |
| Fucina | 0.9% | 2.9% | 13.7% | 0.6% | 3.7% | support |
| Sussurro | 0.9% | 2.1% | 3.3% | 0.9% | 3.6% | strategist |
| Martello | 0.4% | 3.3% | 3.1% | 1.5% | 3.5% | tank |
| Vecchio Faggio | 0.7% | 2.3% | 0.6% | 2.2% | 3.5% | tank |
| Re Frattura | 1.3% | 1.6% | 6.5% | 1.1% | 3.5% | strategist |
| Madama Cromo | 1.7% | 2.3% | 3.8% | 7.2% | 3.5% | strategist |
| Firn | 0.6% | 2.2% | 0.0% | 2.4% | 3.5% | strategist |
| Carezza | 0.9% | 1.4% | 8.6% | 4.5% | 3.4% | support |
| Divoratrice | 4.0% | 3.1% | 8.3% | 5.7% | 3.4% | assault |
| Colosso d'Acciaio | 0.3% | 2.2% | 0.9% | 6.3% | 3.4% | tank |
| Fratello Sale | 0.8% | 3.3% | 0.3% | 0.8% | 3.4% | support |
| Madre Aurel | 0.8% | 1.3% | 0.1% | 5.2% | 3.4% | support |
| Suggeritore | 0.1% | 1.6% | 3.1% | 4.3% | 3.4% | strategist |
| Becchino | 6.0% | 3.7% | 0.6% | 1.5% | 3.3% | strategist |
| Grandine | 0.1% | 1.8% | 3.9% | 2.7% | 3.3% | assault |
| Mangiaspade | 0.2% | 2.0% | 0.1% | 1.6% | 3.1% | tank |
| Pilastro | 0.7% | 1.9% | 0.0% | 2.4% | 3.1% | tank |
| Risorgiva | 1.6% | 1.9% | 0.8% | 0.9% | 3.1% | support |
| Re Basalto | 0.9% | 2.3% | 1.8% | 4.5% | 3.0% | tank |
| Bruma | 2.4% | 2.0% | 1.6% | 3.2% | 2.9% | strategist |
| Segugio | 0.8% | 2.0% | 0.7% | 0.5% | 2.8% | assault |
| Pila | 1.1% | 1.9% | 1.8% | 0.1% | 2.8% | tank |
| Lampara | 3.0% | 2.2% | 5.0% | 1.7% | 2.8% | assault |
| Oen-Sa | 0.3% | 1.7% | 0.1% | 2.0% | 2.8% | support |
| Pendolo | 2.3% | 2.1% | 0.4% | 2.3% | 2.8% | tank |
| Mastino | 1.9% | 2.4% | 0.1% | 3.3% | 2.8% | assault |
| Faro | 1.1% | 2.3% | 8.2% | 1.8% | 2.8% | strategist |
| Inchiostra | 0.9% | 1.5% | 1.2% | 0.6% | 2.8% | support |
| Santona | 1.8% | 1.8% | 1.6% | 1.0% | 2.8% | support |
| Balestriera Ilse | 1.1% | 2.1% | 5.1% | 1.4% | 2.8% | specialist |
| Cercapersone | 2.1% | 2.1% | 0.0% | 0.9% | 2.7% | support |
| Plotone | 3.8% | 3.2% | 0.0% | 0.1% | 2.7% | tank |
| Vibrato | 0.2% | 1.1% | 5.1% | 0.3% | 2.6% | assault |
| Gelicidio | 0.8% | 1.9% | 8.0% | 7.6% | 2.6% | specialist |
| Capitana Ventura | 0.6% | 1.8% | 6.0% | 3.2% | 2.6% | strategist |
| Corallina | 0.7% | 2.1% | 1.8% | 4.8% | 2.6% | tank |
| Falena | 0.0% | 1.5% | 1.6% | 1.6% | 2.5% | assault |
| Mira-Esh | 0.4% | 1.3% | 2.4% | 4.0% | 2.5% | specialist |
| Vesk | 2.3% | 2.0% | 3.7% | 6.9% | 2.5% | assault |
| Menhir | 0.3% | 2.1% | 0.0% | 2.9% | 2.4% | tank |
| Censore | 0.9% | 1.5% | 0.6% | 0.2% | 2.4% | strategist |
| Gorgo | 2.4% | 1.9% | 0.5% | 0.5% | 2.4% | tank |
| Eone | 1.1% | 1.8% | 1.5% | 1.5% | 2.4% | strategist |
| Sonnambula | 0.9% | 1.8% | 0.0% | 0.8% | 2.4% | specialist |
| Nonno Tuono | 1.4% | 2.5% | 0.1% | 0.9% | 2.4% | assault |
| Argano | 0.5% | 2.0% | 3.5% | 0.3% | 2.4% | tank |
| Pantomima | 2.4% | 1.8% | 0.9% | 1.2% | 2.3% | specialist |
| Ambra | 0.1% | 1.0% | 3.4% | 2.4% | 2.3% | support |
| Astrolabio | 0.3% | 1.5% | 2.6% | 1.8% | 2.3% | strategist |
| Barlume | 2.3% | 1.7% | 4.7% | 3.1% | 2.3% | support |
| Lama Neon | 0.4% | 1.6% | 3.3% | 3.8% | 2.3% | specialist |
| Stormo | 1.5% | 2.0% | 1.1% | 0.7% | 2.3% | specialist |
| Cervo Bianco | 4.8% | 3.3% | 11.7% | 1.0% | 2.3% | support |
| Contatore | 0.7% | 2.0% | 1.1% | 1.9% | 2.2% | strategist |
| Velo | 0.3% | 1.4% | 4.6% | 3.0% | 2.2% | specialist |
| Megafono | 1.3% | 2.2% | 6.8% | 0.4% | 2.2% | assault |
| Ruggine | 1.6% | 2.0% | 1.1% | 0.4% | 2.2% | tank |
| Giostraia | 1.5% | 1.5% | 6.1% | 1.5% | 2.2% | assault |
| Cursore | 1.1% | 1.3% | 2.6% | 1.6% | 2.2% | specialist |
| Scialuppa | 5.7% | 2.9% | 2.6% | 1.2% | 2.2% | support |
| Arcanista Veyra | 0.4% | 1.5% | 0.2% | 2.0% | 2.2% | support |
| Ottavia | 1.6% | 2.1% | 0.4% | 2.7% | 2.1% | specialist |
| Cartografa | 0.4% | 1.3% | 0.5% | 1.9% | 2.1% | strategist |
| Labirinto | 1.5% | 1.8% | 2.9% | 1.0% | 2.1% | strategist |
| Letargo | 1.9% | 1.8% | 0.0% | 4.2% | 2.1% | support |
| Agente Zero | 0.2% | 1.2% | 2.9% | 2.4% | 2.0% | specialist |
| Narvalo | 0.1% | 1.8% | 0.0% | 0.2% | 2.0% | tank |
| Portinaia | 0.6% | 1.8% | 0.0% | 0.7% | 2.0% | support |
| Veth-Kar | 1.1% | 2.0% | 4.7% | 2.8% | 2.0% | assault |
| Fosforo | 0.1% | 1.4% | 0.0% | 0.5% | 2.0% | specialist |
| Deltaplano | 1.4% | 2.5% | 0.0% | 0.2% | 2.0% | specialist |
| Quiete | 2.1% | 2.2% | 0.1% | 0.2% | 2.0% | support |
| Blindato | 1.5% | 2.4% | 5.8% | 5.7% | 2.0% | tank |
| Cavaliere Runico | 0.8% | 1.3% | 0.0% | 2.1% | 1.9% | tank |
| Comare Malocchio | 0.5% | 1.7% | 0.0% | 0.5% | 1.9% | strategist |
| Cordata | 3.5% | 2.6% | 0.4% | 0.4% | 1.9% | tank |
| Salvavita | 1.4% | 2.0% | 0.0% | 3.0% | 1.9% | tank |
| Turbina | 0.3% | 1.8% | 8.3% | 2.0% | 1.8% | assault |
| Talpa | 3.1% | 2.1% | 0.6% | 1.5% | 1.8% | specialist |
| Entropia | 5.9% | 3.5% | 3.2% | 0.8% | 1.8% | assault |
| Chiromante | 0.4% | 1.9% | 0.0% | 0.3% | 1.8% | strategist |
| Calice | 0.8% | 1.7% | 2.9% | 0.7% | 1.8% | specialist |
| Buriana | 1.3% | 1.6% | 1.2% | 2.4% | 1.8% | assault |
| Paravento | 1.4% | 1.6% | 1.6% | 1.7% | 1.8% | tank |
| Slavina | 0.3% | 1.9% | 0.0% | 1.0% | 1.8% | tank |
| Parelio | 2.4% | 2.1% | 3.0% | 1.2% | 1.8% | assault |
| Cardo | 0.5% | 1.6% | 0.0% | 0.9% | 1.7% | specialist |
| Doc Sutura | 0.3% | 2.0% | 0.0% | 7.0% | 1.7% | support |
| Traghettatore | 2.5% | 2.2% | 5.9% | 0.4% | 1.7% | strategist |
| Mirino | 1.4% | 2.3% | 0.7% | 2.1% | 1.7% | specialist |
| Rumore Bianco | 2.6% | 2.6% | 0.1% | 1.0% | 1.7% | specialist |
| Riflessa | 4.8% | 2.6% | 4.8% | 1.5% | 1.6% | specialist |
| Bordata | 2.6% | 1.3% | 0.0% | 0.3% | 1.6% | assault |
| Gravis | 1.4% | 2.1% | 1.3% | 0.4% | 1.6% | tank |
| Linfa | 6.2% | 2.1% | 0.0% | 7.1% | 1.6% | support |
| Edera | 2.5% | 2.6% | 0.9% | 0.4% | 1.6% | tank |
| Contrafforte | 2.5% | 2.0% | 0.1% | 1.2% | 1.6% | tank |
| Panico | 1.1% | 1.5% | 6.3% | 0.4% | 1.6% | specialist |
| Egida | 3.0% | 3.1% | 0.0% | 1.3% | 1.6% | tank |
| Fondale | 2.2% | 2.5% | 0.0% | 3.3% | 1.5% | strategist |
| Scriba Oren | 0.2% | 1.1% | 4.2% | 0.7% | 1.5% | strategist |
| Krill | 1.6% | 1.5% | 5.9% | 0.7% | 1.5% | tank |
| Cantore Profondo | 0.3% | 1.4% | 0.1% | 0.4% | 1.5% | support |
| Tregua | 0.4% | 1.1% | 0.0% | 1.1% | 1.5% | support |
| Rovo | 5.7% | 2.5% | 4.6% | 0.6% | 1.4% | support |
| Zecca | 3.5% | 1.8% | 0.0% | 1.2% | 1.4% | specialist |
| Molla | 3.9% | 2.3% | 2.6% | 0.0% | 1.4% | tank |
| Galaverna | 2.1% | 2.5% | 1.1% | 0.5% | 1.4% | support |
| Tecnoprete Ixil | 0.8% | 1.5% | 5.3% | 5.5% | 1.4% | strategist |
| Soglia | 2.8% | 1.7% | 0.1% | 0.3% | 1.4% | support |
| Airone Bianco | 0.3% | 1.4% | 0.0% | 5.9% | 1.4% | support |
| Leva | 0.4% | 1.6% | 5.1% | 1.7% | 1.4% | assault |
| Morena | 5.0% | 2.6% | 0.0% | 4.9% | 1.4% | tank |
| Stoppino | 3.8% | 2.5% | 0.0% | 0.5% | 1.4% | tank |
| Contrattempo | 2.3% | 1.7% | 2.1% | 1.4% | 1.4% | specialist |
| Lupo d'Argento | 0.9% | 2.9% | 0.0% | 1.8% | 1.4% | assault |
| Zenit | 0.1% | 1.4% | 2.1% | 0.6% | 1.4% | assault |
| Mina | 0.2% | 1.2% | 0.9% | 1.3% | 1.4% | assault |
| Tramontana | 1.2% | 1.7% | 5.0% | 0.3% | 1.4% | support |
| Cometa | 0.1% | 1.2% | 0.7% | 2.5% | 1.4% | assault |
| Nulla | 7.5% | 2.5% | 2.0% | 0.3% | 1.4% | specialist |
| Antenna | 1.2% | 2.1% | 0.0% | 1.0% | 1.4% | support |
| Pulviscolo | 3.8% | 1.9% | 0.8% | 0.6% | 1.3% | support |
| Banchiera | 1.1% | 2.3% | 0.0% | 2.7% | 1.3% | strategist |
| Maschera | 1.1% | 1.4% | 0.6% | 0.3% | 1.3% | specialist |
| Cartapesta | 1.3% | 2.0% | 2.0% | 0.4% | 1.3% | specialist |
| Coro | 1.4% | 1.4% | 0.0% | 1.1% | 1.3% | strategist |
| Scia | 1.1% | 1.1% | 0.0% | 4.3% | 1.3% | specialist |
| Scarica | 2.2% | 1.4% | 0.5% | 3.2% | 1.3% | assault |
| Calamita | 5.3% | 2.1% | 1.1% | 0.9% | 1.3% | assault |
| Idrante | 1.3% | 2.2% | 0.0% | 0.4% | 1.2% | tank |
| Asceta Ilun | 0.9% | 1.4% | 0.7% | 3.3% | 1.2% | support |
| Crepaccio | 2.8% | 1.9% | 3.5% | 2.4% | 1.2% | specialist |
| Voltaria | 3.8% | 2.2% | 2.5% | 7.3% | 1.2% | assault |
| Circuito | 1.8% | 1.3% | 0.0% | 4.3% | 1.2% | strategist |
| Nadir | 1.1% | 1.5% | 0.2% | 1.1% | 1.2% | support |
| Scheggia | 1.6% | 1.3% | 1.0% | 1.4% | 1.2% | specialist |
| Muta | 5.8% | 3.4% | 0.1% | 0.8% | 1.2% | specialist |
| Brace | 0.6% | 1.0% | 2.2% | 2.7% | 1.1% | assault |
| Banchisa | 4.0% | 2.1% | 0.0% | 3.4% | 1.1% | tank |
| Miraggio | 0.4% | 1.2% | 4.2% | 2.5% | 1.1% | specialist |
| Pettegola | 0.4% | 1.4% | 0.0% | 0.9% | 1.1% | strategist |
| Lince Grigia | 5.1% | 1.9% | 0.4% | 6.4% | 1.1% | specialist |
| Oracolo Sefira | 3.9% | 1.7% | 0.0% | 5.5% | 1.1% | strategist |
| Ghiandaia | 3.4% | 2.2% | 1.7% | 0.2% | 1.1% | specialist |
| Sinapsi | 0.5% | 1.4% | 0.0% | 1.8% | 1.1% | strategist |
| Isobara | 2.4% | 1.7% | 2.0% | 0.4% | 1.1% | strategist |
| Prisma | 1.1% | 1.4% | 0.8% | 0.2% | 1.1% | specialist |
| Professor Oblio | 0.4% | 1.0% | 0.4% | 3.4% | 1.1% | strategist |
| Imbonitore | 3.5% | 2.4% | 0.0% | 1.0% | 1.1% | strategist |
| Inquilino | 3.3% | 1.5% | 4.7% | 0.9% | 1.1% | specialist |
| Golem di Fonte | 1.1% | 1.6% | 0.0% | 5.1% | 1.1% | tank |
| Sciame | 2.4% | 2.2% | 3.9% | 2.5% | 1.1% | specialist |
| Brakk | 0.3% | 2.0% | 0.0% | 2.4% | 1.1% | tank |
| Sorella Lumen | 1.5% | 1.1% | 0.0% | 4.6% | 1.0% | support |
| Conchiglia | 2.1% | 1.6% | 0.1% | 2.6% | 1.0% | support |
| Mozzo | 5.0% | 1.8% | 0.0% | 0.3% | 1.0% | specialist |
| Vela Solare | 3.9% | 2.7% | 0.7% | 0.9% | 1.0% | support |
| Nebbia | 1.4% | 1.0% | 0.1% | 1.3% | 1.0% | specialist |
| Ritornello | 2.2% | 2.5% | 0.1% | 1.5% | 1.0% | support |
| Disturbo | 0.5% | 1.7% | 0.0% | 0.4% | 1.0% | specialist |
| Varco | 2.0% | 1.2% | 0.0% | 0.5% | 1.0% | specialist |
| Dravh | 3.5% | 2.6% | 0.3% | 0.4% | 1.0% | tank |
| Vincola | 1.4% | 1.2% | 0.0% | 0.6% | 1.0% | strategist |
| Libeccio | 0.1% | 1.4% | 3.7% | 0.9% | 1.0% | assault |
| Quell | 1.4% | 1.5% | 0.4% | 0.4% | 0.9% | support |
| Gemma | 9.8% | 2.1% | 0.0% | 2.3% | 0.9% | support |
| Clessidra | 1.1% | 1.4% | 0.3% | 2.4% | 0.9% | support |
| Asteroide | 0.4% | 2.5% | 0.0% | 2.1% | 0.9% | tank |
| Spettro Lieve | 2.5% | 1.6% | 4.7% | 5.9% | 0.9% | specialist |
| Risacca | 2.9% | 1.6% | 0.5% | 1.0% | 0.9% | assault |
| Silenzio | 2.1% | 2.0% | 0.0% | 4.9% | 0.9% | support |
| Protocollo | 1.0% | 1.4% | 0.3% | 0.6% | 0.9% | specialist |
| Disgelo | 3.4% | 1.4% | 0.0% | 0.8% | 0.9% | support |
| Dormiveglia | 0.5% | 1.1% | 1.4% | 0.6% | 0.9% | support |
| Isotopo | 5.4% | 1.8% | 0.5% | 2.3% | 0.9% | assault |
| Tessitrice | 5.2% | 2.0% | 0.0% | 0.1% | 0.9% | specialist |
| Babau | 1.6% | 1.8% | 0.8% | 0.3% | 0.8% | specialist |
| Bombo | 3.2% | 1.5% | 0.0% | 2.3% | 0.8% | tank |
| Ala Cremisi | 2.3% | 1.2% | 0.7% | 2.8% | 0.8% | specialist |
| Cerotto | 2.9% | 2.1% | 0.0% | 2.9% | 0.8% | support |
| Messaggera Tal | 2.3% | 1.8% | 0.0% | 0.3% | 0.8% | support |
| Alchimista Tessa | 0.9% | 1.9% | 1.7% | 1.0% | 0.8% | specialist |
| Lanterna | 3.4% | 1.2% | 0.6% | 3.4% | 0.8% | specialist |
| Grimaldello | 0.7% | 1.4% | 0.0% | 0.9% | 0.8% | specialist |
| Vetraia | 2.1% | 1.9% | 0.2% | 0.1% | 0.8% | tank |
| Riverbero | 1.3% | 1.7% | 0.0% | 0.6% | 0.8% | tank |
| Domatrice Xel | 3.0% | 2.1% | 3.3% | 2.5% | 0.8% | strategist |
| Chiodo | 4.2% | 1.8% | 0.0% | 1.0% | 0.8% | tank |
| Viandante | 1.3% | 1.5% | 2.4% | 2.6% | 0.7% | specialist |
| Usbergo | 4.2% | 2.0% | 0.0% | 0.4% | 0.7% | tank |
| Mano Lunga | 1.4% | 1.9% | 7.5% | 0.0% | 0.7% | tank |
| Zephyra | 0.9% | 1.4% | 0.1% | 1.0% | 0.7% | specialist |
| Inquisitrice Saal | 0.5% | 1.4% | 0.1% | 0.5% | 0.7% | specialist |
| Dottor Morfeo | 2.9% | 1.5% | 3.3% | 1.4% | 0.7% | support |
| Polarità | 8.3% | 2.9% | 0.0% | 2.2% | 0.7% | assault |
| Fiocina | 0.3% | 1.3% | 0.9% | 2.2% | 0.7% | assault |
| Funambola | 1.9% | 1.9% | 0.0% | 0.7% | 0.7% | specialist |
| Trapezista | 0.9% | 1.8% | 0.9% | 1.3% | 0.7% | support |
| Bastione | 0.4% | 1.3% | 0.0% | 3.5% | 0.7% | tank |
| Specchio | 8.6% | 2.3% | 0.0% | 1.6% | 0.7% | specialist |
| Perla | 6.7% | 1.9% | 0.0% | 2.2% | 0.7% | support |
| Gelo | 2.1% | 1.7% | 4.0% | 0.2% | 0.6% | assault |
| Malasorte | 5.9% | 1.9% | 0.0% | 0.8% | 0.6% | specialist |
| Lusinga | 1.9% | 1.6% | 0.0% | 0.2% | 0.6% | strategist |
| Vespa | 0.1% | 1.4% | 1.2% | 0.8% | 0.6% | specialist |
| Lancetta | 0.0% | 1.0% | 0.1% | 1.3% | 0.6% | assault |
| Lucerna | 1.7% | 1.5% | 0.0% | 0.4% | 0.6% | support |
| Fessura | 1.8% | 1.3% | 0.2% | 3.1% | 0.6% | specialist |
| Titanella | 0.4% | 1.5% | 0.0% | 3.0% | 0.6% | tank |
| Cronista | 1.2% | 1.4% | 0.1% | 0.9% | 0.6% | strategist |
| Inerzia | 2.5% | 2.8% | 0.0% | 1.2% | 0.6% | tank |
| Bullone | 1.6% | 1.4% | 0.0% | 0.8% | 0.6% | support |
| Ninnananna | 5.2% | 1.8% | 0.0% | 1.3% | 0.6% | specialist |
| Ossaia | 5.5% | 2.1% | 0.1% | 0.1% | 0.6% | assault |
| Seppia | 1.9% | 1.2% | 0.0% | 0.2% | 0.6% | specialist |
| Duna | 2.8% | 1.0% | 1.2% | 1.1% | 0.6% | specialist |
| Solstizio | 5.1% | 1.9% | 0.0% | 0.6% | 0.6% | support |
| Rintocco | 2.9% | 1.6% | 0.6% | 1.2% | 0.6% | specialist |
| Ancora | 1.4% | 2.0% | 0.0% | 5.6% | 0.6% | tank |
| Sirena | 6.5% | 2.0% | 0.0% | 1.1% | 0.5% | support |
| Elementa | 1.5% | 1.3% | 0.4% | 0.7% | 0.5% | assault |
| Gabbiano | 0.8% | 1.6% | 0.0% | 0.1% | 0.5% | support |
| Siero | 6.8% | 2.1% | 0.0% | 0.8% | 0.5% | specialist |
| Barelliera | 1.7% | 1.5% | 0.0% | 4.0% | 0.5% | support |
| Scalpello | 2.9% | 2.2% | 0.3% | 0.3% | 0.5% | assault |
| Scafandro | 1.4% | 1.7% | 0.0% | 0.2% | 0.5% | support |
| Spora | 4.7% | 2.2% | 0.1% | 0.2% | 0.4% | assault |
| Strega di Cenere | 0.8% | 1.1% | 0.2% | 4.3% | 0.4% | assault |
| Maestrale | 1.8% | 1.2% | 0.0% | 0.9% | 0.4% | assault |
| Brina | 3.0% | 1.2% | 0.0% | 0.1% | 0.4% | support |
| Neutrino | 4.5% | 2.2% | 0.3% | 1.5% | 0.4% | strategist |
| Vipera | 3.8% | 1.6% | 0.0% | 2.7% | 0.4% | specialist |
| Murena | 0.4% | 1.4% | 0.0% | 0.4% | 0.4% | specialist |
| Spiffero | 0.2% | 1.1% | 0.0% | 0.9% | 0.4% | specialist |
| Memento | 1.9% | 1.4% | 0.1% | 0.2% | 0.4% | strategist |
| Babele | 0.9% | 1.2% | 0.0% | 0.3% | 0.3% | strategist |
| Fuliggine | 2.5% | 1.5% | 0.1% | 0.1% | 0.3% | specialist |
| Raxa | 2.9% | 1.5% | 0.0% | 0.3% | 0.3% | specialist |
| Diapason | 2.3% | 1.0% | 0.1% | 2.4% | 0.1% | support |

## Oracle (ricerca offline, intero catalogo)

Successi attesi in una partita media; P(100-0) media su 200 partite di prova.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Ul-Mar (strategist), Tor-Velun (assault), Brakk (tank), Inchiostra (support), Regina Nox (specialist) | Ul-Mar | 99.93 | 93.145% |
| 2 | Cronista (strategist), Madre Aurel (support), Kor-Vath (tank), Astra Nova (assault), Interruttore (specialist) | Kor-Vath | 99.93 | 93.145% |
| 3 | Ammiraglio Sereno (strategist), Kor-Vath (tank), Nadir (support), Interruttore (specialist), Astra Nova (assault) | Ammiraglio Sereno | 99.93 | 93.145% |
| 4 | Spettro Lieve (specialist), Ammiraglio Sereno (strategist), Astra Nova (assault), Kor-Vath (tank), Inchiostra (support) | Ammiraglio Sereno | 99.93 | 93.145% |
| 5 | Interruttore (specialist), Ul-Mar (strategist), Soglia (support), Tor-Velun (assault), Brakk (tank) | Tor-Velun | 99.93 | 93.139% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 53. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **190/200** (tutto l’archivio).
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **120/200**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Golem di fango alla cava | combat | Menhir (49) | +99.5% | Regina Nox (64) | +0.0% |
| Il portale delle fate | magic | Arcanista Veyra (52) | +99.5% | Regina Nox (64) | +0.0% |
| La runa del gelo eterno | magic | Nadir (52) | +99.5% | Regina Nox (64) | +0.0% |
| Il gemello psichico | mental | Silenzio (48) | +99.5% | Regina Nox (64) | +0.0% |
| Il burattinaio | mental | Silenzio (48) | +99.5% | Regina Nox (64) | +0.0% |
| Il sigillo spezzato | magic | Arcanista Veyra (52) | +99.5% | Regina Nox (64) | +0.0% |
| Il patto infernale | magic | Vincola (49) | +99.4% | Regina Nox (64) | +0.0% |
| La mente alveare | mental | Silenzio (48) | +99.4% | Regina Nox (64) | +0.0% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022, D-077 e D-081.
