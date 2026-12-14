# Report di bilanciamento

Generato da `npm run balance` (scripts/balance.ts) — 2026-12-14.

- Ruleset `0.3.0-s99`, motore `1.0.0`, dati `0.4.0`.
- Catalogo: 123 varianti, 120 identità, 506 poteri, 100 missioni.
- Probabilità: logistic((score − difficoltà + 17) / 3.5), limiti 0.005–0.9995.
- 10.000 draft per strategia con seed fisse `BAL-0 … BAL-9999` (le stesse per tutte le strategie); durata totale 1446.1 s su 8 core.
- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di 30 missioni, con gli slot vuoti riempiti da un profilo neutro (statistiche 50, affinità 75, nessun tag/potere/sinergia) e sceglie il capitano migliore; le altre strategie usano il capitano predefinito.
- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e non è un avversario giocabile.

## Risultati per strategia

| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 100.00% | 82.10 | 82.10 | 5.76 | 72 | 78 | 82 | 86 | 91 | 8.90% | 0.67% | 0.01% | 0.00% | 1.42e-5 |
| Overall greedy | 100.00% | 88.97 | 88.97 | 4.28 | 82 | 86 | 89 | 92 | 96 | 47.67% | 8.92% | 0.48% | 0.10% | 6.00e-4 |
| Role greedy | 100.00% | 85.09 | 85.08 | 5.62 | 75 | 81 | 85 | 89 | 94 | 22.27% | 3.60% | 0.29% | 0.06% | 6.44e-4 |
| Balanced | 100.00% | 91.43 | 91.45 | 3.74 | 85 | 89 | 92 | 94 | 97 | 72.02% | 21.38% | 1.19% | 0.27% | 0.242% |

## Obiettivi orientativi (sezione 12)

| Metrica | Target | Misurato | Esito |
|---|---|---|---|
| Draft validi che arrivano a cinque scelte | 100% | 100.00% / 100.00% / 100.00% / 100.00% | raggiunto |
| Offerte con almeno 3 identità disponibili | ≥ 70% (catalogo a regime 200+) | 100.0% | raggiunto |
| Frequenza fallback | < 1% (catalogo a regime) | 0.00% | raggiunto |
| Media successi random | 65–85 | 82.10 | raggiunto |
| Balanced vs random | ≥ +3 | +9.33 | raggiunto |
| Balanced vs overall greedy | ≥ +1 | +2.46 | raggiunto |
| Frequenza 100-0 con balanced | ≈ 0,1–2% | 0.27% | raggiunto |
| 100-0 random inferiore a balanced | random < balanced | 0.00% < 0.27% | raggiunto |
| Simulazione pura (100 missioni) | < 250 ms | 10.00 ms | raggiunto |
| Influenza della specializzazione | un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti | 85/100 missioni | raggiunto |

## Tempi del motore

| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |
|---|---|---|
| Random | 154.07 | 10.00 |
| Overall greedy | 145.46 | 9.32 |
| Role greedy | 150.33 | 9.30 |
| Balanced | 233.49 | 7.76 |

## Successo per categoria (tasso reale / atteso)

| Categoria | Random | Overall greedy | Role greedy | Balanced |
|---|---|---|---|---|
| combat (25) | 86.9% / 86.9% | 93.3% / 93.2% | 88.7% / 88.6% | 94.1% / 94.0% |
| rescue (15) | 92.8% / 92.8% | 95.8% / 95.8% | 94.0% / 94.0% | 96.4% / 96.4% |
| infiltration (10) | 88.3% / 88.2% | 93.3% / 93.3% | 92.1% / 92.0% | 94.5% / 94.5% |
| investigation (10) | 91.8% / 91.8% | 95.5% / 95.5% | 94.6% / 94.6% | 97.0% / 96.9% |
| magic (10) | 75.5% / 75.5% | 80.2% / 80.4% | 79.3% / 79.4% | 90.0% / 90.1% |
| cosmic (10) | 81.3% / 81.3% | 93.2% / 93.2% | 83.9% / 83.9% | 93.1% / 93.2% |
| mental (10) | 77.7% / 77.7% | 86.3% / 86.4% | 82.6% / 82.7% | 91.8% / 91.9% |
| catastrophe (5) | 80.7% / 80.7% | 89.9% / 89.9% | 85.0% / 84.9% | 91.6% / 91.6% |
| superboss (5) | 19.2% / 19.3% | 38.6% / 38.6% | 26.4% / 26.3% | 44.8% / 44.8% |

## Offerte (stessa generazione per tutte le strategie fino alla prima scelta divergente; dati della strategia Random)

- Offerte generate: 50.000; con ≥ 3 identità eleggibili: 100.0%; fallback: 0.00%; offerte vuote: 0.

