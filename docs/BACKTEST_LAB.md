# Phase 2: Quantitative Backtesting and Strategy Research Lab

Status as of 2026-12-30. Everything here is **historical replay of the existing strategies**. It does not trade, changes no live setting, and generates no new strategies.

## 1. Audit of the repository (before building)
- `tos-ai-trader` (live paper engine, cron every minute): 10 strategy ids in one `Brain` block, account rules (sizing, 1R partial, trail, cooldowns, risk gates, v3/v4 filters). State in `tos_ai_state`. **Not modified in this phase** (verified: file untouched; `tests/backtest_safety.mjs`).
- `tos-filter-eval` (Filter Performance Monitor), Daily Lessons, memory (`ruoxi-memory`): untouched.
- There was no stored candle history and no way to replay the strategies on the past. Binance klines are the only verified free source already used by the project, so only Binance spot USDT pairs are supported (BTC, ETH, PAXG, SOL, BNB, XRP, DOGE, ADA, AVAX, LINK). Forex / indices / oil have no verified free feed and are **not** included.

## 2. What was built
| Part | Where |
|---|---|
| Candle store + integrity audit | tables `market_candles` (PK sym,tf,t; OHLC check), RPC `candle_series`, `candle_audit` (service role only) |
| Run state | `bt_runs`, `bt_run_signals` (RLS on, no client policies) |
| Engine | `supabase/functions/tos-backtest/` : `brain.ts` (exact copy of the live Brain), `sim.ts` (pure simulator, metrics, comparison, walk-forward), `index.ts` (data download, audit, staged run, report API) |
| Scheduler | pg_cron `tos-backtest`, every minute, `{"action":"tick"}`; idles when no run is queued |
| Dashboard | "Strategy Research Lab" card at the bottom of the Strategies tab (`index.html`) |
| Tests | `tests/brain_sync.mjs`, `tests/sim_test.mjs` (36 checks), `tests/backtest_safety.mjs` (13 checks) |

A run: download candles (15m, 1h, 4h, 1000-bar warm-up) -> audit -> find setups with the live Brain -> comparison -> walk-forward -> done. Admins start/cancel it from the card (`bi_admins`); everyone can read the report.

## 3. Data engine
- Closed candles only, UTC open-time in ms, stored exactly as received.
- Detects: gaps and missing candles (via `lead()`), duplicates (primary key + dropped-on-ingest counter), misaligned timestamps, invalid OHLC (dropped and counted).
- A coin whose coverage in any timeframe is below 98 percent or misaligned is excluded from the run and listed. Missing data is never filled or interpolated.
- First real run: 143,400 candles, 0 gaps, 0 missing, 0 duplicates, 0 invalid, no coin excluded.

## 4. Simulator vs live Trader v4
Reproduced: Brain signals and style thresholds, higher-timeframe bias, entry at close + 0.02% slippage, 1% risk and 35% notional cap, fee 0.05% per side, 50% partial at 1R with break-even + fees, trail 1.5 x ATR from peak, time exit after 48 bars, cooldown (1 bar win / 3 bars loss), daily loss 3%, loss-streak pause, 10% drawdown pause, max 12/day, max 5 open, crypto and major correlation caps, anti-chase, BTC shock, rolling coin gate, adaptive risk multiplier.

Known differences (the result is an approximation, not a replay of live fills):
1. Execution runs on **15m candles**; live watches 1m. Inside one candle the stop is assumed first; a break-even stop made by the partial counts in the same candle only if the candle opened above it. Conservative on average, not exact.
2. Strategy win-probability uses the built-in prior only (live blends in its own results).
3. Optimizer overrides are not applied.
4. Indicators are computed over the full series once (live uses the last 1000 bars), a tiny difference in EMA seeding.
5. Each window starts with a fresh account and no open trades; open trades at the end are force-closed and flagged.
6. Scan order across coins is fixed (live runs them concurrently).
7. No exchange outages, funding, depth or partial fills.

No look-ahead: HTF bias only uses 1h/4h candles closed at the 15m close; test proves signals computed on a truncated series equal those on the full series.

## 5. Statistics
Per test: trades, win rate, profit factor, expectancy and average win/loss in R, 95% range of expectancy and whether it differs from zero, net %, max drawdown (every 15-minute bar), Sharpe and Sortino (daily UTC returns, sqrt 365), recovery factor, max consecutive losses, average hold, fees, and breakdowns by market regime, strategy, coin and month. Under 30 trades is flagged "low sample".

## 6. Strategy comparison
Same period, same costs, same risk and account rules, same start equity: Trader v4 as live, no v3/v4 filters, conservative style, active style, and each of the 10 strategies alone.

