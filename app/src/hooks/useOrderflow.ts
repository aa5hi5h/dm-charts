import { useEffect, useState } from 'react';
import { fetchVolumeProfile, fetchWalls } from '@/lib/api';
import type { Market } from '@/lib/markets';
import { buildProfile, rowFor, type Profile, type Walls } from '@/lib/orderflow';

export type Feed<T> = { data?: T; loading: boolean; error: boolean; empty: boolean };

// Polls only while the indicator is switched on. Data is stored with its key so a market switch
// never draws the previous asset's levels.
function useFeed<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>, isEmpty: (d: T) => boolean, ms: number): Feed<T> {
  const [state, setState] = useState<{ key: string; data?: T; error: boolean }>({ key: '', error: false });

  useEffect(() => {
    if (!key) return;
    const ctl = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    // the next request is scheduled after this one ends, so slow responses never pile up
    const run = () =>
      load(ctl.signal)
        .then((data) => { if (!ctl.signal.aborted) setState({ key, data, error: false }); })
        .catch(() => { if (!ctl.signal.aborted) setState((s) => ({ key, data: s.key === key ? s.data : undefined, error: true })); })
        .finally(() => { if (!ctl.signal.aborted) timer = setTimeout(run, ms); });
    run();
    return () => { ctl.abort(); clearTimeout(timer); };
  }, [key, ms]); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = !!key && state.key === key;
  const data = mine ? state.data : undefined;
  return { data, loading: !!key && !mine, error: mine && state.error && !data, empty: !!data && isEmpty(data) };
}

export function useWalls(m: Market, on: boolean): Feed<Walls> {
  return useFeed(on ? m.asset : null, (s) => fetchWalls(m.asset, s), (w) => !w.segs.length, 60_000);
}

/** `price` picks the row size; pass the latest price (0 while it is still loading). */
export function useVolumeProfile(m: Market, on: boolean, price: number): Feed<Profile> {
  const row = price > 0 ? rowFor(price) : 0;
  return useFeed(
    on && row ? `${m.asset}|${row}` : null,
    (s) => fetchVolumeProfile(m.asset, row, s).then(buildProfile),
    (p) => !p.rows.length,
    30_000,
  );
}
