# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-14.

- Ruleset `0.3.0-s99`, motore `1.0.0`, dati `0.5.0`.
- Catalogo: 163 varianti, 160 identità, 506 poteri, 100 missioni.
- Probabilità: logistic((score − difficoltà + 17) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie); durata totale 1728.7 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni, con gli slot vuoti riempiti da un profilo neutro (statistiche 50, affinità 75, nessun tag/potere/sinergia) e sceglie il capitano migliore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 100.00% | 82.10 | 82.09 | 5.62 | 72 | 78 | 82 | 86 | 91 | 8.63% | 0.57% | 0.01% | 0.00% | 5.62e-6 |
| Overall greedy | 100.00% | 88.88 | 88.88 | 4.23 | 82 | 86 | 89 | 92 | 96 | 46.16% | 8.67% | 0.25% | 0.03% | 4.65e-4 |
| Role greedy | 100.00% | 84.91 | 84.94 | 5.50 | 76 | 81 | 85 | 89 | 94 | 20.50% | 3.24% | 0.16% | 0.03% | 4.68e-4 |
| Balanced | 100.00% | 91.37 | 91.39 | 3.76 | 85 | 89 | 92 | 94 | 97 | 70.87% | 20.99% | 1.14% | 0.18% | 0.226% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 65–85 | 82.10 | raggiunto |
| Balanced vs random | ≥ +3 | +9.27 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +2.49 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 0.18% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 0.18% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 10.28 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 85/100 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Random | 78.65 | 10.28 |
| Overall greedy | 92.11 | 12.17 |
| Role greedy | 102.88 | 12.90 |
| Balanced | 227.14 | 9.98 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|
| combat (25) | 87.7% / 87.7% | 93.6% / 93.5% | 88.5% / 88.5% | 94.2% / 94.2% |
| rescue (15) | 92.8% / 92.8% | 95.7% / 95.7% | 94.2% / 94.2% | 96.2% / 96.2% |
| infiltration (10) | 87.3% / 87.2% | 92.5% / 92.4% | 91.9% / 91.9% | 93.6% / 93.6% |
| investigation (10) | 91.5% / 91.5% | 94.9% / 94.9% | 94.4% / 94.4% | 97.2% / 97.1% |
| magic (10) | 74.5% / 74.6% | 82.1% / 82.2% | 79.0% / 79.1% | 89.2% / 89.3% |
| cosmic (10) | 81.8% / 81.9% | 93.5% / 93.5% | 83.8% / 83.8% | 93.0% / 93.0% |
| mental (10) | 77.5% / 77.6% | 84.4% / 84.4% | 82.8% / 82.9% | 92.2% / 92.3% |
| catastrophe (5) | 80.2% / 80.2% | 88.8% / 89.0% | 84.1% / 84.2% | 91.0% / 91.0% |
| superboss (5) | 19.4% / 19.4% | 39.2% / 39.2% | 25.3% / 25.3% | 46.3% / 46.3% |

## Offerte (stessa generazione per tutte le strategie fino alla prima scelta divergente; dati della strategia Random)

- Offerte generate: 50.000; con ≥ 3 identità eleggibili: 100.0%; fallback: 0.00%; offerte vuote: 0.

| Coppia di dimensioni | Frequenza |
|---|---|
| faction + power | 6.96% |
| faction + universe | 6.88% |
| faction + origin | 6.86% |
| power + universe | 5.71% |
| origin + universe | 5.64% |
| origin + power | 5.61% |
| faction + role | 5.61% |
| faction + powerTier | 5.52% |
| origin + role | 4.86% |
| power + powerTier | 4.63% |
| powerTier + universe | 4.62% |
| power + role | 4.60% |
| role + universe | 4.50% |
| origin + powerTier | 4.46% |
| alignment + faction | 4.02% |
| powerTier + role | 3.64% |
| alignment + power | 3.58% |
| alignment + origin | 3.48% |
| alignment + universe | 3.36% |
| alignment + powerTier | 2.83% |
| alignment + role | 2.64% |

## Utilizzo degli eroi (percentuale di draft in cui l’identità è scelta)

