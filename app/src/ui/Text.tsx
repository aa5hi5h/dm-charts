import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/useTheme';

type Variant = 'title' | 'h2' | 'body' | 'small' | 'caption' | 'num';
const V: Record<Variant, TextStyle> = {
  title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.4 },
  h2: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 15 },
  small: { fontSize: 13 },
  caption: { fontSize: 11.5, letterSpacing: 0.2 },
  num: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
};

export function Text({ variant = 'body', muted, color, style, ...p }: TextProps & { variant?: Variant; muted?: boolean; color?: string }) {
  const t = useTheme();
  return <RNText {...p} style={[{ color: color ?? (muted ? t.mutedForeground : t.foreground) }, V[variant], style]} />;
}
