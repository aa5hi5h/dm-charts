import { AlarmClock, Star, Trash2 } from 'lucide-react-native';
import { memo, useRef } from 'react';
import { View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { RollingNumber } from '@/components/RollingNumber';
import { fmtCompact, fmtPct } from '@/lib/format';
import { useLive } from '@/lib/live';
import { venueLabel, type Market } from '@/lib/markets';
import { useTheme } from '@/theme/useTheme';
import { CoinBadge, IconButton, PressableScale, Text } from '@/ui';

export const COL = { price: 86, vol: 62, pct: 62 };

type Props = {
  m: Market; base?: number; vol?: number; starred: boolean; hasAlert: boolean;
  onPress: () => void; onToggle: () => void; onAlert: () => void;
  onOpen: (row: SwipeableMethods) => void;
};

/** Watchlist row. Swipe left for "set alert" and "remove". */
export const WatchRow = memo(function WatchRow({ m, base, vol, starred, hasAlert, onPress, onToggle, onAlert, onOpen }: Props) {
  const t = useTheme();
  const ref = useRef<SwipeableMethods>(null);
  const price = useLive((s) => s.ticks[m.scope]?.c);
  const pct = price != null && base ? ((price - base) / base) * 100 : undefined;
  const run = (fn: () => void) => () => { ref.current?.close(); fn(); };
  return (
    <ReanimatedSwipeable
      ref={ref} friction={1.6} rightThreshold={36} overshootRight={false}
      onSwipeableWillOpen={() => ref.current && onOpen(ref.current)}
      renderRightActions={() => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 }}>
          <IconButton icon={AlarmClock} label="Set alert" size={36} onPress={run(onAlert)} />
          <IconButton icon={starred ? Trash2 : Star} label={starred ? 'Remove from watchlist' : 'Add to watchlist'} size={36}
            style={{ backgroundColor: starred ? t.down + '33' : t.muted }} onPress={run(onToggle)} />
        </View>
      )}>
      <PressableScale onPress={onPress} haptic="selection" hitSlop={0} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, height: 48, backgroundColor: t.background }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <CoinBadge asset={m.asset} size={24} />
          <View style={{ flexShrink: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text numberOfLines={1} style={{ fontWeight: '700', fontSize: 14 }}>{m.asset.toUpperCase()}</Text>
              {hasAlert && <AlarmClock size={11} color={t.mutedForeground} />}
              {starred && <Star size={11} color="#F5B301" fill="#F5B301" />}
            </View>
            <Text variant="caption" muted numberOfLines={1} style={{ fontSize: 10 }}>{venueLabel(m.venue)}</Text>
          </View>
        </View>
        <View style={{ width: COL.price, alignItems: 'flex-end' }}><RollingNumber value={price} size={13.5} /></View>
        <Text variant="small" numberOfLines={1} style={{ width: COL.vol, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{fmtCompact(vol)}</Text>
        <Text variant="small" numberOfLines={1} color={pct == null ? t.mutedForeground : pct >= 0 ? t.up : t.down} style={{ width: COL.pct, textAlign: 'right', fontWeight: '700', fontVariant: ['tabular-nums'] }}>{pct == null ? '—' : fmtPct(pct)}</Text>
      </PressableScale>
    </ReanimatedSwipeable>
  );
});
