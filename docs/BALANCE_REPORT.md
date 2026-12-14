# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-14.

- Ruleset `0.3.0-s99`, motore `1.0.0`, dati `0.3.0`.
- Catalogo: 83 varianti, 80 identità, 506 poteri, 100 missioni.
- Probabilità: logistic((score − difficoltà + 17) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie); durata totale 728.8 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni, con gli slot vuoti riempiti da un profilo neutro (statistiche 50, affinità 75, nessun tag/potere/sinergia) e sceglie il capitano migliore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 100.00% | 81.97 | 81.97 | 5.94 | 72 | 78 | 82 | 86 | 91 | 9.62% | 0.81% | 0.01% | 0.00% | 1.03e-5 |
| Overall greedy | 100.00% | 89.16 | 89.15 | 4.28 | 82 | 86 | 90 | 92 | 96 | 50.50% | 9.39% | 0.29% | 0.08% | 5.73e-4 |
| Role greedy | 100.00% | 84.49 | 84.49 | 5.91 | 74 | 81 | 85 | 89 | 94 | 20.08% | 3.67% | 0.23% | 0.06% | 4.01e-4 |
| Balanced | 100.00% | 91.60 | 91.61 | 3.67 | 85 | 89 | 92 | 94 | 97 | 74.27% | 22.06% | 1.24% | 0.27% | 0.216% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 65–85 | 81.97 | raggiunto |
| Balanced vs random | ≥ +3 | +9.63 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +2.44 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 0.27% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 0.27% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 6.39 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 79/100 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Random | 63.99 | 6.39 |
| Overall greedy | 65.48 | 6.82 |
| Role greedy | 72.74 | 7.10 |
| Balanced | 154.72 | 6.87 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|
| combat (25) | 87.0% / 87.0% | 93.2% / 93.1% | 87.9% / 87.9% | 93.7% / 93.7% |
| rescue (15) | 93.4% / 93.4% | 96.8% / 96.8% | 94.4% / 94.3% | 97.4% / 97.4% |
| infiltration (10) | 87.8% / 87.7% | 93.6% / 93.5% | 91.0% / 91.0% | 94.8% / 94.8% |
| investigation (10) | 90.9% / 90.7% | 94.3% / 94.3% | 93.7% / 93.6% | 96.2% / 96.3% |
| magic (10) | 77.6% / 77.7% | 83.1% / 83.1% | 80.9% / 81.0% | 91.0% / 91.1% |
| cosmic (10) | 80.9% / 81.0% | 93.5% / 93.6% | 82.9% / 82.9% | 93.7% / 93.7% |
| mental (10) | 74.4% / 74.5% | 84.3% / 84.4% | 78.9% / 79.0% | 90.6% / 90.7% |
| catastrophe (5) | 81.9% / 81.9% | 91.5% / 91.5% | 87.1% / 87.0% | 93.5% / 93.5% |
| superboss (5) | 19.1% / 19.1% | 37.6% / 37.7% | 25.3% / 25.2% | 45.1% / 45.1% |

## Offerte (stessa generazione per tutte le strategie fino alla prima scelta divergente; dati della strategia Random)

- Offerte generate: 50.000; con ≥ 3 identità eleggibili: 100.0%; fallback: 0.00%; offerte vuote: 0.

| Coppia di dimensioni | Frequenza |
|---|---|
| faction + power | 7.02% |
| faction + universe | 6.94% |
| faction + origin | 6.38% |
| power + universe | 5.74% |
| origin + power | 5.73% |
| origin + universe | 5.70% |
| faction + role | 5.61% |
| faction + powerTier | 5.18% |
| origin + role | 4.87% |
| power + role | 4.68% |
| power + powerTier | 4.68% |
| powerTier + universe | 4.68% |
| role + universe | 4.55% |
| origin + powerTier | 4.51% |
| alignment + faction | 4.08% |
| powerTier + role | 3.68% |
| alignment + power | 3.59% |
| alignment + origin | 3.51% |
| alignment + universe | 3.36% |
| alignment + powerTier | 2.86% |
| alignment + role | 2.66% |

## Utilizzo degli eroi (percentuale di draft in cui l’identità è scelta)

