import { Magnet, Ruler as RulerIcon, X } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { fmtCompact, fmtPct, fmtPrice } from '@/lib/format';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { IconButton, Text } from '@/ui';

const shadow = { shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 } as const;
export const CARD_W = 216;

export function fmtSpan(sec: number) {
  const s = Math.abs(sec), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

/** Result of a measurement: price change, %, bars, time span and volume. */
export function RulerCard({ diff, pct, bars, sec, vol, left, top }: { diff: number; pct: number; bars: number; sec: number; vol: number; left: number; top: number }) {
  const t = useTheme();
  const c = diff >= 0 ? t.up : t.down;
  const sign = diff >= 0 ? '+' : '−';
  return (
    <Animated.View pointerEvents="none" entering={FadeIn.duration(120)} exiting={FadeOut.duration(120)}
      style={[{ position: 'absolute', left, top, width: CARD_W, padding: 10, borderRadius: 12, backgroundColor: t.card, borderWidth: 1, borderColor: t.border }, shadow]}>
      <Text variant="num" color={c} style={{ fontSize: 17 }}>{sign}{fmtPrice(Math.abs(diff))}   {fmtPct(pct)}</Text>
      <Text variant="small" muted>{bars} bars · {fmtSpan(sec)} · Vol {fmtCompact(vol)}</Text>
    </Animated.View>
  );
}

/** Floating control shown while the ruler is active. */
export function RulerBar() {
  const t = useTheme();
  const { magnet, set } = useApp();
  return (
    <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOut.duration(120)}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 16, paddingRight: 6, paddingVertical: 4, borderRadius: 28, backgroundColor: t.card }, shadow]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: 8 }}>
        <RulerIcon size={18} color={t.foreground} />
        <Text style={{ fontWeight: '600' }}>Ruler</Text>
      </View>
      <IconButton icon={Magnet} label="Snap to candle prices" tone="ghost" active={magnet} onPress={() => set({ magnet: !magnet })} />
      <IconButton icon={X} label="Close ruler" tone="ghost" onPress={() => set({ tool: 'cursor' })} />
    </Animated.View>
  );
}
