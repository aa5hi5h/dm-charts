import type { Bar } from './api';

export function sma(bars: Bar[], n: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  bars.forEach((b, i) => {
    sum += b.c;
    if (i >= n) sum -= bars[i - n].c;
    out.push(i >= n - 1 ? sum / n : null);
  });
  return out;
}
export function ema(bars: Bar[], n: number): (number | null)[] {
  const k = 2 / (n + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  bars.forEach((b, i) => {
    if (i < n - 1) return out.push(null);
    prev = prev == null ? bars.slice(0, n).reduce((s, x) => s + x.c, 0) / n : b.c * k + prev * (1 - k);
    out.push(prev);
  });
  return out;
}
export function heikinAshi(bars: Bar[]): Bar[] {
  let prev: Bar | undefined;
  return bars.map((b) => {
    const c = (b.o + b.h + b.l + b.c) / 4;
    const o = prev ? (prev.o + prev.c) / 2 : (b.o + b.c) / 2;
    prev = { ts: b.ts, o, c, h: Math.max(b.h, o, c), l: Math.min(b.l, o, c), v: b.v };
    return prev;
  });
}
