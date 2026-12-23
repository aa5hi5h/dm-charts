import { useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, FadeOutDown } from 'react-native-reanimated';
import { TIMEFRAMES, type Tf } from '@/lib/markets';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Chip, PressableScale, Text } from '@/ui';

const EASE = Easing.bezier(0.23, 1, 0.32, 1);

/** Panel opened by "+": tap picks a timeframe, long-press pins or unpins it (dot = pinned). */
export function TimeframeSheet({ bottom, onClose }: { bottom: number; onClose: () => void }) {
  const t = useTheme();
  const { tf, setTf, pinnedTf, toggleTf } = useApp();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);
  const pick = (sec: number) => { setTf(sec); onClose(); };
  const groups: [string, Tf[]][] = [
    ['Minutes', TIMEFRAMES.filter((x) => x.sec < 3600)],
    ['Hours', TIMEFRAMES.filter((x) => x.sec >= 3600 && x.sec < 86400)],
    ['Days', TIMEFRAMES.filter((x) => x.sec >= 86400)],
  ];
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={{ flex: 1 }}>
        <Pressable accessibilityLabel="Close timeframes" style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <Animated.View entering={FadeInDown.duration(220).easing(EASE)} exiting={FadeOutDown.duration(150)}
        style={{ position: 'absolute', left: 8, right: 8, bottom, padding: 10, gap: 8, borderRadius: 22, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, elevation: 14, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {TIMEFRAMES.filter((x) => pinnedTf.includes(x.sec)).map((x) => <Chip key={x.sec} label={x.label} selected={x.sec === tf} onPress={() => pick(x.sec)} />)}
        </ScrollView>
        {groups.map(([name, list]) => (
          <View key={name}>
            <Text variant="caption" muted style={{ paddingHorizontal: 6 }}>{name}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {list.map((x) => (
                <View key={x.sec} style={{ width: '16.66%' }}>
                  <PressableScale onPress={() => pick(x.sec)} onLongPress={() => toggleTf(x.sec)} haptic="selection" hitSlop={0} style={{ alignItems: 'center', paddingVertical: 7 }}>
                    <Text style={{ fontWeight: x.sec === tf ? '800' : '500' }} color={x.sec === tf ? t.accent : t.foreground}>{x.label}</Text>
                    <View style={{ width: 4, height: 4, borderRadius: 2, marginTop: 3, backgroundColor: pinnedTf.includes(x.sec) ? t.mutedForeground : 'transparent' }} />
                  </PressableScale>
                </View>
              ))}
            </View>
          </View>
        ))}
        <Text variant="caption" muted style={{ textAlign: 'center' }}>Long-press to pin or unpin</Text>
      </Animated.View>
    </View>
  );
}
