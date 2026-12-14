# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-14.

- Ruleset `0.3.0-s99`, motore `1.0.0`, dati `0.2.0`.
- Catalogo: 43 varianti, 40 identità, 506 poteri, 100 missioni.
- Probabilità: logistic((score − difficoltà + 17) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie); durata totale 342.0 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni, con gli slot vuoti riempiti da un profilo neutro (statistiche 50, affinità 75, nessun tag/potere/sinergia) e sceglie il capitano migliore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 100.00% | 82.35 | 82.36 | 6.27 | 71 | 78 | 83 | 87 | 92 | 12.39% | 1.04% | 0.01% | 0.00% | 1.95e-5 |
| Overall greedy | 100.00% | 89.25 | 89.27 | 4.27 | 82 | 87 | 90 | 92 | 96 | 50.71% | 9.89% | 0.28% | 0.08% | 5.78e-4 |
| Role greedy | 100.00% | 85.52 | 85.52 | 6.07 | 75 | 82 | 86 | 90 | 95 | 27.37% | 5.09% | 0.18% | 0.04% | 4.07e-4 |
| Balanced | 100.00% | 92.16 | 92.17 | 3.57 | 86 | 90 | 92 | 95 | 97 | 78.76% | 27.02% | 1.75% | 0.36% | 0.362% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 65–85 | 82.35 | raggiunto |
| Balanced vs random | ≥ +3 | +9.81 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +2.91 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 0.36% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 0.36% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 5.99 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 72/100 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Random | 24.72 | 5.99 |
| Overall greedy | 25.31 | 6.29 |
| Role greedy | 27.12 | 6.25 |
| Balanced | 89.35 | 5.89 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|
| combat (25) | 88.6% / 88.6% | 94.2% / 94.2% | 89.4% / 89.4% | 94.4% / 94.3% |
| rescue (15) | 93.7% / 93.8% | 97.8% / 97.8% | 94.0% / 94.0% | 98.2% / 98.2% |
| infiltration (10) | 88.3% / 88.3% | 94.1% / 94.1% | 90.7% / 90.7% | 95.1% / 95.1% |
| investigation (10) | 90.8% / 90.7% | 93.5% / 93.5% | 93.3% / 93.3% | 96.2% / 96.2% |
| magic (10) | 76.5% / 76.5% | 84.6% / 84.7% | 85.1% / 85.2% | 92.8% / 92.9% |
| cosmic (10) | 82.2% / 82.3% | 94.7% / 94.7% | 86.3% / 86.3% | 94.4% / 94.4% |
| mental (10) | 70.2% / 70.3% | 76.3% / 76.4% | 75.0% / 75.1% | 86.4% / 86.6% |
| catastrophe (5) | 85.0% / 85.0% | 95.3% / 95.1% | 89.1% / 89.1% | 96.0% / 96.0% |
| superboss (5) | 21.8% / 21.8% | 39.0% / 39.1% | 31.2% / 31.2% | 51.1% / 51.1% |

## Offerte (stessa generazione per tutte le strategie fino alla prima scelta divergente; dati della strategia Random)

- Offerte generate: 50.000; con ≥ 3 identità eleggibili: 100.0%; fallback: 0.00%; offerte vuote: 0.

| Coppia di dimensioni | Frequenza |
|---|---|
| faction + universe | 7.00% |
| faction + power | 6.40% |
| faction + origin | 6.29% |
| faction + role | 5.94% |
| origin + universe | 5.81% |
| power + universe | 5.75% |
| origin + role | 5.16% |
| faction + powerTier | 5.03% |
| origin + power | 5.03% |
| power + role | 4.96% |
| power + powerTier | 4.78% |
| role + universe | 4.77% |
| powerTier + universe | 4.38% |
| alignment + faction | 4.33% |
| origin + powerTier | 4.23% |
| powerTier + role | 3.85% |
| alignment + power | 3.74% |
| alignment + universe | 3.42% |
| alignment + origin | 3.33% |
| alignment + powerTier | 2.96% |
| alignment + role | 2.84% |

## Utilizzo degli eroi (percentuale di draft in cui l’identità è scelta)

