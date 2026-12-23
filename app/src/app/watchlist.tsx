import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchBarsMulti } from '@/lib/api';
import { useLive, useLiveScopes } from '@/lib/live';
import { byId, MARKETS } from '@/lib/markets';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Chip, IconButton, Text } from '@/ui';
import { Logo } from '@/components/Logo';
import { MarketRow } from '@/components/MarketRow';

const FADE = FadeIn.duration(250).easing(Easing.bezier(0.23, 1, 0.32, 1));
const FILTERS = ['Watchlist', 'All', 'Perps', 'Spot'] as const;

export default function Watchlist() {
  const t = useTheme(); const r = useRouter(); const ins = useSafeAreaInsets();
  const { watchlist, toggleWatch, setMarket } = useApp();
  const [f, setF] = useState<(typeof FILTERS)[number]>('Watchlist');
  const list = useMemo(() => MARKETS.filter((m) => (f === 'Watchlist' ? watchlist.includes(m.id) : f === 'Perps' ? m.kind === 'perp' : f === 'Spot' ? m.kind === 'spot' : true)), [f, watchlist]);
  const scopes = useMemo(() => list.map((m) => m.scope), [list]);
  useLiveScopes(scopes);
  const ticks = useLive((s) => s.ticks);
  const [base, setBase] = useState<Record<string, number>>({}); // price 24h ago, from hourly bars

  useEffect(() => {
    let alive = true;
    const run = () => fetchBarsMulti(list.slice(0, 20), 3600, 25).then((rows) => {
      if (!alive) return;
      const b: Record<string, number> = {};
      for (const [id, bars] of Object.entries(rows)) if (bars.length) b[id] = bars[0].o;
      setBase((p) => ({ ...p, ...b }));
    });
    run(); const id = setInterval(run, 60000);
    return () => { alive = false; clearInterval(id); };
  }, [list]);

  return (
    <View style={{ flex: 1, backgroundColor: t.background, paddingTop: ins.top + 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12, paddingBottom: 10 }}>
        <IconButton icon={ArrowLeft} label="Back" onPress={() => r.back()} />
        <Logo size={26} />
        <Text variant="title" style={{ flex: 1 }}>Markets</Text>
      </View>
      <View style={{ height: 52 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, alignItems: 'center' }}>
          {FILTERS.map((x) => <Chip key={x} label={x} selected={x === f} onPress={() => setF(x)} />)}
        </ScrollView>
      </View>
      <Animated.View entering={FADE} style={{ flex: 1 }}>
        <FlatList
          data={list}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingBottom: ins.bottom + 16 }}
          ListEmptyComponent={<Text muted style={{ padding: 32, textAlign: 'center' }}>Nothing here yet — star a market to pin it.</Text>}
          renderItem={({ item: m }) => {
            const price = ticks[m.scope]?.c;
            const b = base[m.id];
            return (
              <MarketRow m={m} price={price} pct={price != null && b ? ((price - b) / b) * 100 : undefined} starred={watchlist.includes(m.id)}
                onStar={() => toggleWatch(m.id)} onPress={() => { setMarket(m.id); r.back(); }} />
            );
          }}
        />
      </Animated.View>
    </View>
  );
}
