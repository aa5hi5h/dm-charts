import { useEffect, useState } from 'react';
import { fetchBars, type Bar } from '@/lib/api';
import type { Market } from '@/lib/markets';

const cache = new Map<string, Bar[]>();
const EMPTY: Bar[] = [];

export function useBars(m: Market, tf: number, limit = 300, refreshMs = 20000) {
  const key = `${m.id}|${tf}|${limit}`;
  // Bars are stored with their key so a market/timeframe switch never renders the previous series.
  const [data, setData] = useState<{ key: string; bars: Bar[] }>({ key, bars: cache.get(key) ?? [] });
  const bars = data.key === key ? data.bars : cache.get(key) ?? EMPTY;
  const [loading, setLoading] = useState(!cache.has(key));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const ctl = new AbortController();
    setData({ key, bars: cache.get(key) ?? EMPTY }); setLoading(!cache.has(key)); setError(null);
    const run = () =>
      fetchBars(m, tf, limit, ctl.signal)
        .then((b) => { if (!alive) return; if (!b.length) throw new Error('No data for this market/timeframe'); cache.set(key, b); setData({ key, bars: b }); setError(null); })
        .catch((e) => { if (alive && e.name !== 'AbortError') setError(String(e.message ?? e)); })
        .finally(() => alive && setLoading(false));
    run();
    const id = refreshMs ? setInterval(run, refreshMs) : undefined;
    return () => { alive = false; ctl.abort(); if (id) clearInterval(id); };
  }, [key, refreshMs]); // eslint-disable-line react-hooks/exhaustive-deps

  return { bars, loading: loading || (data.key !== key && !bars.length), error: data.key === key ? error : null };
}

// Merge a live tick into the candle series so the last candle breathes between refetches.
export function applyTick(bars: Bar[], tick: { c: number; t: number } | undefined, tfSec: number): Bar[] {
  if (!tick || !bars.length) return bars;
  const last = bars[bars.length - 1];
  const step = tfSec * 1000;
  if (tick.t < last.ts) return bars; // stale tick from before the latest candle
  if (tick.t >= last.ts + step) {
    const ts = last.ts + Math.floor((tick.t - last.ts) / step) * step;
    return [...bars, { ts, o: last.c, h: Math.max(last.c, tick.c), l: Math.min(last.c, tick.c), c: tick.c, v: 0 }];
  }
  if (tick.c === last.c) return bars;
  return [...bars.slice(0, -1), { ...last, c: tick.c, h: Math.max(last.h, tick.c), l: Math.min(last.l, tick.c) }];
}

export function stats24h(bars: Bar[], tfSec: number) {
  if (!bars.length) return null;
  const n = Math.max(1, Math.min(bars.length, Math.round(86400 / tfSec))); // 3D / 1W: just the latest bar
  const win = bars.slice(-n);
  const base = win[0].o;
  const last = bars[bars.length - 1].c;
  const vol = win.reduce((s, b) => s + b.v * b.c, 0);
  return { change: last - base, pct: ((last - base) / base) * 100, vol, full: tfSec <= 86400 && n === Math.round(86400 / tfSec) };
}