| Identità | Random | Overall greedy | Role greedy | Balanced | Ruolo più usato (Balanced) |
|---|---|---|---|---|---|
| Ingegno | 6.1% | 19.2% | 6.8% | 16.4% | tank |
| Regina Nox | 5.1% | 27.8% | 5.1% | 16.3% | specialist |
| Abissa | 5.0% | 18.1% | 3.0% | 16.2% | tank |
| Tor-Velun | 3.6% | 15.3% | 1.4% | 12.2% | tank |
| Ysel | 2.4% | 12.2% | 2.4% | 11.5% | support |
| Glossa | 3.8% | 0.2% | 1.6% | 11.0% | specialist |
| Fucina | 4.7% | 21.7% | 1.3% | 10.6% | support |
| Traghettatore | 4.2% | 11.9% | 0.7% | 8.6% | assault |
| Kor-Vath | 3.6% | 3.9% | 9.3% | 8.6% | tank |
| Meridiana | 3.0% | 15.5% | 8.6% | 8.3% | strategist |
| Morva | 4.9% | 14.4% | 9.4% | 8.3% | assault |
| Astra Nova | 4.3% | 13.6% | 8.2% | 8.2% | assault |
| Sussurro | 2.5% | 6.6% | 2.6% | 8.0% | specialist |
| Pilastro | 3.2% | 3.8% | 5.2% | 7.9% | tank |
| Cardo | 2.9% | 0.4% | 1.2% | 7.9% | specialist |
| Faro | 3.1% | 12.6% | 2.4% | 7.9% | tank |
| Lega | 3.9% | 6.2% | 2.7% | 7.7% | tank |
| Arcanista Veyra | 2.3% | 4.8% | 2.9% | 7.5% | support |
| Ammiraglio Sereno | 2.9% | 3.9% | 5.3% | 7.5% | strategist |
| Balestriera Ilse | 4.0% | 7.4% | 1.8% | 7.5% | specialist |
| Vecchia Salmastra | 4.5% | 0.0% | 4.7% | 7.3% | strategist |
| Idrante | 4.3% | 5.1% | 0.1% | 7.1% | tank |
| Re Frattura | 2.6% | 7.4% | 2.2% | 6.8% | strategist |
| Orizzonte | 4.1% | 7.4% | 2.2% | 6.6% | assault |
| Nonno Tuono | 3.8% | 9.0% | 2.5% | 6.5% | strategist |
| Rumore Bianco | 4.2% | 2.0% | 3.3% | 6.2% | specialist |
| Madre Aurel | 2.3% | 0.6% | 7.1% | 6.0% | support |
| Vincola | 2.6% | 0.2% | 1.8% | 5.8% | strategist |
| Pendolo | 3.3% | 2.1% | 3.4% | 5.6% | tank |
| Babele | 2.8% | 0.1% | 1.0% | 5.5% | strategist |
| Velo | 3.1% | 12.0% | 5.6% | 5.4% | specialist |
| Divoratrice | 3.6% | 7.9% | 4.9% | 5.3% | assault |
| Ul-Mar | 3.3% | 6.0% | 3.2% | 5.2% | strategist |
| Fratello Sale | 5.1% | 0.7% | 1.2% | 4.9% | support |
| Vecchio Faggio | 4.3% | 1.2% | 3.7% | 4.6% | tank |
| Cantore Profondo | 2.7% | 1.4% | 0.5% | 4.5% | support |
| Lama Neon | 3.4% | 8.6% | 6.1% | 4.5% | assault |
| Risacca | 3.5% | 9.0% | 1.8% | 4.5% | assault |
| Polarità | 4.9% | 2.0% | 6.5% | 4.5% | assault |
| Madama Cromo | 3.3% | 7.9% | 8.8% | 4.5% | strategist |
| Silenzio | 3.2% | 0.4% | 7.0% | 4.4% | support |
| Stormo | 3.4% | 4.9% | 1.9% | 4.3% | specialist |
| Isotopo | 3.6% | 5.0% | 4.6% | 4.3% | assault |
| Ruggine | 4.3% | 7.7% | 1.0% | 4.2% | tank |
| Sonnambula | 2.5% | 5.9% | 1.1% | 4.1% | specialist |
| Antenna | 3.5% | 0.9% | 1.2% | 4.0% | strategist |
| Re Basalto | 3.7% | 1.8% | 5.6% | 4.0% | tank |
| Mira-Esh | 2.4% | 6.3% | 7.3% | 4.0% | specialist |
| Capitana Ventura | 2.7% | 8.9% | 4.2% | 3.9% | strategist |
| Calice | 3.1% | 5.8% | 0.8% | 3.9% | specialist |
| Agente Zero | 2.2% | 5.8% | 4.3% | 3.7% | strategist |
| Maschera | 2.4% | 0.8% | 1.6% | 3.7% | specialist |
| Colosso d'Acciaio | 3.6% | 1.1% | 10.0% | 3.7% | tank |
| Cervo Bianco | 5.7% | 18.5% | 2.2% | 3.6% | support |
| Cavaliere Runico | 2.6% | 0.0% | 4.1% | 3.2% | tank |
| Narvalo | 3.3% | 2.6% | 0.5% | 3.0% | tank |
| Pulviscolo | 2.5% | 5.6% | 2.0% | 3.0% | support |
| Eone | 3.1% | 2.1% | 2.7% | 2.8% | specialist |
| Nebbia | 2.2% | 1.3% | 2.2% | 2.8% | specialist |
| Spettro Lieve | 2.9% | 0.0% | 9.1% | 2.7% | specialist |
| Airone Bianco | 2.8% | 0.2% | 10.8% | 2.7% | support |
| Lupo d'Argento | 5.0% | 0.1% | 3.0% | 2.7% | assault |
| Quiete | 3.5% | 0.0% | 1.1% | 2.6% | support |
| Elementa | 2.1% | 2.2% | 0.9% | 2.6% | assault |
| Ancora | 3.4% | 0.6% | 8.3% | 2.6% | tank |
| Voltaria | 3.2% | 6.0% | 8.9% | 2.6% | assault |
| Sorella Lumen | 1.9% | 0.8% | 6.9% | 2.6% | support |
| Linfa | 3.4% | 0.5% | 11.2% | 2.6% | support |
| Egida | 4.9% | 1.2% | 2.5% | 2.5% | tank |
| Riverbero | 3.3% | 0.0% | 1.2% | 2.5% | tank |
| Ottavia | 3.0% | 1.4% | 3.3% | 2.5% | specialist |
| Gorgo | 2.7% | 0.0% | 1.1% | 2.4% | tank |
| Usbergo | 3.1% | 1.4% | 1.8% | 2.4% | tank |
| Banchisa | 4.0% | 0.3% | 4.5% | 2.3% | tank |
| Edera | 4.2% | 3.4% | 0.3% | 2.3% | tank |
| Professor Oblio | 1.8% | 0.0% | 3.6% | 2.2% | strategist |
| Prisma | 2.8% | 4.5% | 0.2% | 2.2% | specialist |
| Soglia | 3.0% | 0.2% | 3.1% | 2.1% | support |
| Coro | 2.6% | 0.0% | 2.9% | 2.1% | strategist |
| Bordata | 2.5% | 0.2% | 0.8% | 2.0% | assault |
| Mirino | 3.3% | 0.2% | 2.5% | 1.9% | assault |
| Vela Solare | 4.9% | 1.8% | 1.9% | 1.9% | support |
| Alchimista Tessa | 3.4% | 3.3% | 2.3% | 1.8% | specialist |
| Grimaldello | 2.5% | 0.6% | 0.3% | 1.8% | specialist |
| Nadir | 2.3% | 0.0% | 1.6% | 1.8% | support |
| Mastino | 4.2% | 0.0% | 4.5% | 1.7% | assault |
| Fiocina | 2.7% | 5.5% | 4.1% | 1.7% | specialist |
| Talpa | 3.2% | 1.7% | 1.6% | 1.7% | specialist |
| Cerotto | 2.1% | 0.0% | 2.5% | 1.7% | support |
| Nulla | 4.5% | 3.6% | 0.7% | 1.6% | tank |
| Doc Sutura | 3.6% | 0.0% | 9.7% | 1.6% | support |
| Muta | 4.6% | 1.4% | 0.9% | 1.6% | assault |
| Malasorte | 2.8% | 1.9% | 0.6% | 1.6% | specialist |
| Zenit | 3.0% | 3.1% | 1.1% | 1.5% | assault |
| Perla | 3.0% | 0.2% | 2.5% | 1.5% | support |
| Memento | 3.1% | 1.7% | 0.3% | 1.5% | strategist |
| Dravh | 3.5% | 2.4% | 0.8% | 1.4% | tank |
| Bullone | 2.9% | 0.4% | 1.3% | 1.4% | support |
| Varco | 2.6% | 1.8% | 0.6% | 1.4% | specialist |
| Inerzia | 3.6% | 1.5% | 3.0% | 1.3% | tank |
| Lanterna | 1.8% | 1.4% | 3.7% | 1.3% | specialist |
| Disturbo | 2.6% | 0.0% | 0.1% | 1.3% | specialist |
| Circuito | 2.1% | 0.0% | 6.6% | 1.2% | strategist |
| Vipera | 2.3% | 0.6% | 3.4% | 1.2% | specialist |
| Scalpello | 4.1% | 3.6% | 0.5% | 1.1% | assault |
| Vespa | 2.7% | 0.7% | 1.5% | 1.1% | specialist |
| Turbina | 3.2% | 13.0% | 2.5% | 1.1% | assault |
| Raxa | 2.2% | 0.0% | 0.3% | 1.1% | specialist |
| Ambra | 2.0% | 0.8% | 3.3% | 1.1% | support |
| Oracolo Sefira | 2.4% | 0.0% | 6.7% | 1.1% | strategist |
| Maestrale | 2.5% | 0.9% | 1.3% | 1.0% | assault |
| Fuliggine | 2.5% | 2.2% | 0.1% | 1.0% | assault |
| Zecca | 2.4% | 0.0% | 0.9% | 1.0% | specialist |
| Vesk | 3.3% | 0.3% | 6.0% | 0.9% | assault |
| Lusinga | 2.6% | 0.8% | 1.0% | 0.9% | strategist |
| Specchio | 3.2% | 0.0% | 1.4% | 0.9% | specialist |
| Gemma | 3.5% | 0.0% | 2.6% | 0.9% | support |
| Scafandro | 3.9% | 1.3% | 0.4% | 0.9% | tank |
| Scheggia | 2.4% | 0.1% | 0.8% | 0.8% | assault |
| Miraggio | 2.1% | 4.7% | 5.3% | 0.8% | specialist |
| Siero | 2.8% | 0.0% | 1.0% | 0.8% | specialist |
| Sirena | 3.1% | 0.9% | 1.9% | 0.7% | support |
| Martello | 3.8% | 0.0% | 1.7% | 0.7% | tank |
| Cronista | 2.2% | 0.0% | 1.5% | 0.7% | strategist |
| Brina | 2.4% | 0.0% | 1.7% | 0.7% | support |
| Lancetta | 2.0% | 1.0% | 1.2% | 0.7% | specialist |
| Sciame | 3.3% | 1.3% | 2.6% | 0.7% | specialist |
| Ala Cremisi | 2.2% | 2.3% | 4.1% | 0.6% | specialist |
| Vibrato | 2.2% | 1.3% | 0.6% | 0.6% | assault |
| Murena | 2.3% | 0.1% | 1.1% | 0.6% | assault |
| Zephyra | 2.4% | 0.0% | 1.1% | 0.5% | specialist |
| Duna | 1.9% | 2.2% | 1.7% | 0.5% | specialist |
| Clessidra | 2.6% | 0.0% | 4.0% | 0.5% | support |
| Argano | 4.2% | 0.0% | 2.9% | 0.5% | assault |
| Mina | 2.3% | 2.8% | 2.6% | 0.5% | assault |
| Lince Grigia | 3.1% | 0.2% | 8.8% | 0.5% | assault |
| Isobara | 2.8% | 0.4% | 0.3% | 0.4% | strategist |
| Tecnoprete Ixil | 2.5% | 0.0% | 6.6% | 0.4% | strategist |
| Corallina | 4.1% | 0.0% | 6.3% | 0.4% | support |
| Libeccio | 2.1% | 0.1% | 0.7% | 0.4% | assault |
| Viandante | 2.6% | 1.4% | 4.4% | 0.4% | specialist |
| Rintocco | 2.1% | 0.3% | 1.1% | 0.3% | specialist |
| Scriba Oren | 1.9% | 0.0% | 0.7% | 0.3% | strategist |
| Dottor Morfeo | 2.4% | 0.0% | 1.3% | 0.3% | support |
| Spora | 3.9% | 0.0% | 0.3% | 0.3% | assault |
| Panico | 2.3% | 4.8% | 0.6% | 0.3% | assault |
| Scia | 2.1% | 0.0% | 5.8% | 0.3% | specialist |
| Quell | 2.4% | 0.0% | 1.0% | 0.3% | support |
| Leva | 2.2% | 0.0% | 0.9% | 0.3% | assault |
| Golem di Fonte | 2.7% | 0.0% | 7.6% | 0.2% | tank |
| Strega di Cenere | 2.0% | 0.0% | 7.0% | 0.2% | assault |
| Molla | 3.2% | 0.0% | 0.0% | 0.2% | tank |
| Carezza | 2.2% | 0.0% | 5.2% | 0.2% | support |
| Rovo | 4.0% | 0.3% | 0.5% | 0.2% | support |
| Gravis | 3.6% | 0.0% | 0.4% | 0.2% | support |
| Bastione | 2.6% | 0.0% | 5.9% | 0.2% | tank |
| Brace | 1.7% | 0.0% | 4.3% | 0.1% | assault |
| Titanella | 2.8% | 0.0% | 5.1% | 0.1% | tank |
| Krill | 2.5% | 0.1% | 1.3% | 0.0% | assault |
| Gelo | 3.4% | 0.0% | 0.2% | 0.0% | support |

