import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fmtPct, fmtPrice } from '@/lib/format';
import { byId, type Market } from '@/lib/markets';
import { stats24h, useBars } from '@/hooks/useBars';
import { useApp } from '@/store/useApp';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { CoinBadge, IconButton, PressableScale, Text } from '@/ui';
import { Chart } from '@/components/Chart';

const GAP = 10;
function Cell({ m, w, h, onPress }: { m: Market; w: number; h: number; onPress: () => void }) {
  const t = useTheme();
  const tf = useApp((s) => s.tf);
  const { bars, error } = useBars(m, tf, 90, 30000);
  const st = stats24h(bars, tf);
  const up = (st?.pct ?? 0) >= 0;
  return (
    <PressableScale onPress={onPress} haptic="selection" hitSlop={0} style={{ width: w, height: h, borderRadius: radius.lg, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8 }}>
        <CoinBadge asset={m.asset} size={18} />
        <Text variant="small" style={{ fontWeight: '800' }}>{m.asset.toUpperCase()}</Text>
        {st && <Text variant="caption" color={up ? t.up : t.down} style={{ fontWeight: '700' }}>{fmtPct(st.pct)}</Text>}
      </View>
      {bars.length > 0 ? <Chart compact bars={bars} tf={tf} width={w - 2} height={h - 62} showVolume={false} initialCount={60} />
        : <Text variant="caption" muted style={{ padding: 10 }}>{error ? 'No data' : 'Loading…'}</Text>}
      <Text variant="small" style={{ position: 'absolute', bottom: 8, left: 10, fontVariant: ['tabular-nums'], fontWeight: '700' }}>{bars.length ? fmtPrice(bars[bars.length - 1].c) : ''}</Text>
    </PressableScale>
  );
}

export default function Grid() {
  const t = useTheme(); const r = useRouter(); const ins = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { watchlist, setMarket } = useApp();
  const ms = useMemo(() => watchlist.slice(0, 8).map(byId), [watchlist]);
  const cw = (width - 16 * 2 - GAP) / 2;
  return (
    <View style={{ flex: 1, backgroundColor: t.background, paddingTop: ins.top + 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12, paddingBottom: 10 }}>
        <IconButton icon={ArrowLeft} label="Back" onPress={() => r.back()} />
        <Text variant="title" style={{ flex: 1 }}>Multi-chart</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: ins.bottom + 24, flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
        {ms.map((m) => <Cell key={m.id} m={m} w={cw} h={190} onPress={() => { setMarket(m.id); r.back(); }} />)}
      </ScrollView>
    </View>
  );
}