| Identità | Random | Overall greedy | Role greedy | Balanced | Ruolo più usato (Balanced) |
|---|---|---|---|---|---|
| Regina Nox | 13.5% | 48.2% | 10.4% | 32.0% | specialist |
| Ingegno | 14.0% | 32.0% | 13.0% | 30.8% | tank |
| Ysel | 5.9% | 24.4% | 6.8% | 23.0% | support |
| Abissa | 7.9% | 22.4% | 5.2% | 22.3% | tank |
| Astra Nova | 10.8% | 27.1% | 13.1% | 17.1% | assault |
| Tor-Velun | 5.9% | 19.8% | 2.1% | 16.4% | tank |
| Arcanista Veyra | 5.7% | 12.6% | 5.0% | 16.1% | support |
| Balestriera Ilse | 8.6% | 26.7% | 7.8% | 15.6% | specialist |
| Cardo | 6.4% | 1.3% | 2.2% | 15.2% | specialist |
| Kor-Vath | 8.4% | 9.5% | 20.6% | 14.5% | tank |
| Madre Aurel | 3.8% | 4.7% | 11.3% | 11.9% | support |
| Faro | 5.7% | 19.6% | 2.8% | 11.1% | tank |
| Re Frattura | 3.9% | 9.8% | 4.7% | 10.5% | strategist |
| Sussurro | 3.7% | 5.4% | 2.0% | 9.8% | strategist |
| Traghettatore | 7.1% | 15.6% | 0.4% | 9.7% | assault |
| Velo | 4.2% | 13.8% | 2.1% | 9.4% | specialist |
| Vecchio Faggio | 7.5% | 16.7% | 2.0% | 9.4% | tank |
| Silenzio | 5.4% | 0.0% | 8.8% | 9.2% | support |
| Agente Zero | 5.0% | 6.1% | 5.3% | 9.0% | strategist |
| Polarità | 8.3% | 5.0% | 9.9% | 8.8% | assault |
| Fratello Sale | 10.4% | 5.0% | 1.8% | 8.4% | support |
| Divoratrice | 5.6% | 13.9% | 6.0% | 8.2% | assault |
| Colosso d'Acciaio | 6.3% | 8.9% | 17.0% | 8.0% | tank |
| Ruggine | 7.2% | 11.3% | 4.8% | 7.8% | tank |
| Stormo | 6.7% | 6.6% | 2.2% | 7.6% | strategist |
| Cavaliere Runico | 7.2% | 0.4% | 7.8% | 7.6% | tank |
| Lupo d'Argento | 9.0% | 2.4% | 8.8% | 7.4% | assault |
| Sorella Lumen | 5.5% | 3.1% | 13.8% | 7.3% | support |
| Lama Neon | 5.5% | 12.9% | 6.7% | 6.6% | specialist |
| Cantore Profondo | 4.6% | 3.1% | 1.0% | 6.5% | support |
| Mira-Esh | 4.1% | 6.4% | 9.4% | 5.9% | specialist |
| Rumore Bianco | 5.5% | 2.6% | 4.9% | 5.9% | specialist |
| Linfa | 8.2% | 0.0% | 15.2% | 5.8% | support |
| Vela Solare | 12.7% | 6.8% | 7.0% | 5.3% | support |
| Madama Cromo | 4.5% | 10.4% | 8.7% | 5.3% | strategist |
| Nulla | 8.9% | 10.4% | 0.7% | 4.8% | tank |
| Doc Sutura | 7.3% | 0.0% | 10.5% | 4.7% | support |
| Voltaria | 6.5% | 7.5% | 15.4% | 4.5% | assault |
| Circuito | 5.7% | 1.7% | 11.9% | 4.4% | strategist |
| Vipera | 5.2% | 3.8% | 9.1% | 4.2% | specialist |
| Airone Bianco | 5.0% | 1.4% | 14.2% | 4.2% | support |
| Muta | 8.9% | 9.8% | 1.5% | 4.1% | assault |
| Oracolo Sefira | 5.5% | 0.0% | 11.9% | 3.7% | strategist |
| Spettro Lieve | 5.6% | 1.3% | 13.4% | 3.7% | specialist |
| Mastino | 6.8% | 0.5% | 4.3% | 3.5% | assault |
| Riverbero | 6.3% | 0.0% | 2.4% | 3.4% | tank |
| Alchimista Tessa | 7.1% | 8.9% | 6.1% | 3.4% | strategist |
| Strega di Cenere | 3.6% | 1.7% | 8.6% | 2.7% | assault |
| Brace | 4.3% | 1.2% | 5.7% | 2.7% | assault |
| Murena | 4.9% | 1.1% | 3.1% | 2.5% | assault |
| Mirino | 6.8% | 0.1% | 5.5% | 2.5% | assault |
| Zephyra | 6.5% | 0.9% | 3.0% | 2.2% | support |
| Fuliggine | 5.1% | 8.2% | 0.2% | 2.2% | assault |
| Coro | 4.7% | 0.0% | 4.5% | 2.1% | strategist |
| Corallina | 6.2% | 0.0% | 6.3% | 1.9% | tank |
| Specchio | 5.6% | 0.0% | 2.4% | 1.9% | specialist |
| Argano | 5.9% | 2.1% | 2.7% | 1.9% | tank |
| Rintocco | 4.4% | 4.1% | 1.9% | 1.8% | specialist |
| Varco | 4.6% | 2.1% | 0.7% | 1.8% | specialist |
| Cronista | 4.7% | 2.2% | 4.4% | 1.8% | strategist |
| Isobara | 5.9% | 4.1% | 0.4% | 1.7% | support |
| Vesk | 4.9% | 1.6% | 4.1% | 1.5% | assault |
| Bastione | 5.8% | 0.0% | 10.4% | 1.5% | tank |
| Scia | 3.9% | 0.0% | 6.9% | 1.3% | specialist |
| Tecnoprete Ixil | 4.6% | 0.0% | 9.5% | 1.2% | strategist |
| Golem di Fonte | 5.3% | 0.0% | 13.8% | 1.1% | tank |
| Scriba Oren | 5.4% | 0.0% | 0.6% | 1.1% | strategist |
| Martello | 4.9% | 0.0% | 1.3% | 1.0% | tank |
| Ala Cremisi | 5.9% | 3.1% | 7.8% | 1.0% | assault |
| Viandante | 5.0% | 4.7% | 8.2% | 0.9% | specialist |
| Scheggia | 4.3% | 0.0% | 0.2% | 0.9% | assault |
| Quell | 4.0% | 0.4% | 4.7% | 0.9% | support |
| Spora | 7.0% | 2.1% | 3.5% | 0.8% | specialist |
| Dottor Morfeo | 3.9% | 0.0% | 0.9% | 0.7% | strategist |
| Lince Grigia | 5.5% | 0.0% | 12.4% | 0.5% | specialist |
| Rovo | 7.3% | 0.0% | 1.7% | 0.4% | support |
| Gravis | 7.9% | 0.0% | 1.6% | 0.4% | assault |
| Gelo | 6.5% | 0.0% | 0.1% | 0.4% | tank |
| Titanella | 5.7% | 0.0% | 6.8% | 0.3% | tank |
| Krill | 6.1% | 0.8% | 4.4% | 0.1% | tank |

