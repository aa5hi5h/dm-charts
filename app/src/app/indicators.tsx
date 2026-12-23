import { ScrollView, Switch, View } from 'react-native';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Chip, Separator, Text } from '@/ui';

export default function Indicators() {
  const t = useTheme();
  const a = useApp();
  const rows = [
    { k: 'showVolume', title: 'Volume', sub: 'Bars along the bottom of the chart', color: t.up },
    { k: 'sma20', title: 'SMA 20', sub: 'Simple moving average', color: '#F59E0B' },
    { k: 'ema50', title: 'EMA 50', sub: 'Exponential moving average', color: '#8B5CF6' },
    { k: 'heatmap', title: 'Liquidity heatmap', sub: 'Large resting orders on Binance, Bybit and OKX', color: '#FACC15' },
    { k: 'vprofile', title: 'Volume profile', sub: 'Last 24h on Bybit, with POC and 70% value area', color: '#06B6D4' },
    { k: 'showDom', title: 'Depth of market', sub: 'Order book ladder (Coinbase L2, experimental)', color: t.accent },
  ] as const;
  const types = [['candles', 'Candles'], ['heikin', 'Heikin Ashi'], ['line', 'Line'], ['area', 'Area']] as const;
  return (
    <ScrollView contentContainerStyle={{ paddingTop: 24, paddingBottom: 32 }}>
      <Text variant="title" style={{ paddingHorizontal: 20, paddingBottom: 8 }}>Indicators</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingBottom: 8 }}>
        {types.map(([k, label]) => <Chip key={k} label={label} selected={a.chartType === k} onPress={() => a.set({ chartType: k })} />)}
      </View>
      {rows.map((r, i) => (
        <View key={r.k}>
          {i > 0 && <Separator />}
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, gap: 12 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: r.color }} />
            <View style={{ flex: 1 }}><Text style={{ fontWeight: '600' }}>{r.title}</Text><Text variant="small" muted>{r.sub}</Text></View>
            <Switch value={a[r.k]} onValueChange={(v) => a.set({ [r.k]: v })} trackColor={{ true: t.accent, false: t.muted }} thumbColor="#fff" />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
