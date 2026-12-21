import { useRouter } from 'expo-router';
import { Bookmark, ChartColumn, Ellipsis, Search, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { byId, TIMEFRAMES, venueLabel } from '@/lib/markets';
import { useApp } from '@/store/useApp';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { CoinBadge, PressableScale, Text } from '@/ui';

function Item({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <PressableScale onPress={onPress} haptic="selection" style={{ alignItems: 'center', gap: 3, width: 58 }}>
      <Icon size={23} color={t.foreground} strokeWidth={1.9} />
      <Text variant="caption" style={{ fontWeight: '500' }}>{label}</Text>
    </PressableScale>
  );
}

export function BottomBar() {
  const t = useTheme();
  const r = useRouter();
  const ins = useSafeAreaInsets();
  const { marketId, tf } = useApp();
  const m = byId(marketId);
  const tfLabel = TIMEFRAMES.find((x) => x.sec === tf)?.label ?? `${tf}s`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 8, paddingBottom: Math.max(ins.bottom, 8), backgroundColor: t.background, borderTopWidth: 1, borderTopColor: t.border }}>
      <Item icon={Bookmark} label="Watchlist" onPress={() => r.push('/watchlist')} />
      <Item icon={Search} label="Search" onPress={() => r.push('/search')} />
      <PressableScale onPress={() => r.push('/search')} haptic="selection" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingLeft: 8, paddingRight: 14, borderRadius: radius.full, backgroundColor: t.muted, maxWidth: 170 }}>
        <CoinBadge asset={m.asset} size={30} />
        <View>
          <Text variant="small" style={{ fontWeight: '700' }}>{m.asset.toUpperCase()}/{m.quote}</Text>
          <Text variant="caption" muted numberOfLines={1}>{tfLabel} · {venueLabel(m.venue)}</Text>
        </View>
      </PressableScale>
      <Item icon={ChartColumn} label="Indicators" onPress={() => r.push('/indicators')} />
      <Item icon={Ellipsis} label="More" onPress={() => r.push('/more')} />
    </View>
  );
}
