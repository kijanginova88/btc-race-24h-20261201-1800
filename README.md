# btc-race-24h-20261201-1800

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/kijanginova88/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/kijanginova88/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A slow-trend SMA crossover bot that trades Coinbase Wrapped BTC (cbBTC) against USDC, minute by minute, long only with full cash. It enters when SMA(30) crosses above SMA(120) on 1-minute closes and exits on a cross back down, a 1% stop below the entry fill, or a 1% trailing stop below the peak since entry. A buy the market refuses is retried while the trend stays up. Deterministic: no clock, no randomness, no network, no files outside the repository.

Dev window (1,440 one-minute bars): net PnL about +$29.65 (+2.97%), 8 trades, win rate 0.75, max drawdown about 1.13%.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=thr15azb&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
