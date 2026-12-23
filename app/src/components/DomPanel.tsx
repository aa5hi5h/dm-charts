import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { fetchBook, type BookLevel } from '@/lib/api';
import { fmtCompact, fmtPrice } from '@/lib/format';
import type { Market } from '@/lib/markets';
import { useTheme } from '@/theme/useTheme';
import { Text } from '@/ui';

const ROWS = 12;
const stepFor = (p: number) => {
  const raw = p * 0.0004;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / pow;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pow;
};
function bucket(levels: BookLevel[], step: number, side: 'ask' | 'bid') {
  const m = new Map<number, number>();
  for (const l of levels) {
    const k = (side === 'ask' ? Math.ceil(l.price / step) : Math.floor(l.price / step)) * step;
    m.set(+k.toFixed(8), (m.get(+k.toFixed(8)) ?? 0) + l.size);
  }
  return [...m.entries()].map(([price, size]) => ({ price, size })).sort((a, b) => (side === 'ask' ? a.price - b.price : b.price - a.price)).slice(0, ROWS);
}

// Depth ladder from the Coinbase level-2 book (via the proxy). Experimental: venue differs from the chart's.
export function DomPanel({ market, price }: { market: Market; price?: number }) {
  const t = useTheme();
  const [book, setBook] = useState<{ bids: BookLevel[]; asks: BookLevel[] } | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (!market.cb) return;
    let alive = true;
    const run = () => fetchBook(market.cb!).then((b) => alive && (setBook(b), setErr(false))).catch(() => alive && setErr(true));
    setBook(null); run();
    const id = setInterval(run, 2000);
    return () => { alive = false; clearInterval(id); };
  }, [market.cb]);

  const rows = useMemo(() => {
    if (!book || !book.bids.length || !book.asks.length) return null;
    const mid = price ?? (book.bids[0].price + book.asks[0].price) / 2;
    const step = stepFor(mid);
    const asks = bucket(book.asks, step, 'ask');
    const bids = bucket(book.bids, step, 'bid');
    const max = Math.max(...asks.map((x) => x.size), ...bids.map((x) => x.size));
    return { asks: asks.reverse(), bids, max, mid };
  }, [book, price]);

  const Row = ({ p, s, max, c }: { p: number; s: number; max: number; c: string }) => (
    <View style={{ height: 22, justifyContent: 'center' }}>
      <View style={{ position: 'absolute', right: 0, top: 1, bottom: 1, width: `${Math.max(4, (s / max) * 100)}%`, backgroundColor: c + '33' }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 }}>
        <Text variant="caption" style={{ fontVariant: ['tabular-nums'], fontWeight: '600' }}>{fmtPrice(p)}</Text>
        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>{fmtCompact(s)}</Text>
      </View>
    </View>
  );

  return (
    <View style={{ width: 118, backgroundColor: t.background, borderLeftWidth: 1, borderLeftColor: t.border }}>
      <View style={{ paddingHorizontal: 6, paddingVertical: 6, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="caption" muted style={{ fontWeight: '700' }}>PRICE</Text>
        <Text variant="caption" muted style={{ fontWeight: '700' }}>SIZE</Text>
      </View>
      {!market.cb ? <Text variant="caption" muted style={{ padding: 8 }}>No order book source for this market yet.</Text>
        : err && !rows ? <Text variant="caption" muted style={{ padding: 8 }}>Order book unavailable.</Text>
        : !rows ? <Text variant="caption" muted style={{ padding: 8 }}>Loading…</Text>
        : (
          <>
            {rows.asks.map((r) => <Row key={r.price} p={r.price} s={r.size} max={rows.max} c={t.down} />)}
            <View style={{ backgroundColor: t.primary, paddingVertical: 4, alignItems: 'center', marginVertical: 2 }}>
              <Text variant="small" color={t.primaryForeground} style={{ fontWeight: '800', fontVariant: ['tabular-nums'] }}>{fmtPrice(rows.mid)}</Text>
            </View>
            {rows.bids.map((r) => <Row key={r.price} p={r.price} s={r.size} max={rows.max} c={t.up} />)}
            <Text variant="caption" muted style={{ padding: 6, textAlign: 'center' }}>Coinbase L2</Text>
          </>
        )}
    </View>
  );
}