## Oracle (ricerca offline, intero catalogo)

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Madre Aurel (support), Astra Nova (assault), Kor-Vath (tank), Ammiraglio Sereno (strategist), Regina Nox (specialist) | Ammiraglio Sereno | 99.65 | 69.987% |
| 2 | Astra Nova (support), Kor-Vath (tank), Regina Nox (specialist), Ammiraglio Sereno (strategist), Traghettatore (assault) | Ammiraglio Sereno | 99.52 | 61.092% |
| 3 | Regina Nox (specialist), Tor-Velun (assault), Ul-Mar (support), Orizzonte (strategist), Dravh (tank) | Tor-Velun | 99.49 | 59.705% |
| 4 | Ul-Mar (strategist), Regina Nox (specialist), Kor-Vath (tank), Meridiana (support), Astra Nova (assault) | Kor-Vath | 99.42 | 55.394% |
| 5 | Astra Nova (assault), Meridiana (strategist), Kor-Vath (tank), Ysel (specialist), Soglia (support) | Kor-Vath | 99.41 | 54.247% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 51. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **85/100**.
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **38/100**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Il patto infernale | magic | Vincola (49) | +96.8% | Regina Nox (64) | +3.2% |
| Rituale dell'eclissi rossa | magic | Vincola (49) | +92.8% | Regina Nox (64) | +0.5% |
| Il sigillo spezzato | magic | Nadir (49) | +92.8% | Regina Nox (64) | +1.9% |
| La città senza memoria | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Guerra psichica | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Il burattinaio | mental | Silenzio (48) | +96.9% | Regina Nox (64) | +6.4% |
| Invasione demoniaca a Rift | combat | Cavaliere Runico (48) | +91.0% | Regina Nox (64) | +2.5% |
| Il ladro di ricordi | investigation | Glossa (50) | +87.6% | Regina Nox (64) | +12.1% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voce D-022.
