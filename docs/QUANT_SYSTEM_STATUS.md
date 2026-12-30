# Quant system status (2026-12-29)

Classification of the "Autonomous Quant Trading System" request. Honest and current.

## IMPLEMENTED AND TESTED
- **Filter Performance Monitor** (new). Every candidate trade the Auto Trader sees is stored in `filter_signals` as allowed or rejected (by anti-chase, BTC shock, coin gate, risk limits, late entry). `tos-filter-eval` (cron every 15 min) replays each on real Binance 15m candles that closed afterwards (fixed stop/target, fees and slippage, stop wins ties, 12h limit) and reports per filter: rejected, winners rejected, losers avoided, R saved or given up, by regime and by coin. A filter gets a verdict only after 30 checked signals. Tested: simulation and report logic with synthetic cases; resolve path end to end on a real BTC signal (resolved as expected, then deleted); UI with mock data.
- Entry-context logging, BTC shock filter, anti-chase filter, rolling coin gate, drawdown-adaptive size, daily lessons (v3, see AUTO_TRADER_V3.md).
- Existing: AI Optimizer (tighten-only versions, rollback), strategy versions, paper-only engine, daily loss / drawdown / streak limits, 5 position cap, correlation caps in crypto.

## IMPLEMENTED BUT NOT VERIFIED
- v3/v4 filters firing on live setups (none has fired yet; the monitor will show it).
- Daily lesson generation at the first 00:00 UTC rollover.

## REQUIRES DATA SOURCE OR CREDENTIALS (not built)
- Forex (EURUSD, GBPUSD, USDJPY), indices (NAS100, US30, SPX500), oil, silver: no free, reliable, verified market-data feed is connected. Binance gives crypto and PAXG (gold proxy) only.
- Economic calendar / news blackout: no verified calendar source connected. Existing news feed is headlines only and is not used as a trading signal.
- Live broker/exchange execution, order reconciliation, partial fills, idempotency: needs exchange API keys (trade-only, never withdrawal) and explicit approval. The engine is paper only.

## NOT IMPLEMENTED
- Strategy Research Lab with automated hypothesis generation, walk-forward and out-of-sample optimisation, Sharpe/Sortino/recovery factor reports. (Strategy Lab backtest and approval exist from earlier; they are not a full research lab.)
- Full multi-timeframe set (1m, 5m, 30m, daily, weekly) in the decision engine; the engine uses 15m entry with 1h/4h bias.
- Dedicated regime classifier beyond ADX/Bollinger/ATR percentile; machine learning.
- VWAP, breaker/mitigation blocks, session liquidity, equal highs/lows as engine inputs.
- Rolling correlation engine and portfolio snapshots (only fixed crypto exposure caps).
- Weekly/monthly/regime/risk reports (daily lessons only).
- System health page, WebSocket monitor, stale-data auto shutdown (the engine stops entering when Binance calls fail, but no health dashboard).
- Tables market_data, trade_signals, trade_executions, trade_outcomes, strategy_backtests, optimization_runs, market_regimes, portfolio_snapshots, execution_logs, system_health. Only `filter_signals` was added; trades remain in `tos_ai_state`.
- Separate paper vs live configuration.

## Suggested next phases (in value order)
1. Let the monitor collect ~2 weeks of signals; read the verdicts; keep or drop each filter on evidence.
2. Backtest lab: replay Brain strategies over 60-90 days of Binance candles with walk-forward splits (needs chunked runs because of Edge Function CPU limits).
3. Portfolio correlation and risk report tables.
4. Data source decision for forex/indices (paid or limited free tiers; needs your choice).

## Rollback
```sql
drop table if exists public.filter_signals;
select cron.unschedule('tos-filter-eval');
```
Redeploy previous `tos-ai-trader` (v3) from git history to stop signal logging.


## Update 2026-12-30: Phase 2 Backtesting and Strategy Research Lab
Implemented: historical candle store with integrity audit, independent 15m simulator of Trader v4 rules, statistics, strategy comparison, walk-forward validation, dashboard card. Details, assumptions, first real result and status classification: `docs/BACKTEST_LAB.md`. Forex/indices still not supported (no verified data feed). Live trader unchanged.