## Oracle (ricerca offline, intero catalogo)

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Kor-Vath (tank), Madre Aurel (support), Astra Nova (assault), Ysel (strategist), Regina Nox (specialist) | Kor-Vath | 99.60 | 66.716% |
| 2 | Re Frattura (strategist), Madre Aurel (support), Kor-Vath (tank), Astra Nova (assault), Velo (specialist) | Re Frattura | 99.45 | 56.833% |
| 3 | Kor-Vath (tank), Sussurro (support), Regina Nox (specialist), Traghettatore (strategist), Astra Nova (assault) | Kor-Vath | 99.26 | 46.306% |
| 4 | Sussurro (strategist), Traghettatore (assault), Astra Nova (support), Regina Nox (specialist), Kor-Vath (tank) | Kor-Vath | 99.14 | 40.751% |
| 5 | Astra Nova (assault), Cavaliere Runico (tank), Kor-Vath (support), Ysel (strategist), Regina Nox (specialist) | Kor-Vath | 98.96 | 31.382% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 50. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **79/100**.
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **32/100**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| La città senza memoria | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Guerra psichica | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Il burattinaio | mental | Silenzio (48) | +96.9% | Regina Nox (64) | +6.4% |
| Invasione demoniaca a Rift | combat | Cavaliere Runico (48) | +91.0% | Regina Nox (64) | +2.5% |
| Il patto infernale | magic | Scriba Oren (46) | +89.3% | Regina Nox (64) | +3.2% |
| Il sigillo spezzato | magic | Scriba Oren (46) | +84.4% | Regina Nox (64) | +1.9% |
| Fusione del reattore | catastrophe | Ingegno (45) | +77.0% | Regina Nox (64) | +2.7% |
| Il ladro di ricordi | investigation | Silenzio (48) | +83.6% | Regina Nox (64) | +12.1% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voce D-022.
