# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/gumenglanhu/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/gumenglanhu/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token launch radar: 198 pre-token protocols ranked by expected launch value — a fitted size curve times the fitted odds of ever issuing a token — with a ranked board, a static dashboard and a per-protocol farm plan.

## The model (v3, `radar-3-fitted-odds`)

The value is fitted from the snapshot's own live protocols, never from a hand-kept list:

- **Fitted value** = 10 ^ (b0 + b1 · log10(TVL) + b2 · growth): a Huber-robust fit of log10(market cap) on log10(TVL) and the 7-day TVL change, over the 128 live protocols with a market cap and TVL above zero. On the sealed 2026-11-14 snapshot the fit is intercept 2.7213, logTVL 0.5524, growth −0.898. The coefficients are fitted when the program runs; the growth term is negative as fitted (protocols whose TVL jumped in the last week carry a lower market-cap-to-TVL ratio) and is reported as fitted, not flipped.
- **Token odds** = logistic(logTVL, age, growth, category live share), fitted on the 442 protocols the exclusion rule leaves in, labelled by whether they record a token. On the same snapshot: intercept −9.5879, logTVL 0.6614, age 0.8433, growth −2.849, catshare 5.7246.
- **Expected value** = fitted × odds, and the board ranks by it.

Both fits are picked by two holdouts each (five random 70/30 splits, seeds 7/11/23/42/99, and two time cuts, 2025-01-01 and 2025-06-01) with greedy backward elimination: a term stays only when dropping it clearly hurts the holdout score. Age and category intercepts fail the value holdouts and are out. The selected value model scores random RMSE 0.865 / time RMSE 1.023 (log10); the selected odds model scores random AUC 0.785 / time AUC 0.659. The dashboard shows the full selection tables, the 758-protocol ledger (198 ranked + 416 live-token + 144 excluded), bootstrap rank intervals, and the farm verdicts.

The farm verdict reads **breakeven farmers**: the 5% airdrop pool times expected value, divided by the plan's total cost. FARM at 20,000 or more, MARGINAL at 2,000 or more, else SKIP. The pro-rata net for one farmer is negative on every row, so the verdict is about how many farmers it takes to break even, not a promised profit.

## Run it

```sh
node main.ts --input <snapshot>
```

The program reads the sealed snapshot, fits both models, runs the holdouts and the bootstrap, and writes the ranked board, the dashboard data, the dashboard and screenshots, and the dossier to the output directory.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
