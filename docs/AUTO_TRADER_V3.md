# AI Auto Trader v3 (paper money)

Evidence (52 closed trades, 2026-12-29): all 24 full stop-losses lost (avg -1.15R); all 23 trades that reached the 1R booking stage won. 15 trades were stopped within 1 hour: 5 wins, net -1991. So the main leak is entries that are wrong straight away.

## Added in `tos-ai-trader` v3
- Anti-chase filter: skip trend/breakout entries more than 2.4 ATR from EMA21 or with a signal candle over 2.6 ATR.
- BTC shock filter (real-time): BTC moves of 1.5% in 1h or 0.9% in 15m block new trades against that move (not gold).
- Rolling coin gate: a coin with 5+ trades in 7 days, win rate 25% or less and net negative is paused; it recovers as old trades age out.
- Adaptive size: risk is cut to 50% after a -1% day, 60% after 2 straight losses, 70% in a 5% drawdown (never above base 1%).
- Each new trade stores entry context (extension, candle range, RSI, ADX, hour, BTC 1h) for future analysis.
- Daily lesson written at 00:00 UTC into the state row; shown in Strategies tab > "Daily lessons & live filters".
- Existing: AI Optimizer (every 10 min) still tightens strategies with 5+ trades and win rate under 40%.

## Tried and rejected
A self-calibrated EV gate (raise the EV bar when real R is below predicted). On the 52 trades the high-EV group did worse (30 trades, 11 wins, -2184) than the low-EV group (22 trades, 14 wins, +597), so the gate would have removed better trades. Not shipped.

## Honest limits
- The new filters are principled but NOT back-tested (entry context was not stored before v3). Results will only show over the next days of live paper trading.
- No win rate can be promised. Small sample (52 trades).
- Tested: filter functions with synthetic trades; the deployed function ran live and wrote market context. Not tested: a filter actually firing on live data yet.