| Coppia di dimensioni | Frequenza |
|---|---|
| faction + power | 7.01% |
| faction + origin | 6.87% |
| faction + universe | 6.86% |
| power + universe | 5.73% |
| origin + universe | 5.68% |
| origin + power | 5.64% |
| faction + role | 5.61% |
| faction + powerTier | 5.15% |
| origin + role | 4.87% |
| power + powerTier | 4.68% |
| powerTier + universe | 4.62% |
| power + role | 4.61% |
| role + universe | 4.52% |
| origin + powerTier | 4.47% |
| alignment + faction | 4.04% |
| powerTier + role | 3.66% |
| alignment + power | 3.57% |
| alignment + origin | 3.51% |
| alignment + universe | 3.40% |
| alignment + powerTier | 2.83% |
| alignment + role | 2.65% |

## Utilizzo degli eroi (percentuale di draft in cui l’identità è scelta)

| Identità | Random | Overall greedy | Role greedy | Balanced | Ruolo più usato (Balanced) |
|---|---|---|---|---|---|
| Ingegno | 8.4% | 23.8% | 7.4% | 21.6% | tank |
| Regina Nox | 8.0% | 35.1% | 6.0% | 21.2% | specialist |
| Abissa | 6.1% | 20.1% | 2.8% | 18.4% | tank |
| Ysel | 3.9% | 14.6% | 3.5% | 14.8% | support |
| Tor-Velun | 4.2% | 15.0% | 1.4% | 13.2% | tank |
| Balestriera Ilse | 5.7% | 16.9% | 5.8% | 11.6% | specialist |
| Astra Nova | 6.5% | 18.2% | 11.4% | 11.2% | assault |
| Pilastro | 5.2% | 7.6% | 6.4% | 10.8% | tank |
| Arcanista Veyra | 3.8% | 7.9% | 3.1% | 10.4% | support |
| Cardo | 3.8% | 0.6% | 1.3% | 10.3% | specialist |
| Meridiana | 4.6% | 19.2% | 9.3% | 10.2% | strategist |
| Vecchia Salmastra | 5.9% | 0.0% | 8.2% | 9.8% | strategist |
| Kor-Vath | 4.9% | 5.0% | 13.6% | 9.8% | tank |
| Velo | 3.8% | 12.9% | 5.8% | 9.3% | specialist |
| Sussurro | 3.5% | 8.9% | 2.5% | 9.3% | specialist |
| Traghettatore | 5.2% | 12.7% | 0.2% | 8.9% | assault |
| Faro | 4.3% | 15.8% | 1.8% | 8.9% | tank |
| Lega | 5.0% | 12.8% | 1.9% | 8.1% | tank |
| Re Frattura | 3.0% | 7.6% | 3.0% | 8.1% | strategist |
| Vincola | 3.6% | 0.9% | 2.0% | 7.8% | strategist |
| Agente Zero | 3.5% | 5.8% | 4.2% | 7.6% | specialist |
| Madre Aurel | 2.3% | 1.1% | 7.6% | 7.4% | support |
| Pendolo | 4.6% | 1.5% | 3.6% | 7.1% | tank |
| Lama Neon | 4.7% | 11.7% | 7.9% | 7.1% | assault |
| Babele | 3.8% | 0.2% | 1.2% | 7.1% | strategist |
| Ul-Mar | 4.9% | 9.3% | 3.8% | 6.6% | strategist |
| Ruggine | 5.9% | 10.7% | 1.4% | 6.6% | tank |
| Idrante | 5.3% | 3.6% | 1.4% | 6.6% | tank |
| Rumore Bianco | 5.1% | 3.0% | 5.0% | 6.6% | specialist |
| Silenzio | 3.8% | 0.0% | 7.0% | 6.3% | support |
| Fratello Sale | 6.5% | 1.6% | 1.2% | 6.3% | support |
| Divoratrice | 4.3% | 8.5% | 5.0% | 6.1% | assault |
| Sonnambula | 3.8% | 7.7% | 1.8% | 5.9% | support |
| Lupo d'Argento | 6.5% | 0.8% | 7.7% | 5.8% | assault |
| Vecchio Faggio | 5.3% | 11.5% | 2.2% | 5.7% | tank |
| Madama Cromo | 4.5% | 8.9% | 10.0% | 5.6% | strategist |
| Capitana Ventura | 3.7% | 12.0% | 5.8% | 5.5% | strategist |
| Risacca | 4.7% | 12.5% | 2.3% | 5.5% | assault |
| Cavaliere Runico | 4.5% | 0.0% | 5.7% | 5.4% | tank |
| Isotopo | 4.4% | 6.1% | 5.0% | 5.2% | assault |
| Mira-Esh | 3.2% | 7.4% | 9.3% | 5.1% | specialist |
| Re Basalto | 3.6% | 8.4% | 4.1% | 5.0% | tank |
| Polarità | 5.1% | 3.1% | 6.3% | 5.0% | assault |
| Pulviscolo | 4.3% | 7.3% | 5.3% | 4.5% | support |
| Stormo | 4.0% | 5.5% | 2.3% | 4.4% | strategist |
| Eone | 5.1% | 4.3% | 3.3% | 4.3% | specialist |
| Cantore Profondo | 2.7% | 1.1% | 0.6% | 4.3% | support |
| Sorella Lumen | 3.2% | 2.7% | 9.9% | 3.9% | support |
| Colosso d'Acciaio | 5.2% | 1.6% | 13.8% | 3.9% | tank |
| Ancora | 3.8% | 0.6% | 9.3% | 3.6% | tank |
| Linfa | 5.0% | 0.4% | 11.5% | 3.5% | support |
| Nebbia | 3.4% | 3.1% | 3.3% | 3.4% | specialist |
| Quiete | 4.5% | 0.6% | 6.7% | 3.4% | support |
| Gorgo | 3.2% | 0.0% | 1.4% | 3.3% | tank |
| Spettro Lieve | 3.7% | 0.0% | 10.0% | 3.2% | specialist |
| Vela Solare | 7.6% | 3.5% | 2.6% | 3.2% | support |
| Riverbero | 4.3% | 0.0% | 1.1% | 3.1% | tank |
| Voltaria | 4.3% | 7.7% | 12.1% | 3.1% | assault |
| Malasorte | 3.8% | 4.0% | 0.7% | 2.8% | specialist |
| Doc Sutura | 4.9% | 0.0% | 11.0% | 2.6% | support |
| Airone Bianco | 3.9% | 0.4% | 12.2% | 2.5% | support |
| Ottavia | 4.3% | 1.3% | 3.6% | 2.5% | specialist |
| Maestrale | 3.4% | 3.2% | 1.5% | 2.4% | assault |
| Zenit | 5.1% | 4.2% | 1.2% | 2.3% | assault |
| Talpa | 4.4% | 2.4% | 1.4% | 2.3% | specialist |
| Coro | 3.6% | 0.0% | 3.2% | 2.3% | strategist |
| Mastino | 4.6% | 0.0% | 3.5% | 2.2% | assault |
| Mirino | 4.5% | 0.0% | 4.5% | 2.2% | specialist |
| Muta | 5.8% | 3.3% | 1.3% | 2.1% | assault |
| Vipera | 3.8% | 0.7% | 4.9% | 1.9% | assault |
| Alchimista Tessa | 4.2% | 5.9% | 3.0% | 1.9% | specialist |
| Circuito | 3.5% | 0.7% | 7.4% | 1.8% | strategist |
| Nulla | 5.8% | 5.1% | 0.5% | 1.8% | tank |
| Gemma | 4.2% | 0.0% | 1.5% | 1.6% | support |
| Disturbo | 3.8% | 0.0% | 0.1% | 1.4% | specialist |
| Lanterna | 2.1% | 1.0% | 3.6% | 1.4% | specialist |
| Lusinga | 3.6% | 0.9% | 1.3% | 1.4% | strategist |
| Strega di Cenere | 2.1% | 0.0% | 7.1% | 1.4% | assault |
| Oracolo Sefira | 3.0% | 0.0% | 7.8% | 1.3% | support |
| Sciame | 4.9% | 4.6% | 2.9% | 1.3% | specialist |
| Vesk | 3.8% | 0.7% | 5.5% | 1.3% | assault |
| Fiocina | 2.4% | 3.5% | 3.1% | 1.3% | assault |
| Varco | 3.1% | 1.6% | 0.7% | 1.2% | specialist |
| Specchio | 4.3% | 0.0% | 1.5% | 1.2% | specialist |
| Fuliggine | 3.0% | 3.5% | 0.1% | 1.2% | assault |
| Corallina | 4.4% | 0.0% | 5.5% | 1.2% | assault |
| Scalpello | 4.8% | 4.7% | 1.2% | 1.1% | assault |
| Cronista | 3.4% | 0.9% | 1.9% | 1.1% | strategist |
| Scheggia | 3.8% | 0.7% | 1.6% | 1.0% | specialist |
| Zecca | 3.0% | 0.1% | 1.0% | 1.0% | specialist |
| Clessidra | 3.8% | 0.0% | 4.5% | 1.0% | support |
| Brina | 4.1% | 0.1% | 2.3% | 0.9% | support |
| Lince Grigia | 4.3% | 0.5% | 10.4% | 0.9% | assault |
| Ala Cremisi | 3.0% | 2.6% | 4.7% | 0.8% | specialist |
| Martello | 4.5% | 0.0% | 2.0% | 0.8% | tank |
| Ambra | 2.2% | 0.6% | 1.9% | 0.8% | support |
| Zephyra | 3.5% | 0.0% | 1.3% | 0.7% | specialist |
| Murena | 3.1% | 0.0% | 1.6% | 0.7% | assault |
| Scia | 2.9% | 0.0% | 5.9% | 0.7% | specialist |
| Tecnoprete Ixil | 3.4% | 0.0% | 7.4% | 0.6% | strategist |
| Rovo | 5.4% | 0.5% | 1.0% | 0.6% | support |
| Argano | 4.7% | 0.9% | 1.8% | 0.6% | assault |
| Golem di Fonte | 3.6% | 0.0% | 10.5% | 0.5% | tank |
| Spora | 5.3% | 0.5% | 0.9% | 0.5% | assault |
| Scriba Oren | 3.2% | 0.0% | 0.6% | 0.5% | strategist |
| Isobara | 4.0% | 0.5% | 0.6% | 0.5% | strategist |
| Duna | 2.1% | 5.9% | 1.1% | 0.4% | assault |
| Viandante | 3.0% | 1.8% | 5.3% | 0.4% | specialist |
| Quell | 3.0% | 0.0% | 2.3% | 0.4% | support |
| Bastione | 3.7% | 0.0% | 7.7% | 0.4% | assault |
| Brace | 2.4% | 0.3% | 5.7% | 0.4% | assault |
| Gravis | 4.5% | 0.0% | 0.5% | 0.3% | assault |
| Leva | 3.1% | 0.0% | 0.7% | 0.3% | assault |
| Molla | 4.4% | 0.0% | 0.0% | 0.3% | tank |
| Dottor Morfeo | 2.8% | 0.0% | 1.6% | 0.3% | support |
| Rintocco | 2.7% | 0.0% | 0.9% | 0.3% | assault |
| Panico | 1.6% | 2.1% | 0.4% | 0.2% | assault |
| Titanella | 4.3% | 0.0% | 7.3% | 0.1% | tank |
| Krill | 3.7% | 0.5% | 2.6% | 0.0% | tank |
| Gelo | 4.4% | 0.0% | 0.3% | 0.0% | tank |

