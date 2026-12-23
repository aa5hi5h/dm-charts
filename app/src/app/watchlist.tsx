import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { Easing, FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchBarsMulti } from '@/lib/api';
import { useLiveScopes } from '@/lib/live';
import { byId, MARKETS } from '@/lib/markets';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Chip, IconButton, Text } from '@/ui';
import { Logo } from '@/components/Logo';
import { useToast } from '@/components/Alerts';
import { COL, WatchRow } from '@/components/WatchRow';

const FADE = FadeIn.duration(250).easing(Easing.bezier(0.23, 1, 0.32, 1));
const FILTERS = ['Watchlist', 'All', 'Perps', 'Spot'] as const;

export default function Watchlist() {
  const t = useTheme(); const r = useRouter(); const ins = useSafeAreaInsets();
  const { watchlist, toggleWatch, setMarket, alerts } = useApp();
  const openRow = useRef<SwipeableMethods | null>(null);
  const onOpen = useCallback((row: SwipeableMethods) => { if (openRow.current !== row) openRow.current?.close(); openRow.current = row; }, []);
  const [f, setF] = useState<(typeof FILTERS)[number]>('Watchlist');
  const list = useMemo(() => MARKETS.filter((m) => (f === 'Watchlist' ? watchlist.includes(m.id) : f === 'Perps' ? m.kind === 'perp' : f === 'Spot' ? m.kind === 'spot' : true)), [f, watchlist]);
  const scopes = useMemo(() => list.map((m) => m.scope), [list]);
  useLiveScopes(scopes);
  const [base, setBase] = useState<Record<string, number>>({}); // price 24h ago, from hourly bars
  const [vols, setVols] = useState<Record<string, number>>({}); // 24h volume in quote currency

  useEffect(() => {
    let alive = true;
    const run = () => fetchBarsMulti(list.slice(0, 20), 3600, 25).then((rows) => {
      if (!alive) return;
      const b: Record<string, number> = {};
      const v: Record<string, number> = {};
      for (const [id, bars] of Object.entries(rows)) {
        const day = bars.slice(-24);
        if (day.length) { b[id] = day[0].o; v[id] = day.reduce((s, x) => s + x.v * x.c, 0); }
      }
      setBase((p) => ({ ...p, ...b }));
      setVols((p) => ({ ...p, ...v }));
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
      <View style={{ flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 4 }}>
        <Text variant="caption" muted style={{ flex: 1 }}>Market</Text>
        <Text variant="caption" muted style={{ width: COL.price, textAlign: 'right' }}>Price</Text>
        <Text variant="caption" muted style={{ width: COL.vol, textAlign: 'right' }}>24h vol</Text>
        <Text variant="caption" muted style={{ width: COL.pct, textAlign: 'right' }}>24h</Text>
      </View>
      <Animated.View entering={FADE} style={{ flex: 1 }}>
        <FlatList
          data={list}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingBottom: ins.bottom + 16 }}
          ListEmptyComponent={<Text muted style={{ padding: 32, textAlign: 'center' }}>Nothing here yet — star a market to pin it.</Text>}
          renderItem={({ item: m }) => {
            return (
              <WatchRow m={m} base={base[m.id]} vol={vols[m.id]}
                starred={watchlist.includes(m.id)} hasAlert={alerts.some((a) => a.marketId === m.id)} onOpen={onOpen}
                onPress={() => { setMarket(m.id); r.back(); }}
                onAlert={() => r.push({ pathname: '/alert', params: { id: m.id } })}
                onToggle={() => {
                  const had = watchlist.includes(m.id);
                  toggleWatch(m.id);
                  useToast.getState().show(`${m.asset.toUpperCase()} ${had ? 'removed' : 'added'}`, () => useApp.getState().toggleWatch(m.id));
                }} />
            );
          }}
        />
      </Animated.View>
    </View>
  );
}
