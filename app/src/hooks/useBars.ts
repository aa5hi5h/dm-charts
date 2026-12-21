import { useEffect, useState } from 'react';
import { fetchBars, type Bar } from '@/lib/api';
import type { Market } from '@/lib/markets';

const cache = new Map<string, Bar[]>();

export function useBars(m: Market, tf: number, limit = 300, refreshMs = 20000) {
  const key = `${m.id}|${tf}|${limit}`;
  const [bars, setBars] = useState<Bar[]>(cache.get(key) ?? []);
  const [loading, setLoading] = useState(!cache.has(key));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const ctl = new AbortController();
    setBars(cache.get(key) ?? []); setLoading(!cache.has(key)); setError(null);
    const run = () =>
      fetchBars(m, tf, limit, ctl.signal)
        .then((b) => { if (!alive) return; if (!b.length) throw new Error('No data for this market/timeframe'); cache.set(key, b); setBars(b); setError(null); })
        .catch((e) => { if (alive && e.name !== 'AbortError') setError(String(e.message ?? e)); })
        .finally(() => alive && setLoading(false));
    run();
    const id = refreshMs ? setInterval(run, refreshMs) : undefined;
    return () => { alive = false; ctl.abort(); if (id) clearInterval(id); };
  }, [key, refreshMs]); // eslint-disable-line react-hooks/exhaustive-deps

  return { bars, loading, error };
}

// Merge a live tick into the candle series so the last candle breathes between refetches.
export function applyTick(bars: Bar[], tick: { c: number; t: number } | undefined, tfSec: number): Bar[] {
  if (!tick || !bars.length) return bars;
  const last = bars[bars.length - 1];
  const step = tfSec * 1000;
  if (tick.t >= last.ts + step) {
    const ts = last.ts + Math.floor((tick.t - last.ts) / step) * step;
    return [...bars, { ts, o: last.c, h: Math.max(last.c, tick.c), l: Math.min(last.c, tick.c), c: tick.c, v: 0 }];
  }
  if (tick.c === last.c) return bars;
  return [...bars.slice(0, -1), { ...last, c: tick.c, h: Math.max(last.h, tick.c), l: Math.min(last.l, tick.c) }];
}

export function stats24h(bars: Bar[], tfSec: number) {
  if (!bars.length) return null;
  const n = Math.min(bars.length, Math.round(86400 / tfSec));
  const win = bars.slice(-n);
  const base = win[0].o;
  const last = bars[bars.length - 1].c;
  const vol = win.reduce((s, b) => s + b.v * b.c, 0);
  return { change: last - base, pct: ((last - base) / base) * 100, vol, full: n === Math.round(86400 / tfSec) };
}