## Oracle (ricerca offline, intero catalogo)

| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |
|---|---|---|---|---|
| 1 | Madre Aurel (support), Meridiana (strategist), Astra Nova (assault), Kor-Vath (tank), Regina Nox (specialist) | Kor-Vath | 99.60 | 66.643% |
| 2 | Regina Nox (specialist), Ysel (strategist), Kor-Vath (tank), Madre Aurel (support), Astra Nova (assault) | Kor-Vath | 99.60 | 66.716% |
| 3 | Regina Nox (specialist), Astra Nova (assault), Kor-Vath (tank), Meridiana (support), Ul-Mar (strategist) | Kor-Vath | 99.42 | 55.394% |
| 4 | Ysel (support), Meridiana (strategist), Kor-Vath (tank), Cardo (specialist), Astra Nova (assault) | Kor-Vath | 99.37 | 52.312% |
| 5 | Astra Nova (assault), Traghettatore (strategist), Regina Nox (specialist), Sussurro (support), Kor-Vath (tank) | Kor-Vath | 99.26 | 46.306% |


## Influenza della specializzazione

Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: 51. Eroe di overall più alto: Regina Nox (64).

- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **85/100**.
- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **37/100**.

Esempi con lo scarto maggiore:

| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |
|---|---|---|---|---|---|
| Il patto infernale | magic | Vincola (49) | +96.8% | Regina Nox (64) | +3.2% |
| Rituale dell'eclissi rossa | magic | Vincola (49) | +92.8% | Regina Nox (64) | +0.5% |
| La città senza memoria | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Guerra psichica | mental | Silenzio (48) | +91.3% | Regina Nox (64) | +0.7% |
| Il burattinaio | mental | Silenzio (48) | +96.9% | Regina Nox (64) | +6.4% |
| Invasione demoniaca a Rift | combat | Cavaliere Runico (48) | +91.0% | Regina Nox (64) | +2.5% |
| Il sigillo spezzato | magic | Strega di Cenere (50) | +88.6% | Regina Nox (64) | +1.9% |
| Fusione del reattore | catastrophe | Ingegno (45) | +77.0% | Regina Nox (64) | +2.7% |

## Errori

Nessun errore durante i draft.

## Note

- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.
- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.
- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voce D-022.