## 7. Walk-forward
90 days -> 5 rolling folds: 30 days train, 10 validation, 10 out-of-sample test, step 10 days; test windows never overlap. Grid of 6 settings (3 styles x anti-chase on/off). Per fold: top 3 by training expectancy (min 15 trades), choose by validation (min 5 trades), judge only on the untouched test window and compare with Trader v4 defaults on the same window. Reports settings chosen per fold, training vs out-of-sample expectancy, folds positive, pooled out-of-sample expectancy with its 95% range.

## 8. First real result (run 29b5ff38, 2026-09-30 to 2026-12-29, Binance, 10 coins) - read with the caveats above
| Test | Trades | Win % | Profit factor | Exp. R | Net % | Max DD % |
|---|---|---|---|---|---|---|
| Trader v4 as live | 419 | 51.3 | 0.82 | -0.096 | -12.9 | 16.5 |
| No v3/v4 filters | 510 | 50.0 | 0.83 | -0.105 | -15.8 | 18.0 |
| Conservative style | 56 | 48.2 | 0.67 | -0.134 | -4.7 | 5.9 |
| Active style | 724 | 47.7 | 0.69 | -0.182 | -32.0 | 33.1 |

- Over these 90 days the strategy set as configured **lost money in simulation** (expectancy about -0.1 R per trade; for v4 the 95% range includes zero, so it is not distinguishable from "no edge").
- The v3/v4 filters did slightly better than no filters (-12.9% vs -15.8%) but the difference is small and not tested for significance. No filter was changed.
- Single-strategy rows with under 30 trades (raschke 20, williams 4, ict_sweep 21, ptj200 1, turtle 0, connors 0) are not meaningful; the few positive ones are noise-level samples.
- Walk-forward: out-of-sample expectancy of the chosen settings +0.008 R (range -0.158 to +0.173, 140 trades) vs Trader v4 +0.040 R (-0.078 to +0.159, 283 trades); 4 of 5 folds positive but average training 0.062 R vs out-of-sample -0.037 R, and two different settings were chosen. Conclusion: no evidence that tuning these settings gives a lasting improvement; the out-of-sample edge is statistically indistinguishable from zero.
- Reality check against live paper trading, 2026-12-19 to 12-29: live 56 trades, 50.0% wins, -0.067 R average; simulator over the same window 44 trades, 59.1% wins, -0.010 R. Same direction and size of result, small samples, so this supports but does not prove fidelity.
- This is one 90-day window in one market regime. It says nothing about profitability going forward.

## 9. Status classification
**Implemented and tested** (automated, run in this repo): simulator exits/partial/trail/time-exit/fees/slippage/sizing/position caps/correlation cap/style thresholds/anti-chase (hand-computed cases), metrics against hand numbers, determinism, walk-forward window ordering, no look-ahead in signal generation, Brain copy identical to live, separation from live tables (13 checks), UI rendering with mock data (tables, charts, selection, run button).
**Implemented and verified on real data once**: Binance download, integrity audit, full pipeline on the deployed function (one run, 143,400 candles), report API.
**Implemented, not verified**: admin start/cancel from the phone UI with a real admin login (the SQL-queued run was used); the card on a real phone; behaviour of the pipeline with a real data gap or an excluded coin (logic exists, no real case happened); the transcribed deployed copy of `brain.ts` is checked only by eye against the repo copy (`brain_sync.mjs` compares repo files).
**Requires credentials**: none beyond the existing Supabase project; Binance public endpoints need no key.
**Not implemented / incomplete**: forex, indices, oil, silver (no verified data feed); 1m execution path; blending live statistics into win probability; optimizer overrides in the replay; automatic scheduled re-runs (runs are started by an admin); per-trade list view in the dashboard; sensitivity runs for different candle-ordering assumptions; any strategy generation (intentionally absent).

## 10. Safety
- Separate tables and function. `tests/backtest_safety.mjs` fails if the backtest code touches `tos_ai_state`, `filter_signals`, memory, secrets or optimizer data, or if the live trader depends on the backtest.
- No code path creates, edits or activates a strategy. Nothing from a backtest can reach live trading; any future change to live settings stays a manual, reviewed change.

## 11. Operations and rollback
- Cost: one run is about 140 Binance requests and about 15 short edge invocations; no paid service.
- Stop: `select cron.unschedule('tos-backtest');`
- Remove completely: `drop table bt_run_signals, bt_runs, market_candles cascade; drop function candle_series, candle_audit;` and delete the `tos-backtest` function. Trader v4 is unaffected either way.
- New tables need `grant ... to service_role` (done in the migration `backtest_lab_foundation`).
