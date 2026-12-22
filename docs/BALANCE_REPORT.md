# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-22.

- Ruleset `0.6.0-s99`, motore `1.2.0`, dati `0.13.0`.
- Catalogo: 291 varianti, 288 identità, 506 poteri, 200 missioni in archivio.
- Missioni: ogni partita ne pesca 100 dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (`missionDraw`, D-077).
- Punteggio: specializzazione ×2 attorno a 50, adattamento al ruolo 0.5 + 0.5 × affinità/100, ruolo non chiave ×0.8, distacco ×2 attorno a 65 (D-081).
- Probabilità: logistic((score − difficoltà + 1.5) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie; Worst solo i primi 2000); durata totale 796.6 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche 60, affinità 80, nessun tag/potere/sinergia) e sceglie il capitano migliore; Worst usa la stessa stima ma prende apposta la scelta peggiore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Worst | 100.00% | 25.85 | 25.95 | 11.14 | 9 | 18 | 25 | 33 | 46 | 0.00% | 0.00% | 0.00% | 0.00% | 8.22e-58 |
| Random | 100.00% | 60.77 | 60.76 | 14.11 | 37 | 51 | 61 | 71 | 83 | 1.53% | 0.37% | 0.05% | 0.02% | 7.78e-5 |
| Overall greedy | 100.00% | 75.53 | 75.54 | 12.00 | 54 | 68 | 77 | 85 | 93 | 11.97% | 3.69% | 0.46% | 0.22% | 0.175% |
| Role greedy | 100.00% | 79.51 | 79.54 | 10.33 | 62 | 73 | 80 | 87 | 95 | 17.52% | 6.33% | 1.20% | 0.51% | 0.447% |
| Balanced | 100.00% | 87.34 | 87.37 | 7.91 | 73 | 82 | 88 | 93 | 98 | 44.98% | 20.08% | 4.26% | 1.63% | 1.630% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 50–70 (D-081) | 60.77 | raggiunto |
| Balanced vs random | ≥ +20 (D-081) | +26.58 | raggiunto |
| Forbice delle squadre a caso (P95 − P5) | ≥ 35 (D-081) | 46 | raggiunto |
| Forbice delle squadre ragionate (P95 − P5) | ≥ 20 (D-081) | 25 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +11.81 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 1.63% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.02% < 1.63% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 12.79 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 190/200 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Worst | 191.60 | 12.68 |
| Random | 33.46 | 12.79 |
| Overall greedy | 33.07 | 11.15 |
| Role greedy | 28.68 | 9.58 |
| Balanced | 198.69 | 10.02 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Worst | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|---|
| combat (25) | 17.5% / 17.6% | 59.8% / 59.8% | 75.5% / 75.5% | 80.5% / 80.5% | 90.3% / 90.3% |
| rescue (15) | 42.2% / 42.4% | 83.0% / 82.9% | 92.5% / 92.5% | 94.6% / 94.6% | 97.4% / 97.4% |
| infiltration (10) | 33.2% / 33.3% | 63.6% / 63.6% | 80.9% / 80.9% | 87.1% / 87.1% | 87.2% / 87.2% |
| investigation (10) | 37.8% / 38.1% | 72.7% / 72.7% | 83.7% / 83.7% | 89.4% / 89.4% | 92.9% / 93.0% |
| magic (10) | 23.8% / 23.7% | 51.4% / 51.4% | 66.5% / 66.5% | 69.3% / 69.4% | 81.2% / 81.3% |
| cosmic (10) | 26.8% / 26.6% | 55.1% / 55.1% | 78.4% / 78.4% | 71.9% / 71.9% | 82.6% / 82.6% |
| mental (10) | 20.1% / 20.3% | 53.8% / 53.8% | 65.2% / 65.3% | 74.5% / 74.6% | 88.1% / 88.1% |
| catastrophe (5) | 12.9% / 12.7% | 45.7% / 45.6% | 61.6% / 61.5% | 71.3% / 71.3% | 77.7% / 77.7% |
| superboss (5) | 6.7% / 6.7% | 28.5% / 28.5% | 44.9% / 44.9% | 48.6% / 48.4% | 61.3% / 61.4% |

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
| Regina Nox | 0.7% | 3.2% | 18.2% | 2.3% | 9.8% | specialist |
| Meridiana | 0.1% | 2.4% | 13.2% | 6.2% | 7.9% | strategist |
| Ingegno | 2.2% | 3.6% | 12.8% | 4.2% | 7.3% | tank |
| Ysel | 0.1% | 1.9% | 10.0% | 1.2% | 6.8% | support |
| Tor-Velun | 0.4% | 2.4% | 10.7% | 1.2% | 6.2% | tank |
| Abissa | 0.3% | 2.9% | 12.4% | 0.6% | 5.5% | strategist |
| Morva | 0.3% | 2.8% | 9.1% | 5.6% | 5.4% | assault |
| Ammiraglio Sereno | 0.5% | 2.3% | 2.6% | 4.9% | 5.3% | strategist |
| Gigante Rossa | 1.9% | 3.0% | 6.2% | 3.2% | 5.2% | assault |
| Zolfo | 0.7% | 2.1% | 7.5% | 1.3% | 5.2% | assault |
| Kor-Vath | 0.1% | 1.8% | 0.5% | 6.0% | 4.9% | tank |
| Diga | 0.6% | 2.3% | 3.6% | 4.2% | 4.8% | tank |
| Cifra | 0.4% | 1.7% | 0.0% | 1.2% | 4.6% | strategist |
| Orizzonte | 1.3% | 2.9% | 3.9% | 1.1% | 4.2% | assault |
| Barbagianni | 0.1% | 1.7% | 0.1% | 4.4% | 4.1% | strategist |
| Astra Nova | 1.6% | 3.0% | 6.6% | 6.3% | 4.1% | assault |
| Glossa | 0.1% | 2.0% | 0.0% | 0.7% | 4.1% | strategist |
| Interruttore | 0.4% | 1.7% | 6.6% | 4.4% | 3.9% | specialist |
| Esattore | 0.5% | 2.5% | 2.1% | 2.1% | 3.8% | tank |
| Suggeritore | 0.1% | 1.6% | 3.0% | 3.6% | 3.8% | strategist |
| Caveau | 1.5% | 2.3% | 0.1% | 5.0% | 3.8% | tank |
| Martello | 0.2% | 2.9% | 2.9% | 1.4% | 3.7% | tank |
| Fucina | 0.9% | 2.4% | 12.7% | 0.5% | 3.6% | support |
| Sussurro | 1.3% | 1.9% | 2.2% | 0.8% | 3.6% | strategist |
| Carezza | 0.4% | 1.4% | 8.1% | 4.2% | 3.6% | support |
| Bidello | 1.3% | 2.7% | 0.3% | 2.1% | 3.5% | tank |
| Lega | 2.2% | 2.0% | 3.7% | 2.1% | 3.5% | tank |
| Madama Cromo | 1.8% | 2.1% | 3.8% | 6.6% | 3.4% | strategist |
| Re Frattura | 1.1% | 1.6% | 7.0% | 1.0% | 3.4% | strategist |
| Divoratrice | 3.7% | 2.9% | 7.9% | 5.8% | 3.3% | assault |
| Ul-Mar | 2.0% | 2.1% | 2.2% | 1.1% | 3.3% | strategist |
| Ceralacca | 0.6% | 1.6% | 1.4% | 2.0% | 3.3% | support |
| Zavorra | 0.2% | 1.9% | 4.3% | 0.2% | 3.3% | tank |
| Grandine | 0.1% | 1.5% | 3.6% | 2.7% | 3.2% | assault |
| Ferro Freddo | 0.1% | 1.5% | 3.0% | 0.5% | 3.2% | tank |
| Colosso d'Acciaio | 0.1% | 2.1% | 1.0% | 6.4% | 3.2% | tank |
| Firn | 0.4% | 2.4% | 0.0% | 1.9% | 3.2% | strategist |
| Marconista | 0.3% | 1.9% | 1.5% | 2.5% | 3.1% | strategist |
| Re Basalto | 0.9% | 2.0% | 1.9% | 4.0% | 2.9% | tank |
| Risorgiva | 1.5% | 1.7% | 0.9% | 0.4% | 2.9% | support |
| Capitana Ventura | 0.8% | 1.7% | 6.3% | 2.3% | 2.8% | strategist |
| Segugio | 0.4% | 2.1% | 0.7% | 0.3% | 2.8% | assault |
| Cambiale | 0.6% | 1.5% | 5.5% | 4.7% | 2.8% | strategist |
| Vecchia Salmastra | 0.9% | 1.9% | 0.0% | 1.9% | 2.8% | strategist |
| Pilastro | 0.9% | 1.9% | 0.0% | 2.3% | 2.8% | tank |
| Madre Aurel | 0.6% | 1.3% | 0.1% | 5.4% | 2.8% | support |
| Mangiaspade | 0.1% | 1.6% | 0.0% | 1.1% | 2.8% | tank |
| Vischio | 1.6% | 2.2% | 0.0% | 1.7% | 2.7% | assault |
| Vecchio Faggio | 1.0% | 1.9% | 0.7% | 2.0% | 2.7% | tank |
| Gorgo | 2.2% | 2.1% | 1.3% | 0.4% | 2.7% | tank |
| Plotone | 3.4% | 2.8% | 0.0% | 0.1% | 2.7% | tank |
| Becchino | 3.8% | 3.4% | 0.6% | 1.2% | 2.6% | strategist |
| Falena | 0.0% | 1.5% | 1.9% | 1.3% | 2.6% | assault |
| Balestriera Ilse | 0.4% | 1.9% | 5.1% | 1.4% | 2.6% | specialist |
| Ambra | 0.0% | 1.0% | 2.9% | 2.3% | 2.5% | support |
| Vibrato | 0.5% | 1.0% | 5.0% | 0.2% | 2.5% | assault |
| Faro | 1.4% | 2.1% | 7.4% | 1.6% | 2.5% | strategist |
| Astrolabio | 0.3% | 1.4% | 2.9% | 1.9% | 2.5% | strategist |
| Micelia | 0.1% | 1.3% | 1.7% | 0.3% | 2.5% | strategist |
| Gelicidio | 0.7% | 1.8% | 7.6% | 7.3% | 2.5% | specialist |
| Fratello Sale | 1.3% | 2.9% | 0.3% | 0.6% | 2.5% | support |
| Mira-Esh | 0.1% | 1.3% | 2.1% | 4.1% | 2.5% | specialist |
| Oen-Sa | 0.3% | 1.4% | 0.4% | 2.0% | 2.5% | support |
| Lama Neon | 0.1% | 1.5% | 3.3% | 3.5% | 2.5% | specialist |
| Eone | 0.8% | 1.8% | 2.0% | 1.2% | 2.4% | strategist |
| Menhir | 0.3% | 1.6% | 0.0% | 2.5% | 2.4% | tank |
| Lampara | 2.1% | 2.0% | 4.3% | 1.5% | 2.4% | assault |
| Prestanome | 0.9% | 1.5% | 3.1% | 3.4% | 2.4% | specialist |
| Cercapersone | 1.9% | 1.9% | 0.0% | 0.9% | 2.3% | support |
| Santona | 1.4% | 1.7% | 1.5% | 1.1% | 2.3% | support |
| Vedetta | 0.2% | 1.5% | 0.0% | 0.4% | 2.3% | assault |
| Pila | 0.8% | 1.7% | 1.5% | 0.1% | 2.3% | tank |
| Deltaplano | 0.9% | 2.4% | 0.0% | 0.2% | 2.3% | specialist |
| Scialuppa | 6.0% | 2.9% | 2.0% | 1.5% | 2.3% | support |
| Censore | 0.6% | 1.4% | 0.5% | 0.2% | 2.2% | strategist |
| Contatore | 0.8% | 1.8% | 1.3% | 1.5% | 2.2% | strategist |
| Barlume | 1.8% | 1.7% | 4.1% | 3.0% | 2.2% | support |
| Mastino | 2.0% | 2.0% | 0.2% | 2.3% | 2.2% | assault |
| Necrologio | 1.1% | 1.6% | 3.3% | 0.6% | 2.2% | strategist |
| Pendolo | 2.1% | 1.8% | 0.8% | 0.8% | 2.1% | tank |
| Nonno Tuono | 0.9% | 2.2% | 0.1% | 0.8% | 2.1% | assault |
| Ruggine | 1.8% | 2.1% | 0.9% | 0.3% | 2.1% | tank |
| Corallina | 0.5% | 1.9% | 1.7% | 4.4% | 2.1% | tank |
| Veth-Kar | 1.4% | 1.9% | 4.9% | 2.8% | 2.1% | assault |
| Argano | 0.4% | 1.9% | 3.2% | 0.3% | 2.1% | tank |
| Sonnambula | 0.9% | 1.6% | 0.1% | 0.9% | 2.0% | specialist |
| Velo | 0.1% | 1.6% | 3.7% | 2.6% | 2.0% | specialist |
| Giostraia | 0.9% | 1.3% | 5.5% | 1.5% | 2.0% | assault |
| Cervo Bianco | 4.0% | 2.8% | 10.6% | 1.0% | 2.0% | support |
| Cursore | 1.1% | 1.2% | 2.6% | 1.6% | 2.0% | specialist |
| Cavaliere Runico | 0.5% | 1.3% | 0.0% | 1.9% | 2.0% | tank |
| Letargo | 1.9% | 1.7% | 0.0% | 3.1% | 2.0% | support |
| Riscatto | 0.9% | 1.5% | 0.5% | 1.6% | 1.9% | support |
| Ottavia | 1.1% | 1.6% | 0.4% | 2.5% | 1.9% | specialist |
| Fosforo | 0.3% | 1.4% | 0.0% | 0.4% | 1.9% | specialist |
| Stormo | 1.4% | 1.9% | 1.0% | 0.7% | 1.9% | specialist |
| Entropia | 5.8% | 3.8% | 3.3% | 0.9% | 1.9% | assault |
| Vesk | 2.3% | 1.9% | 3.6% | 6.3% | 1.9% | assault |
| Quiete | 1.6% | 1.9% | 0.1% | 0.3% | 1.8% | support |
| Rumore Bianco | 2.4% | 2.4% | 0.1% | 1.1% | 1.8% | specialist |
| Blindato | 1.3% | 2.0% | 5.6% | 5.4% | 1.8% | tank |
| Doc Sutura | 0.5% | 2.0% | 0.0% | 7.2% | 1.8% | support |
| Turbina | 0.3% | 1.6% | 8.4% | 1.9% | 1.8% | assault |
| Narvalo | 0.4% | 1.6% | 0.3% | 0.3% | 1.8% | tank |
| Insonnia | 7.2% | 2.2% | 5.5% | 1.1% | 1.8% | support |
| Buriana | 0.9% | 1.4% | 1.0% | 2.4% | 1.8% | assault |
| Polena | 0.1% | 1.2% | 0.4% | 1.2% | 1.8% | tank |
| Gargolla | 0.7% | 1.3% | 2.5% | 1.1% | 1.8% | assault |
| Agente Zero | 0.3% | 0.9% | 2.2% | 2.1% | 1.8% | strategist |
| Bruma | 2.5% | 1.9% | 1.5% | 2.5% | 1.7% | strategist |
| Cordata | 3.0% | 2.1% | 0.5% | 0.3% | 1.7% | tank |
| Cavallone | 0.4% | 1.7% | 0.1% | 0.6% | 1.7% | tank |
| Megafono | 1.6% | 1.9% | 6.8% | 0.4% | 1.7% | assault |
| Talpa | 2.8% | 2.0% | 0.5% | 0.9% | 1.7% | specialist |
| Labirinto | 1.8% | 1.5% | 2.5% | 0.9% | 1.7% | strategist |
| Contrafforte | 2.1% | 2.1% | 0.1% | 1.3% | 1.7% | tank |
| Salvavita | 1.0% | 1.6% | 0.0% | 2.7% | 1.7% | tank |
| Pantomima | 2.1% | 1.4% | 0.6% | 1.0% | 1.6% | specialist |
| Mirino | 1.1% | 2.1% | 0.7% | 1.9% | 1.6% | specialist |
| Lupo d'Argento | 0.9% | 2.6% | 0.0% | 1.7% | 1.6% | assault |
| Bisestile | 0.3% | 1.4% | 0.0% | 2.1% | 1.6% | tank |
| Krill | 1.1% | 1.4% | 5.6% | 0.5% | 1.6% | tank |
| Arcanista Veyra | 0.7% | 1.3% | 0.2% | 1.9% | 1.6% | support |
| Faglia | 0.8% | 1.9% | 0.0% | 3.0% | 1.6% | assault |
| Slavina | 0.1% | 1.5% | 0.0% | 0.9% | 1.5% | tank |
| Calice | 0.7% | 1.6% | 2.7% | 0.7% | 1.5% | specialist |
| Cometa | 0.2% | 1.1% | 0.7% | 2.5% | 1.5% | assault |
| Inchiostra | 1.0% | 1.4% | 0.8% | 0.5% | 1.5% | support |
| Gravis | 1.7% | 2.0% | 1.4% | 0.4% | 1.5% | tank |
| Egida | 3.9% | 2.6% | 0.0% | 1.1% | 1.5% | tank |
| Zenit | 0.2% | 1.4% | 2.1% | 0.8% | 1.5% | assault |
| Paravento | 1.2% | 1.3% | 0.9% | 1.5% | 1.5% | tank |
| Chiromante | 0.4% | 1.7% | 0.0% | 0.2% | 1.5% | strategist |
| Scia | 0.8% | 1.1% | 0.0% | 4.1% | 1.4% | specialist |
| Fondale | 2.2% | 2.2% | 0.0% | 2.1% | 1.4% | strategist |
| Scarica | 2.3% | 1.4% | 0.5% | 3.0% | 1.4% | assault |
| Cardo | 0.4% | 1.4% | 0.0% | 0.8% | 1.4% | specialist |
| Traghettatore | 2.8% | 2.1% | 4.3% | 0.3% | 1.4% | strategist |
| Pulviscolo | 3.5% | 1.9% | 0.9% | 0.5% | 1.4% | support |
| Nulla | 7.8% | 2.7% | 1.8% | 0.4% | 1.4% | specialist |
| Comare Malocchio | 0.4% | 1.4% | 0.0% | 0.5% | 1.4% | strategist |
| Leva | 0.2% | 1.5% | 5.0% | 1.5% | 1.4% | assault |
| Airone Bianco | 0.1% | 1.2% | 0.0% | 5.8% | 1.4% | support |
| Riflessa | 3.8% | 2.6% | 4.5% | 1.3% | 1.4% | specialist |
| Cartografa | 0.5% | 1.4% | 0.1% | 1.2% | 1.4% | strategist |
| Sfratto | 1.1% | 1.4% | 7.3% | 0.6% | 1.4% | assault |
| Portinaia | 0.6% | 1.4% | 0.0% | 0.4% | 1.3% | support |
| Tregua | 0.3% | 1.2% | 0.0% | 0.8% | 1.3% | support |
| Tecnoprete Ixil | 0.9% | 1.4% | 5.5% | 5.1% | 1.3% | strategist |
| Cantore Profondo | 0.4% | 1.4% | 0.0% | 0.1% | 1.3% | support |
| Tramontana | 1.8% | 1.4% | 4.4% | 0.1% | 1.3% | support |
| Cerino | 3.0% | 1.2% | 0.2% | 2.0% | 1.3% | assault |
| Banchiera | 1.5% | 2.0% | 0.0% | 2.7% | 1.3% | strategist |
| Edera | 2.1% | 2.3% | 0.7% | 0.3% | 1.3% | tank |
| Parelio | 2.3% | 1.8% | 2.6% | 0.9% | 1.2% | assault |
| Galaverna | 2.1% | 2.1% | 1.1% | 0.4% | 1.2% | support |
| Panico | 0.4% | 1.4% | 5.8% | 0.4% | 1.2% | specialist |
| Molla | 3.1% | 2.2% | 2.5% | 0.0% | 1.2% | tank |
| Zecca | 4.0% | 2.1% | 0.0% | 1.4% | 1.2% | specialist |
| Brace | 0.8% | 1.0% | 2.1% | 2.6% | 1.2% | assault |
| Stoppino | 3.9% | 2.3% | 0.0% | 0.4% | 1.2% | tank |
| Almanacco | 0.5% | 1.3% | 0.4% | 1.3% | 1.1% | strategist |
| Linfa | 5.5% | 1.8% | 0.0% | 7.0% | 1.1% | support |
| Scriba Oren | 0.1% | 0.9% | 4.1% | 0.5% | 1.1% | strategist |
| Clessidra | 0.7% | 1.2% | 0.2% | 2.0% | 1.1% | support |
| Mina | 0.4% | 1.2% | 0.8% | 0.5% | 1.1% | assault |
| Morena | 4.8% | 1.9% | 0.0% | 3.6% | 1.1% | tank |
| Bonaccia | 1.1% | 1.2% | 0.0% | 1.7% | 1.1% | support |
| Stalattite | 0.6% | 1.7% | 0.0% | 2.2% | 1.1% | support |
| Sinapsi | 0.4% | 1.3% | 0.0% | 1.6% | 1.1% | strategist |
| Ritornello | 2.2% | 2.3% | 0.1% | 1.5% | 1.1% | support |
| Cartapesta | 1.0% | 1.6% | 0.8% | 0.2% | 1.1% | specialist |
| Contrattempo | 2.6% | 1.2% | 2.4% | 0.6% | 1.1% | specialist |
| Rovo | 6.3% | 2.3% | 3.5% | 0.5% | 1.1% | support |
| Brakk | 0.1% | 1.8% | 0.0% | 2.1% | 1.1% | tank |
| Coro | 0.8% | 1.4% | 0.2% | 1.0% | 1.1% | strategist |
| Professor Oblio | 0.4% | 0.9% | 0.3% | 3.2% | 1.1% | strategist |
| Bordata | 2.5% | 1.1% | 0.3% | 0.5% | 1.0% | assault |
| Inquilino | 3.0% | 1.6% | 4.5% | 0.9% | 1.0% | specialist |
| Crepaccio | 2.3% | 1.6% | 2.6% | 1.7% | 1.0% | specialist |
| Vela Solare | 3.4% | 2.4% | 0.6% | 0.8% | 1.0% | support |
| Disturbo | 0.4% | 1.6% | 0.0% | 0.4% | 1.0% | specialist |
| Calamita | 5.9% | 2.1% | 1.0% | 0.7% | 1.0% | assault |
| Mozzo | 4.2% | 1.7% | 0.0% | 0.5% | 1.0% | specialist |
| Quell | 1.9% | 1.5% | 0.4% | 0.4% | 1.0% | support |
| Penombra | 1.9% | 1.2% | 0.2% | 2.7% | 1.0% | specialist |
| Imbonitore | 2.7% | 1.9% | 0.0% | 0.8% | 1.0% | strategist |
| Sorella Lumen | 1.2% | 1.1% | 0.0% | 4.5% | 1.0% | support |
| Bombo | 3.6% | 1.7% | 0.0% | 2.4% | 1.0% | tank |
| Asceta Ilun | 0.9% | 1.4% | 0.6% | 2.9% | 1.0% | support |
| Lince Grigia | 5.2% | 1.8% | 0.1% | 5.8% | 1.0% | specialist |
| Muta | 5.5% | 3.1% | 0.1% | 0.6% | 1.0% | specialist |
| Pettegola | 0.3% | 1.2% | 0.0% | 0.8% | 1.0% | strategist |
| Idrante | 1.3% | 2.2% | 0.0% | 0.4% | 1.0% | tank |
| Maschera | 1.0% | 1.2% | 0.3% | 0.3% | 1.0% | specialist |
| Miraggio | 0.6% | 1.0% | 3.7% | 2.4% | 0.9% | specialist |
| Isobara | 2.4% | 1.7% | 2.1% | 0.3% | 0.9% | strategist |
| Vincola | 1.5% | 1.1% | 0.0% | 0.5% | 0.9% | strategist |
| Antenna | 1.0% | 2.0% | 0.0% | 1.1% | 0.9% | support |
| Mano Lunga | 1.1% | 2.0% | 7.2% | 0.0% | 0.9% | tank |
| Scheggia | 1.8% | 1.2% | 0.9% | 1.3% | 0.9% | specialist |
| Prisma | 1.2% | 1.4% | 0.2% | 0.1% | 0.9% | specialist |
| Conchiglia | 2.1% | 1.3% | 0.0% | 1.5% | 0.9% | support |
| Trapezista | 1.4% | 1.6% | 1.0% | 1.1% | 0.9% | support |
| Circuito | 1.8% | 1.3% | 0.0% | 3.9% | 0.9% | strategist |
| Voltaria | 3.9% | 1.8% | 2.3% | 7.0% | 0.9% | assault |
| Silenzio | 1.6% | 2.1% | 0.0% | 4.8% | 0.9% | support |
| Lanterna | 2.8% | 1.2% | 0.6% | 3.3% | 0.9% | specialist |
| Grimaldello | 0.5% | 1.5% | 0.0% | 0.8% | 0.9% | specialist |
| Gemma | 8.7% | 2.0% | 0.0% | 0.7% | 0.9% | support |
| Oracolo Sefira | 3.6% | 1.6% | 0.0% | 5.1% | 0.9% | strategist |
| Domatrice Xel | 2.9% | 1.8% | 2.8% | 2.0% | 0.9% | strategist |
| Disgelo | 3.0% | 1.3% | 0.0% | 0.8% | 0.9% | support |
| Sciame | 3.1% | 1.8% | 3.7% | 1.1% | 0.8% | specialist |
| Banchisa | 5.1% | 1.8% | 0.0% | 3.7% | 0.8% | tank |
| Dravh | 3.0% | 2.3% | 0.4% | 0.3% | 0.8% | tank |
| Lancetta | 0.1% | 1.0% | 0.1% | 1.0% | 0.8% | specialist |
| Ghiandaia | 3.0% | 2.0% | 1.5% | 0.2% | 0.8% | specialist |
| Golem di Fonte | 0.9% | 1.4% | 0.0% | 4.4% | 0.8% | tank |
| Nebbia | 1.5% | 1.0% | 0.1% | 1.0% | 0.8% | specialist |
| Isotopo | 6.0% | 1.8% | 0.5% | 2.1% | 0.8% | assault |
| Libeccio | 0.1% | 1.1% | 3.4% | 0.8% | 0.8% | assault |
| Soglia | 2.3% | 1.8% | 0.1% | 0.3% | 0.8% | support |
| Zephyra | 0.9% | 1.3% | 0.0% | 0.7% | 0.8% | specialist |
| Nadir | 1.3% | 1.3% | 0.0% | 0.9% | 0.8% | support |
| Fuso | 0.9% | 1.1% | 0.0% | 2.1% | 0.8% | specialist |
| Vetraia | 2.1% | 1.7% | 0.2% | 0.2% | 0.8% | tank |
| Dormiveglia | 0.3% | 1.1% | 1.3% | 0.5% | 0.8% | support |
| Ala Cremisi | 2.2% | 1.2% | 0.7% | 2.4% | 0.8% | specialist |
| Viandante | 1.6% | 1.5% | 2.1% | 2.4% | 0.8% | specialist |
| Polarità | 7.6% | 2.9% | 0.0% | 2.4% | 0.8% | support |
| Titanella | 0.3% | 1.5% | 0.0% | 2.7% | 0.7% | tank |
| Perla | 5.5% | 1.9% | 0.0% | 2.1% | 0.7% | support |
| Cerotto | 3.6% | 1.8% | 0.0% | 2.9% | 0.7% | support |
| Tessitrice | 5.0% | 1.9% | 0.4% | 0.2% | 0.7% | specialist |
| Messaggera Tal | 1.8% | 1.8% | 0.0% | 0.2% | 0.7% | support |
| Bastione | 0.4% | 1.2% | 0.0% | 3.5% | 0.7% | tank |
| Ancora | 1.3% | 1.9% | 0.0% | 5.1% | 0.7% | tank |
| Asteroide | 0.5% | 2.1% | 0.0% | 1.8% | 0.7% | tank |
| Protocollo | 1.3% | 1.2% | 0.1% | 0.5% | 0.7% | specialist |
| Alchimista Tessa | 0.9% | 1.7% | 1.3% | 1.0% | 0.7% | strategist |
| Spettro Lieve | 2.0% | 1.3% | 3.9% | 5.4% | 0.7% | specialist |
| Varco | 2.5% | 0.9% | 0.0% | 0.5% | 0.7% | specialist |
| Riverbero | 1.1% | 1.7% | 0.0% | 0.5% | 0.7% | tank |
| Vespa | 0.0% | 1.3% | 1.2% | 0.6% | 0.7% | specialist |
| Specchio | 8.5% | 2.2% | 0.0% | 1.4% | 0.6% | specialist |
| Babau | 0.7% | 1.4% | 0.4% | 0.3% | 0.6% | specialist |
| Funambola | 1.5% | 1.7% | 0.0% | 0.6% | 0.6% | specialist |
| Fessura | 1.5% | 1.1% | 0.2% | 2.9% | 0.6% | specialist |
| Usbergo | 4.0% | 2.1% | 0.0% | 0.5% | 0.6% | tank |
| Risacca | 3.2% | 1.3% | 0.6% | 0.9% | 0.6% | assault |
| Inerzia | 2.3% | 2.8% | 0.0% | 1.1% | 0.6% | tank |
| Dottor Morfeo | 2.5% | 1.3% | 2.2% | 0.4% | 0.6% | support |
| Fiocina | 0.4% | 1.1% | 0.7% | 2.1% | 0.6% | assault |
| Barelliera | 1.4% | 1.4% | 0.0% | 3.8% | 0.6% | support |
| Bullone | 1.1% | 1.5% | 0.0% | 0.8% | 0.5% | support |
| Lusinga | 2.1% | 1.5% | 0.0% | 0.2% | 0.5% | strategist |
| Solstizio | 5.7% | 1.8% | 0.0% | 0.7% | 0.5% | support |
| Rintocco | 2.8% | 1.3% | 0.5% | 1.1% | 0.5% | specialist |
| Sirena | 6.6% | 1.8% | 0.0% | 1.3% | 0.5% | support |
| Murena | 0.3% | 1.4% | 0.0% | 0.4% | 0.5% | specialist |
| Gabbiano | 0.4% | 1.5% | 0.0% | 0.0% | 0.5% | support |
| Spora | 4.5% | 2.0% | 0.1% | 0.2% | 0.5% | specialist |
| Duna | 2.3% | 0.9% | 1.7% | 0.8% | 0.5% | specialist |
| Seppia | 1.6% | 1.1% | 0.0% | 0.2% | 0.5% | specialist |
| Gelo | 1.6% | 1.6% | 3.4% | 0.1% | 0.5% | assault |
| Cronista | 1.1% | 1.3% | 0.1% | 0.6% | 0.5% | support |
| Siero | 6.4% | 1.9% | 0.0% | 0.9% | 0.5% | specialist |
| Neutrino | 4.3% | 2.3% | 0.2% | 1.4% | 0.5% | strategist |
| Inquisitrice Saal | 0.5% | 1.4% | 0.0% | 0.4% | 0.5% | specialist |
| Ossaia | 4.8% | 2.1% | 0.1% | 0.3% | 0.5% | assault |
| Chiodo | 4.3% | 1.7% | 0.0% | 0.9% | 0.5% | tank |
| Lucerna | 1.8% | 1.3% | 0.0% | 0.3% | 0.5% | support |
| Ninnananna | 4.2% | 1.8% | 0.0% | 1.4% | 0.5% | specialist |
| Vipera | 3.1% | 1.4% | 0.0% | 2.5% | 0.4% | assault |
| Spiffero | 0.1% | 1.0% | 0.0% | 0.8% | 0.4% | specialist |
| Scafandro | 1.6% | 1.8% | 0.0% | 0.2% | 0.4% | support |
| Memento | 1.3% | 1.2% | 0.1% | 0.2% | 0.4% | support |
| Scalpello | 2.9% | 1.8% | 0.3% | 0.2% | 0.4% | assault |
| Brina | 2.7% | 1.1% | 0.0% | 0.1% | 0.4% | support |
| Malasorte | 5.1% | 1.5% | 0.0% | 0.2% | 0.4% | specialist |
| Babele | 0.9% | 1.2% | 0.0% | 0.3% | 0.3% | strategist |
| Maestrale | 1.4% | 1.1% | 0.0% | 0.8% | 0.3% | assault |
| Strega di Cenere | 0.9% | 1.0% | 0.2% | 4.2% | 0.3% | assault |
| Fuliggine | 2.8% | 1.4% | 0.1% | 0.0% | 0.3% | specialist |
| Elementa | 1.1% | 1.1% | 0.3% | 0.6% | 0.3% | assault |
| Raxa | 2.5% | 1.4% | 0.0% | 0.3% | 0.3% | specialist |
| Diapason | 2.7% | 1.1% | 0.0% | 2.3% | 0.1% | support |

## Oracle (ricerca offline, intero catalogo)

Successi attesi in una partita media; P(100-0) media su 200 partite di prova.

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Ammiraglio Sereno (strategist), Kor-Vath (tank), Astra Nova (assault), Interruttore (specialist), Madre Aurel (support) | Ammiraglio Sereno | 99.91 | 91.483% |
| 2 | Astra Nova (assault), Tecnoprete Ixil (support), Meridiana (strategist), Kor-Vath (tank), Fosforo (specialist) | Kor-Vath | 99.91 | 91.471% |
| 3 | Sussurro (strategist), Astra Nova (assault), Kor-Vath (tank), Nadir (support), Contrattempo (specialist) | Kor-Vath | 99.91 | 91.438% |
| 4 | Clessidra (support), Menhir (tank), Interruttore (specialist), Galaverna (assault), Meridiana (strategist) | Meridiana | 99.91 | 91.428% |
| 5 | Necrologio (strategist), Kor-Vath (tank), Vela Solare (support), Astra Nova (assault), Prestanome (specialist) | Kor-Vath | 99.91 | 91.399% |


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
