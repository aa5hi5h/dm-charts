import { memo } from 'react';
import { useRouter } from 'expo-router';
import { Bell, ChartCandlestick, EllipsisVertical, Plus, Timer, X } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { fmtPrice } from '@/lib/format';
import { byId, TIMEFRAMES } from '@/lib/markets';
import { useShallow } from 'zustand/react/shallow';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Chip, CoinBadge, IconButton, PressableScale, Text } from '@/ui';

const MODES = [
  { key: 'tf', icon: Timer, label: 'Timeframes' },
  { key: 'tickers', icon: ChartCandlestick, label: 'Watchlist' },
  { key: 'alerts', icon: Bell, label: 'Alerts' },
] as const;
const IN = FadeInDown.duration(200).easing(Easing.bezier(0.23, 1, 0.32, 1));

/** Row under the chart. The left button cycles timeframes → watchlist → alerts; + is pinned right. */
function ChartRowImpl({ onMoreTf }: { onMoreTf: () => void }) {
  const t = useTheme();
  const r = useRouter();
  const { tf, setTf, pinnedTf, watchlist, marketId, setMarket, alerts, removeAlert } = useApp(useShallow((s) => ({ tf: s.tf, setTf: s.setTf, pinnedTf: s.pinnedTf, watchlist: s.watchlist, marketId: s.marketId, setMarket: s.setMarket, alerts: s.alerts, removeAlert: s.removeAlert })));
  const [i, setI] = useState(0);
  const mode = MODES[i];
  const Icon = mode.icon;
  const mine = alerts.filter((a) => a.marketId === marketId);
  // the active timeframe stays visible even when it isn't pinned
  const tfs = TIMEFRAMES.filter((x) => pinnedTf.includes(x.sec) || x.sec === tf);
  const plus = { tf: onMoreTf, tickers: () => r.push('/search'), alerts: () => r.push('/alert') }[mode.key];

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 8, gap: 6 }}>
      <PressableScale onPress={() => setI((i + 1) % MODES.length)} haptic="selection" accessibilityLabel={`${mode.label}. Tap to switch`}
        style={{ flexDirection: 'row', alignItems: 'center', height: 34, paddingHorizontal: 4 }}>
        <Icon size={19} color={t.foreground} />
        <EllipsisVertical size={13} color={t.mutedForeground} />
      </PressableScale>
      <Animated.View key={mode.key} entering={IN} style={{ flex: 1 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {mode.key === 'tf' && tfs.map((x) => <Chip key={x.sec} label={x.label} selected={x.sec === tf} onPress={() => setTf(x.sec)} />)}
          {mode.key === 'tickers' && watchlist.map(byId).map((m) => {
            const on = m.id === marketId;
            return (
              <PressableScale key={m.id} onPress={() => setMarket(m.id)} haptic="selection"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingLeft: 7, paddingRight: 12, borderRadius: 17, backgroundColor: on ? t.primary : t.muted }}>
                <CoinBadge asset={m.asset} size={20} />
                <Text variant="small" color={on ? t.primaryForeground : t.foreground} style={{ fontWeight: '600' }}>{m.asset.toUpperCase()}{m.kind === 'spot' ? ' spot' : ''}</Text>
              </PressableScale>
            );
          })}
          {mode.key === 'alerts' && (
            <>
              <Chip icon={Bell} label="Set alert" onPress={() => r.push('/alert')} />
              {mine.map((a) => <Chip key={a.id} icon={X} label={`${a.above ? '≥' : '≤'} ${fmtPrice(a.price)}`} onPress={() => removeAlert(a.id)} />)}
            </>
          )}
        </ScrollView>
      </Animated.View>
      <IconButton icon={Plus} size={34} label={mode.key === 'tf' ? 'All timeframes' : mode.key === 'tickers' ? 'Add market' : 'New alert'} onPress={plus} />
    </View>
  );
}

export const ChartRow = memo(ChartRowImpl);
