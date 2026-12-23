import { useRouter } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { fetchForexSymbols } from '@/lib/api';
import { useLive, useLiveScopes } from '@/lib/live';
import { byId, MARKETS } from '@/lib/markets';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Badge, Chip, Input, PressableScale, Text } from '@/ui';
import { MarketRow } from '@/components/MarketRow';

const FILTERS = ['All', 'Perps', 'Spot', 'Forex'] as const;

export default function SearchSheet() {
  const t = useTheme(); const r = useRouter();
  const { setMarket, recents, watchlist, toggleWatch } = useApp();
  const [q, setQ] = useState('');
  const [f, setF] = useState<(typeof FILTERS)[number]>('All');
  const [fx, setFx] = useState<string[] | null>(null);
  const [fxErr, setFxErr] = useState(false);

  useEffect(() => { if (f === 'Forex' && !fx) fetchForexSymbols().then(setFx).catch(() => setFxErr(true)); }, [f, fx]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return MARKETS.filter((m) => (f === 'Perps' ? m.kind === 'perp' : f === 'Spot' ? m.kind === 'spot' : true) && (!s || m.asset.includes(s) || m.name.toLowerCase().includes(s)));
  }, [q, f]);
  const scopes = useMemo(() => list.map((m) => m.scope), [list]);
  useLiveScopes(f === 'Forex' ? [] : scopes);
  const ticks = useLive((s) => s.ticks);
  const pick = (id: string) => { setMarket(id); r.back(); };
  const showRecents = !q && f === 'All' && recents.length > 0;

  return (
    <View style={{ flex: 1, paddingTop: 22 }}>
      <View style={{ paddingHorizontal: 16, gap: 12 }}>
        <Input icon={Search} placeholder="Search markets, or BTC/ETH" value={q} onChangeText={setQ}
          right={q ? <PressableScale onPress={() => setQ('')}><X size={18} color={t.mutedForeground} /></PressableScale> : undefined} />
        <View style={{ flexDirection: 'row', gap: 8 }}>{FILTERS.map((x) => <Chip key={x} label={x} selected={x === f} onPress={() => setF(x)} />)}</View>
      </View>
      {f === 'Forex' ? (
        <FlatList
          data={fx ?? []} keyExtractor={(s) => s}
          ListHeaderComponent={<Text variant="small" muted style={{ padding: 20 }}>{fxErr ? 'Couldn’t load forex symbols from the proxy.' : fx ? `${fx.length} symbols via /forex/symbols. Forex charting is on the roadmap.` : 'Loading…'}</Text>}
          renderItem={({ item }) => (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={{ fontWeight: '600' }}>{item}</Text><Badge label="soon" />
            </View>
          )}
        />
      ) : (
        <FlatList
          data={list} keyExtractor={(m) => m.id} keyboardShouldPersistTaps="handled"
          ListHeaderComponent={showRecents ? (
            <View style={{ paddingTop: 8 }}>
              <Text variant="caption" muted style={{ paddingHorizontal: 20, paddingVertical: 6, fontWeight: '700' }}>RECENTS</Text>
              {recents.map((id) => { const m = byId(id); return <MarketRow key={id} m={m} price={ticks[m.scope]?.c} onPress={() => pick(id)} />; })}
              <Text variant="caption" muted style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4, fontWeight: '700' }}>ALL MARKETS</Text>
            </View>
          ) : undefined}
          renderItem={({ item: m }) => <MarketRow m={m} price={ticks[m.scope]?.c} starred={watchlist.includes(m.id)} onStar={() => toggleWatch(m.id)} onPress={() => pick(m.id)} />}
          ListEmptyComponent={<Text muted style={{ padding: 32, textAlign: 'center' }}>No markets match “{q}”.</Text>}
        />
      )}
    </View>
  );
}
