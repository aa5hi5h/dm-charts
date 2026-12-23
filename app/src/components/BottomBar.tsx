import { memo } from 'react';
import { useRouter } from 'expo-router';
import { Bookmark, ChartColumn, Ellipsis, Search, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TickerPill } from '@/components/TickerWheel';
import { useTheme } from '@/theme/useTheme';
import { PressableScale, Text } from '@/ui';

function Item({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
    <PressableScale onPress={onPress} haptic="selection" style={{ alignItems: 'center', gap: 3 }}>
      <Icon size={23} color={t.foreground} strokeWidth={1.9} />
      <Text variant="caption" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ fontWeight: '500', letterSpacing: 0 }}>{label}</Text>
    </PressableScale>
    </View>
  );
}

function BottomBarImpl() {
  const t = useTheme();
  const r = useRouter();
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, paddingTop: 8, paddingBottom: Math.max(ins.bottom, 8), backgroundColor: t.background, borderTopWidth: 1, borderTopColor: t.border }}>
      <Item icon={Bookmark} label="Watchlist" onPress={() => r.push('/watchlist')} />
      <Item icon={Search} label="Search" onPress={() => r.push('/search')} />
      <View style={{ width: '34%', maxWidth: 156 }}><TickerPill /></View>
      <Item icon={ChartColumn} label="Indicators" onPress={() => r.push('/indicators')} />
      <Item icon={Ellipsis} label="More" onPress={() => r.push('/more')} />
    </View>
  );
}

export const BottomBar = memo(BottomBarImpl);
