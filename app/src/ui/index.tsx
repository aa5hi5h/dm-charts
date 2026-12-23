import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { COIN_COLORS } from '@/lib/markets';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export { PressableScale, Text };

/* ---------- Button (shadcn variants) ---------- */
type BtnVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'accent';
export function Button({ title, onPress, variant = 'default', size = 'md', icon: Icon, disabled, style }: {
  title: string; onPress?: () => void; variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; icon?: LucideIcon; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg = { default: t.primary, secondary: t.muted, outline: 'transparent', ghost: 'transparent', accent: t.accent }[variant];
  const fg = { default: t.primaryForeground, secondary: t.foreground, outline: t.foreground, ghost: t.foreground, accent: '#06241F' }[variant];
  const h = { sm: 34, md: 44, lg: 52 }[size];
  return (
    <PressableScale onPress={onPress} disabled={disabled} haptic="light" style={[{ height: h, paddingHorizontal: h / 2 + 6, borderRadius: radius.full, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.45 : 1, borderWidth: variant === 'outline' ? 1 : 0, borderColor: t.border }, style]}>
      {Icon && <Icon size={size === 'sm' ? 16 : 18} color={fg} />}
      <Text variant={size === 'sm' ? 'small' : 'body'} color={fg} style={{ fontWeight: '600' }}>{title}</Text>
    </PressableScale>
  );
}

/* ---------- IconButton ---------- */
export function IconButton({ icon: Icon, onPress, size = 40, active, label, tone = 'muted', style }: {
  icon: LucideIcon; onPress?: () => void; size?: number; active?: boolean; label: string; tone?: 'muted' | 'ghost' | 'card'; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg = active ? t.primary : tone === 'muted' ? t.muted : tone === 'card' ? t.card : 'transparent';
  return (
    <PressableScale onPress={onPress} haptic="selection" accessibilityLabel={label} hitSlop={Math.max(0, (44 - size) / 2)}
      style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }, tone === 'card' && !active && styles.shadow, style]}>
      <Icon size={size * 0.48} color={active ? t.primaryForeground : t.foreground} strokeWidth={2} />
    </PressableScale>
  );
}

/* ---------- Chip (timeframes, filters) ---------- */
export function Chip({ label, selected, onPress, icon: Icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: LucideIcon }) {
  const t = useTheme();
  return (
    <PressableScale onPress={onPress} haptic="selection" style={{ height: 34, minWidth: 48, paddingHorizontal: 14, borderRadius: radius.full, backgroundColor: selected ? t.primary : t.muted, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
      {Icon && <Icon size={15} color={selected ? t.primaryForeground : t.foreground} />}
      <Text variant="small" color={selected ? t.primaryForeground : t.foreground} style={{ fontWeight: '600' }}>{label}</Text>
    </PressableScale>
  );
}

/* ---------- Badge ---------- */
export function Badge({ label, tone = 'muted' }: { label: string; tone?: 'muted' | 'accent' | 'up' | 'down' }) {
  const t = useTheme();
  const c = { muted: [t.muted, t.mutedForeground], accent: [t.accentSoft, t.accentForeground], up: [t.up + '22', t.up], down: [t.down + '22', t.down] }[tone];
  return (
    <View style={{ backgroundColor: c[0], paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full }}>
      <Text variant="caption" color={c[1]} style={{ fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

/* ---------- Input ---------- */
export function Input({ icon: Icon, right, style, ...p }: TextInputProps & { icon?: LucideIcon; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={[{ height: 48, borderRadius: radius.full, backgroundColor: t.muted, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }, style as ViewStyle]}>
      {Icon && <Icon size={19} color={t.mutedForeground} />}
      <TextInput placeholderTextColor={t.mutedForeground} autoCapitalize="none" autoCorrect={false} {...p} style={{ flex: 1, fontSize: 16, color: t.foreground, padding: 0 }} />
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.card, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: t.border }, style]}>{children}</View>;
}

export const Separator = () => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: useTheme().border }} />;

/* ---------- Coin badge: tinted circle with ticker initials ---------- */
export function CoinBadge({ asset, size = 32 }: { asset: string; size?: number }) {
  const c = COIN_COLORS[asset] ?? '#64748B';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}>
      <Text color="#fff" style={{ fontSize: size * 0.34, fontWeight: '800' }}>{asset.slice(0, asset.length > 3 ? 3 : 2).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
});
