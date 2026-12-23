import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, Easing, FadeIn, FadeOut, interpolate, useAnimatedReaction, useAnimatedStyle,
  useReducedMotion, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { byId, MARKETS, TIMEFRAMES, venueLabel, type Market } from '@/lib/markets';
import { useShallow } from 'zustand/react/shallow';
import { useApp } from '@/store/useApp';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { CoinBadge, Text } from '@/ui';

// Tuning knobs
const STEP = 36; // px of finger travel per ticker
const OFFSETS = [0, 42, 66, 84]; // distance of the 1st, 2nd, 3rd neighbour from the selected row
const CARD_W = 190;
const CARD_H = 196;
const CARD_BOTTOM = 270; // how far above the bottom bar the wheel floats
const ROW_H = 46;
const NEAR = 5; // only rows this close to the selection are mounted
const EASE = Easing.bezier(0.23, 1, 0.32, 1);

// Runs on the UI thread too (reaction and gesture callbacks), so it must be a worklet.
const wrap = (i: number, n: number) => {
  'worklet';
  return ((i % n) + n) % n;
};

// Signed distance of row i from the selected slot on a looping wheel.
const signedDist = (i: number, at: number, n: number) => {
  'worklet';
  const d = wrap(i - at, n);
  return d > n / 2 ? d - n : d;
};

const Row = memo(function Row({ m, i, n, pos }: { m: Market; i: number; n: number; pos: SharedValue<number> }) {
  const row = useAnimatedStyle(() => {
    const d = signedDist(i, pos.get(), n); // pos must be read here, or the row never updates
    const a = Math.min(Math.abs(d), 4);
    const k = Math.min(Math.floor(a), 3);
    const y = Math.sign(d) * (OFFSETS[k] + (OFFSETS[k + 1] - OFFSETS[k]) * (a - k));
    return {
      opacity: interpolate(a, [0, 1, 2, 3, 3.5], [1, 0.6, 0.35, 0.15, 0], 'clamp'),
      transform: [{ translateY: y }, { scale: interpolate(a, [0, 1, 2, 3], [1, 0.76, 0.62, 0.54], 'clamp') }],
    };
  });

  const detail = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(signedDist(i, pos.get(), n)), [0, 0.5], [1, 0], 'clamp'),
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: 16,
          right: 6,
          top: (CARD_H - ROW_H) / 2,
          height: ROW_H,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          transformOrigin: 'left center',
        },
        row,
      ]}
    >
      <CoinBadge asset={m.asset} size={30} />
      <View>
        <Text allowFontScaling={false} style={{ fontWeight: '800', fontSize: 23, lineHeight: 27 }}>
          {m.asset.toUpperCase()}
          <Text allowFontScaling={false} muted style={{ fontSize: 15 }}>/{m.quote}</Text>
        </Text>
        <Animated.View style={detail}>
          <Text allowFontScaling={false} muted style={{ fontSize: 13 }}>{venueLabel(m.venue)}</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
});

/** Ticker pill in the bottom bar. Tap = search. Press and slide up/down = looping ticker wheel; release picks. */
export function TickerPill() {
  const t = useTheme();
  const r = useRouter();
  const reduced = useReducedMotion();
  const { marketId, tf, watchlist, setMarket } = useApp(useShallow((s) => ({ marketId: s.marketId, tf: s.tf, watchlist: s.watchlist, setMarket: s.setMarket })));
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
    <View style={{ alignItems: 'center', alignSelf: 'stretch' }}>
      {open && (
        <Animated.View pointerEvents="none" entering={FadeIn.duration(140).easing(EASE)} exiting={FadeOut.duration(200)}
          style={{ position: 'absolute', bottom: CARD_BOTTOM }}>
          <View style={{ width: CARD_W, height: CARD_H, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: t.muted, opacity: 0.96, elevation: 12, shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
          {/* highlight band behind the selected ticker */}
          <View style={{ position: 'absolute', left: 6, right: 6, top: (CARD_H - ROW_H - 4) / 2, height: ROW_H + 4, borderRadius: radius.md, backgroundColor: t.border, opacity: 0.6 }} />
          {items.map((x, i) => {
            const gap = Math.abs(i - preview);
            return Math.min(gap, n - gap) <= NEAR ? <Row key={x.id} m={x} i={i} n={n} pos={pos} /> : null;
          })}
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
          style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingLeft: 6, paddingRight: 8, borderRadius: radius.full, backgroundColor: t.muted, alignSelf: 'stretch' }, press]}>
          <CoinBadge asset={m.asset} size={28} />
          <View style={{ flex: 1 }}>
            <Text variant="small" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ fontWeight: '700' }}>{m.asset.toUpperCase()}/{m.quote}</Text>
            <Text variant="caption" muted numberOfLines={1} maxFontSizeMultiplier={1.15}>{tfLabel} · {venueLabel(m.venue)}</Text>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
