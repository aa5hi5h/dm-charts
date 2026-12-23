import { memo, useLayoutEffect, useRef, useState } from 'react';
import { View, type TextStyle } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { fmtPrice } from '@/lib/format';
import { useTheme } from '@/theme/useTheme';

type Props = { value?: number; size?: number; color?: string; weight?: TextStyle['fontWeight'] };

// One character cell. When it changes, the old digit rolls out and the new one rolls in:
// upwards if the price rose, downwards if it fell.
const Digit = memo(function Digit({ ch, dir, size, color, weight }: { ch: string; dir: number; size: number; color: string; weight: TextStyle['fontWeight'] }) {
  const t = useTheme();
  const h = Math.round(size * 1.35);
  const [s, setS] = useState({ cur: ch, prev: ch, dir });
  if (ch !== s.cur) setS({ cur: ch, prev: s.cur, dir });
  const p = useSharedValue(1);
  useLayoutEffect(() => {
    if (s.cur === s.prev) return;
    p.set(0);
    p.set(withTiming(1, { duration: 380, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
  }, [s, p]);
  const flash = s.dir > 0 ? t.up : t.down;
  const inStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - p.get()) * h * s.dir }],
    color: interpolateColor(p.get(), [0, 0.7, 1], [flash, flash, color]),
  }));
  const outStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -p.get() * h * s.dir }], opacity: 1 - p.get() }));
  const text = { fontSize: size, lineHeight: h, fontWeight: weight, fontVariant: ['tabular-nums' as const] };
  return (
    <View style={{ height: h, overflow: 'hidden' }}>
      <Animated.Text allowFontScaling={false} style={[text, inStyle]}>{s.cur}</Animated.Text>
      {s.cur !== s.prev && <Animated.Text allowFontScaling={false} style={[text, { position: 'absolute', color: flash }, outStyle]}>{s.prev}</Animated.Text>}
    </View>
  );
});

/** Animated price. Give it a `key` per market so switching markets doesn't roll. */
export function RollingNumber({ value, size = 15, color, weight = '600' }: Props) {
  const t = useTheme();
  const last = useRef(value);
  const dir = useRef(1);
  if (value != null && last.current != null && value !== last.current) dir.current = value > last.current ? 1 : -1;
  last.current = value;
  const chars = fmtPrice(value).split('');
  return (
    <View accessible accessibilityLabel={fmtPrice(value)} style={{ flexDirection: 'row' }}>
      {/* keyed from the right so cells stay stable when the number gains a digit */}
      {chars.map((c, i) => <Digit key={chars.length - i} ch={c} dir={dir.current} size={size} color={color ?? t.foreground} weight={weight} />)}
    </View>
  );
}
