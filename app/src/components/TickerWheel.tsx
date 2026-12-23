import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, Easing, FadeIn, FadeOut, interpolate, useAnimatedReaction, useAnimatedStyle,
  useReducedMotion, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { byId, MARKETS, TIMEFRAMES, venueLabel, type Market } from '@/lib/markets';
import { useApp } from '@/store/useApp';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { CoinBadge, Text } from '@/ui';

// Tuning knobs
const STEP = 40; // px of finger travel per ticker
const CENTER_GAP = 44; // distance from the selected row to its neighbours
const ROW_GAP = 28; // distance between the other rows
const CARD_W = 210;
const CARD_H = 208;
const ROW_H = 44;
const EASE = Easing.bezier(0.23, 1, 0.32, 1);

// Runs on the UI thread too (reaction and gesture callbacks), so it must be a worklet.
const wrap = (i: number, n: number) => {
  'worklet';
  return ((i % n) + n) % n;
};

function Row({ m, i, n, pos }: { m: Market; i: number; n: number; pos: SharedValue<number> }) {
  // signed distance from the selected slot on a looping wheel
  const dist = () => {
    'worklet';
    let d = (((i - pos.get()) % n) + n) % n;
    if (d > n / 2) d -= n;
    return d;
  };
  const row = useAnimatedStyle(() => {
    const d = dist();
    const a = Math.abs(d);
    const y = Math.sign(d) * (Math.min(a, 1) * CENTER_GAP + Math.max(a - 1, 0) * ROW_GAP);
    return {
      opacity: interpolate(a, [0, 1, 2, 3.2], [1, 0.55, 0.3, 0], 'clamp'),
      transform: [{ translateY: y }, { scale: interpolate(a, [0, 1, 3], [1, 0.8, 0.72], 'clamp') }],
    };
  });
  const detail = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs(dist()), [0, 0.5], [1, 0], 'clamp') }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 18, right: 8, top: (CARD_H - ROW_H) / 2, height: ROW_H, flexDirection: 'row', alignItems: 'center', gap: 10, transformOrigin: 'left center' }, row]}>
      <CoinBadge asset={m.asset} size={28} />
      <View>
        <Text style={{ fontWeight: '800', fontSize: 17 }}>{m.asset.toUpperCase()}<Text variant="small" muted>/{m.quote}</Text></Text>
        <Animated.View style={detail}><Text variant="caption" muted>{venueLabel(m.venue)}</Text></Animated.View>
      </View>
    </Animated.View>
  );
}

/** Ticker pill in the bottom bar. Tap = search. Press and slide up/down = looping ticker wheel; release picks. */
export function TickerPill() {
  const t = useTheme();
  const r = useRouter();
  const reduced = useReducedMotion();
  const { marketId, tf, watchlist, setMarket } = useApp();
  // watchlist first (in the user's order), then everything else
  const items = useMemo(() => {
    const starred = watchlist.map(byId);
    return [...new Set([...starred, ...MARKETS])];
  }, [watchlist]);
  const n = items.length;
  const current = Math.max(0, items.findIndex((x) => x.id === marketId));

  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(current);
  const pos = useSharedValue(current);
  const start = useSharedValue(0);
  const dragging = useSharedValue(false);
  const pressed = useSharedValue(0);

  const show = () => { setPreview(current); setOpen(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); };
  const pick = (i: number) => { const m = items[i]; if (m && m.id !== marketId) setMarket(m.id); };
  const search = () => r.push('/search');

  useAnimatedReaction(
    () => (dragging.get() ? wrap(Math.round(pos.get()), n) : -1),
    (k, prev) => {
      if (k < 0 || k === prev) return;
      scheduleOnRN(setPreview, k);
      if (prev != null && prev >= 0) scheduleOnRN(Haptics.selectionAsync);
    },
    [n],
  );

  const pan = usePanGesture({
    minDistance: 6,
    onBegin: () => { pressed.set(1); cancelAnimation(pos); pos.set(current); },
    onActivate: () => { start.set(current); dragging.set(true); scheduleOnRN(show); },
    onUpdate: (e) => { pos.set(start.get() - e.translationY / STEP); },
    onDeactivate: (e) => {
      const target = Math.round(pos.get());
      pos.set(withTiming(target, { duration: 140, easing: EASE }));
      if (!e.canceled) scheduleOnRN(pick, wrap(target, n));
    },
    onFinalize: () => { pressed.set(0); dragging.set(false); scheduleOnRN(setOpen, false); },
  });
  const tap = useTapGesture({
    onBegin: () => { pressed.set(1); },
    onActivate: () => { scheduleOnRN(search); },
    onFinalize: () => { pressed.set(0); },
  });
  const gesture = useExclusiveGestures(pan, tap);

  const press = useAnimatedStyle(() => ({
    transform: [{ scale: withTiming(pressed.get() && !reduced ? 0.97 : 1, { duration: 120, easing: EASE }) }],
  }));

  const m = open ? items[preview] ?? items[current] : byId(marketId);
  const tfLabel = TIMEFRAMES.find((x) => x.sec === tf)?.label ?? `${tf}s`;

  return (
    <View style={{ alignItems: 'center' }}>
      {open && (
        <Animated.View pointerEvents="none" entering={FadeIn.duration(140).easing(EASE)} exiting={FadeOut.duration(200)}
          style={{ position: 'absolute', bottom: 150 }}>
          <View style={{ width: CARD_W, height: CARD_H, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: t.muted, opacity: 0.96, elevation: 12, shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
          {items.map((x, i) => <Row key={x.id} m={x} i={i} n={n} pos={pos} />)}
          </View>
        </Animated.View>
      )}
      <GestureDetector gesture={gesture}>
        <Animated.View
          accessible accessibilityRole="adjustable"
          accessibilityLabel={`${m.name}, ${tfLabel}. Double tap to search, slide to change ticker`}
          accessibilityActions={[{ name: 'activate' }, { name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const a = e.nativeEvent.actionName;
            if (a === 'activate') search(); else pick(wrap(current + (a === 'increment' ? 1 : -1), n));
          }}
          style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingLeft: 8, paddingRight: 14, borderRadius: radius.full, backgroundColor: t.muted, width: 156 }, press]}>
          <CoinBadge asset={m.asset} size={30} />
          <View style={{ flex: 1 }}>
            <Text variant="small" numberOfLines={1} style={{ fontWeight: '700' }}>{m.asset.toUpperCase()}/{m.quote}</Text>
            <Text variant="caption" muted numberOfLines={1}>{tfLabel} · {venueLabel(m.venue)}</Text>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}