import { Star } from 'lucide-react-native';
import { memo } from 'react';
import { View } from 'react-native';
import { fmtPct, fmtPrice } from '@/lib/format';
import { venueLabel, type Market } from '@/lib/markets';
import { useTheme } from '@/theme/useTheme';
import { Badge, CoinBadge, PressableScale, Text } from '@/ui';

type Props = { m: Market; price?: number; pct?: number; starred?: boolean; onPress: () => void; onStar?: () => void };

export const MarketRow = memo(function MarketRow({ m, price, pct, starred, onPress, onStar }: Props) {
  const t = useTheme();
  return (
    <PressableScale onPress={onPress} haptic="selection" hitSlop={0} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 11, gap: 12 }}>
      <CoinBadge asset={m.asset} size={36} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
          <Text variant="body" style={{ fontWeight: '700' }}>{m.asset.toUpperCase()}</Text>
          <Text variant="small" muted>/{m.quote}</Text>
        </View>
        <Text variant="caption" muted numberOfLines={1}>{m.name} · {venueLabel(m.venue)}</Text>
      </View>
      {price != null && (
        <View style={{ alignItems: 'flex-end', minWidth: 84 }}>
          <Text variant="num">{fmtPrice(price)}</Text>
          {pct != null && <Text variant="caption" color={pct >= 0 ? t.up : t.down} style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>{fmtPct(pct)}</Text>}
        </View>
      )}
      {!m.verified && price == null && <Badge label="beta" />}
      {onStar && (
        <PressableScale onPress={onStar} haptic="light" hitSlop={12} accessibilityLabel="Toggle watchlist">
          <Star size={20} color={starred ? '#F5B301' : t.mutedForeground} fill={starred ? '#F5B301' : 'transparent'} />
        </PressableScale>
      )}
    </PressableScale>
  );
});
