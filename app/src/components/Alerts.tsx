import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { fmtPrice } from '@/lib/format';
import { useLive, useLiveScopes } from '@/lib/live';
import { byId } from '@/lib/markets';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { PressableScale, Text } from '@/ui';

type Toast = { id: number; text: string; undo?: () => void };
export const useToast = create<{ toast: Toast | null; show: (text: string, undo?: () => void) => void; hide: () => void }>((set) => ({
  toast: null,
  show: (text, undo) => set({ toast: { id: Date.now(), text, undo } }),
  hide: () => set({ toast: null }),
}));

/** Mounted once at the root: watches live prices for alerts and renders the toast. */
export function AlertHost() {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const alerts = useApp((s) => s.alerts);
  const removeAlert = useApp((s) => s.removeAlert);
  const ticks = useLive((s) => s.ticks);
  const { toast, show, hide } = useToast();
  useLiveScopes([...new Set(alerts.map((a) => byId(a.marketId).scope))]);

  useEffect(() => {
    for (const a of alerts) {
      const m = byId(a.marketId);
      const c = ticks[m.scope]?.c;
      if (c == null || (a.above ? c < a.price : c > a.price)) continue;
      removeAlert(a.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      show(`${m.asset.toUpperCase()} crossed ${fmtPrice(a.price)}`);
    }
  }, [ticks, alerts, removeAlert, show]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(hide, 4000);
    return () => clearTimeout(id);
  }, [toast, hide]);

  if (!toast) return null;
  return (
    <Animated.View key={toast.id} entering={FadeInUp.duration(220).easing(Easing.bezier(0.23, 1, 0.32, 1))} exiting={FadeOutUp.duration(160)}
      accessibilityLiveRegion="polite"
      style={{ position: 'absolute', top: ins.top + 8, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, elevation: 10 }}>
      <Text style={{ fontWeight: '600' }}>{toast.text}</Text>
      {toast.undo && (
        <PressableScale onPress={() => { toast.undo?.(); hide(); }}><Text style={{ fontWeight: '700' }} color={t.accent}>Undo</Text></PressableScale>
      )}
    </Animated.View>
  );
}
