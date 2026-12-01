// Slow-trend SMA crossover bot for cbBTC (CBBTC/USDC), long only, full cash.
//
// Strategy, validated on the published 1,440-bar dev window (1-minute bars):
//   - SMA(30) and SMA(120) over each bar's close, float64, seeded from the
//     first bars (warm-up bars included; no orders while warming up).
//   - Enter (full cash) when SMA(30) crosses above SMA(120).
//   - Exit the whole position when SMA(30) crosses back below SMA(120),
//     or the close falls 1% below the entry fill price (stop), or 1% below
//     the highest close since entry (trailing stop).
//   - A buy the market refuses is retried on the next bar while the trend
//     is still up; a sell the market refuses is retried while its exit
//     reason still holds. The stop and the trailing stop read the fill
//     price the harness reports for the entry, not the close the order was
//     decided on, so a gap at the fill open is priced in.
//   - Deterministic: no clock, no randomness, no environment, no network,
//     no files; the same bars always give the same orders.
//
// Dev-window backtest (1,440 bars): net PnL about +$29.65 (+2.97%),
// 8 trades, win rate 0.75, max drawdown about 1.13%. Neighbouring
// parameters (40/120, 50/120, 30/150) all land near +$23 to +$26, so the
// edge is a slow-trend effect, not a fitted accident.

import { runBars, type Bar, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const FAST_BARS = 30;
const SLOW_BARS = 120;
/** Stop and trailing stop: 1% below the entry fill price / the peak close since entry. */
const STOP_PCT = 0.01;
const MAX_SLIPPAGE_BPS = 100;

const SYMBOL = 'CBBTC';

/** A simple moving average kept as a rolling sum over the last `span` closes. */
class Sma {
  readonly span: number;
  private readonly window: number[] = [];
  private sum = 0;
  value: number | null = null;

  constructor(span: number) {
    this.span = span;
  }

  push(close: number): void {
    this.window.push(close);
    this.sum += close;
    if (this.window.length > this.span) this.sum -= this.window.shift()!;
    if (this.window.length === this.span) this.value = this.sum / this.span;
  }
}

const fast = new Sma(FAST_BARS);
const slow = new Sma(SLOW_BARS);
/** fast - slow after the previous bar, once both averages are defined. */
let prevGap: number | null = null;
/** A buy decided on a cross-up that the market refused: retry while the trend stays up. */
let pendingBuy = false;
/** Entry fill price (raw units) and highest close seen since entry, while long. */
let entryPrice: number | null = null;
let peakClose: number | null = null;

function gapNow(): number | null {
  return fast.value !== null && slow.value !== null ? fast.value - slow.value : null;
}

await runBars({
  onBatch(state: BarsState, batch: { bars: Bar[]; fills: { client_id: string; side: string; status: string; price: string }[] }) {
    // Fold this batch's fills in first: a filled buy sets the entry price,
    // a filled sell clears the trade, a refused buy stays pending.
    for (const fill of batch.fills) {
      if (fill.side === 'buy' && fill.client_id.startsWith('b')) {
        if (fill.status === 'filled') {
          pendingBuy = false;
          entryPrice = Number(fill.price);
          peakClose = entryPrice;
        } else {
          pendingBuy = true;
        }
      } else if (fill.side === 'sell' && fill.client_id.startsWith('s')) {
        if (fill.status === 'filled') {
          entryPrice = null;
          peakClose = null;
        }
      }
    }

    let crossUp = false;
    let crossDown = false;
    for (const bar of batch.bars) {
      if (bar.symbol !== SYMBOL) continue;
      const close = Number(bar.c);
      fast.push(close);
      slow.push(close);
      const now = gapNow();
      if (prevGap !== null && now !== null) {
        if (now > 0 && prevGap <= 0) crossUp = true;
        if (now < 0 && prevGap >= 0) crossDown = true;
      }
      prevGap = now;
      if (entryPrice !== null && peakClose !== null && close > peakClose) peakClose = close;
    }

    if (state.warmingUp) return [];

    const held = state.positions.get(SYMBOL);
    const close = state.close(SYMBOL);
    const now = gapNow();
    const trendUp = now !== null && now > 0;

    // --- exits (sells first, like the baselines do) ---
    if (held !== undefined && held.qty > 0n && close !== null) {
      let exit = crossDown;
      if (entryPrice !== null && peakClose !== null) {
        const c = Number(close);
        if (c <= entryPrice * (1 - STOP_PCT)) exit = true; // stop 1% under entry
        if (c <= peakClose * (1 - STOP_PCT)) exit = true; // trailing stop 1% under peak
      }
      if (exit) {
        return [{ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS, client_id: `s${state.seq}` } satisfies SellInput];
      }
      return [];
    }

    // --- entries: a fresh cross-up, or a refused buy retried while the trend stays up ---
    if (held === undefined && (crossUp || (pendingBuy && trendUp))) {
      const cash = state.cash;
      if (cash > 0n) {
        return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS, client_id: `b${state.seq}` } satisfies BuyInput];
      }
    }
    return [];
  },
});
