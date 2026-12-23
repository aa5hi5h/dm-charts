import type { Bar } from './api';

export type Pt = { ts: number; p: number };
export type Shape = { kind: 'trend' | 'rect'; a: Pt; b: Pt };
export type Drawing = number | Shape; // a number is a horizontal line at that price

// Shapes are anchored to time, not bar number, so they stay put across timeframes and new candles.
export function tsToIndex(bars: Bar[], ts: number, tfSec: number) {
  let lo = 0, hi = bars.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (bars[mid].ts <= ts) lo = mid; else hi = mid - 1; }
  return lo + (ts - bars[lo].ts) / (tfSec * 1000);
}
export function indexToTs(bars: Bar[], i: number, tfSec: number) {
  const j = Math.max(0, Math.min(bars.length - 1, i));
  return bars[j].ts + (i - j) * tfSec * 1000; // extrapolates into the empty space right of the last candle
}