| Identità | Random | Overall greedy | Role greedy | Balanced | Ruolo più usato (Balanced) |
|---|---|---|---|---|---|
| Regina Nox | 28.0% | 75.6% | 12.6% | 63.0% | specialist |
| Ingegno | 29.6% | 62.0% | 27.7% | 60.0% | tank |
| Arcanista Veyra | 12.9% | 38.4% | 10.5% | 34.7% | support |
| Kor-Vath | 16.8% | 31.4% | 33.8% | 33.5% | tank |
| Silenzio | 10.2% | 4.8% | 9.8% | 27.4% | support |
| Madre Aurel | 8.9% | 11.4% | 22.4% | 26.0% | support |
| Agente Zero | 13.2% | 26.7% | 9.8% | 25.8% | specialist |
| Astra Nova | 13.9% | 32.4% | 10.9% | 20.7% | assault |
| Sorella Lumen | 12.6% | 10.7% | 30.8% | 18.2% | support |
| Divoratrice | 8.7% | 29.0% | 2.5% | 13.4% | assault |
| Spettro Lieve | 12.0% | 5.3% | 20.6% | 13.3% | specialist |
| Colosso d'Acciaio | 15.2% | 13.5% | 22.8% | 13.2% | tank |
| Circuito | 13.1% | 5.5% | 15.9% | 13.2% | strategist |
| Cavaliere Runico | 15.4% | 11.0% | 5.3% | 12.7% | tank |
| Re Frattura | 4.8% | 13.7% | 3.3% | 12.7% | strategist |
| Polarità | 12.8% | 19.3% | 11.7% | 12.3% | assault |
| Vipera | 10.7% | 5.9% | 14.7% | 11.1% | specialist |
| Lupo d'Argento | 13.6% | 6.6% | 7.4% | 10.1% | assault |
| Doc Sutura | 15.1% | 0.0% | 15.4% | 8.7% | strategist |
| Strega di Cenere | 7.8% | 6.7% | 11.9% | 6.7% | assault |
| Mastino | 12.7% | 6.5% | 7.4% | 6.6% | assault |
| Voltaria | 16.3% | 16.1% | 34.6% | 6.6% | assault |
| Cronista | 11.1% | 6.8% | 9.3% | 6.3% | strategist |
| Tecnoprete Ixil | 11.5% | 5.4% | 14.6% | 5.1% | strategist |
| Oracolo Sefira | 9.5% | 0.0% | 12.0% | 5.1% | strategist |
| Lama Neon | 10.7% | 13.8% | 4.6% | 5.1% | specialist |
| Zephyra | 12.1% | 7.0% | 7.2% | 4.9% | specialist |
| Bastione | 13.5% | 0.0% | 15.6% | 4.4% | tank |
| Golem di Fonte | 10.0% | 0.0% | 17.1% | 3.4% | tank |
| Ala Cremisi | 14.3% | 9.0% | 7.7% | 2.9% | specialist |
| Gelo | 15.9% | 0.1% | 2.8% | 2.4% | assault |
| Dottor Morfeo | 7.5% | 2.9% | 2.1% | 1.9% | strategist |
| Scia | 7.8% | 3.3% | 11.4% | 1.8% | specialist |
| Viandante | 11.8% | 11.6% | 11.5% | 1.5% | specialist |
| Gravis | 9.3% | 0.3% | 1.4% | 1.4% | tank |
| Krill | 10.8% | 3.7% | 4.1% | 1.2% | tank |
| Lince Grigia | 13.7% | 0.0% | 22.6% | 1.0% | specialist |
| Specchio | 9.1% | 3.7% | 2.2% | 1.0% | specialist |
| Rovo | 7.4% | 0.0% | 4.8% | 0.7% | support |
| Titanella | 9.8% | 0.0% | 7.3% | 0.3% | tank |

## Oracle (ricerca offline, intero catalogo)

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Kor-Vath (tank), Madre Aurel (support), Astra Nova (assault), Silenzio (strategist), Regina Nox (specialist) | Kor-Vath | 99.34 | 50.468% |
| 2 | Cavaliere Runico (tank), Silenzio (strategist), Kor-Vath (support), Regina Nox (specialist), Astra Nova (assault) | Kor-Vath | 98.41 | 15.344% |
| 3 | Astra Nova (assault), Kor-Vath (support), Lupo d'Argento (tank), Oracolo Sefira (strategist), Regina Nox (specialist) | Kor-Vath | 98.23 | 13.729% |
| 4 | Astra Nova (support), Oracolo Sefira (strategist), Regina Nox (specialist), Kor-Vath (tank), Lupo d'Argento (assault) | Kor-Vath | 98.23 | 13.576% |
| 5 | Ingegno (strategist), Cavaliere Runico (tank), Silenzio (support), Regina Nox (specialist), Astra Nova (assault) | Ingegno | 98.07 | 7.602% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 49. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **72/100**.
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **34/100**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| La città senza memoria | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Guerra psichica | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Il burattinaio | mental | Silenzio (48) | +96.9% | Regina Nox (64) | +6.4% |
| Invasione demoniaca a Rift | combat | Cavaliere Runico (48) | +91.0% | Regina Nox (64) | +2.5% |
| Il patto infernale | magic | Cavaliere Runico (48) | +84.4% | Regina Nox (64) | +3.2% |
| Fusione del reattore | catastrophe | Ingegno (45) | +77.0% | Regina Nox (64) | +2.7% |
| Il ladro di ricordi | investigation | Silenzio (48) | +83.6% | Regina Nox (64) | +12.1% |
| Il labirinto dei ricordi | mental | Silenzio (48) | +90.1% | Regina Nox (64) | +23.8% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voce D-022.
