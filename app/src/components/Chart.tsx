import * as Haptics from 'expo-haptics';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  GestureDetector, useExclusiveGestures, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDecay } from 'react-native-reanimated';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { Bar } from '@/lib/api';
import { fmtDateTime, fmtPrice, fmtTime, niceTicks } from '@/lib/format';
import { useTheme } from '@/theme/useTheme';

const AXIS_W = 58;
const TIME_H = 22;
const PAD_BARS = 5; // empty slots right of the latest candle
const MIN_CNT = 20;
const MAX_CNT = 300;
const BLUE = '#3B82F6';

type Props = {
  bars: Bar[];
  tf: number;
  width: number;
  height: number;
  compact?: boolean;
  initialCount?: number;
  sma?: (number | null)[];
  ema?: (number | null)[];
  showVolume?: boolean;
  hlines?: number[];
  tool?: 'cursor' | 'hline';
  onPlaceLine?: (price: number) => void;
  onCrosshair?: (b: Bar | null) => void;
};

function ChartImpl({ bars, tf, width, height, compact, initialCount, sma, ema, showVolume = true, hlines = [], tool = 'cursor', onPlaceLine, onCrosshair }: Props) {
  const t = useTheme();
  const n = bars.length;
  const axisW = compact ? 0 : AXIS_W;
  const timeH = compact ? 0 : TIME_H;
  const plotW = Math.max(10, width - axisW);
  const plotH = Math.max(10, height - timeH);

  /* ---- view window: integers live in React state, floats live on the UI thread ---- */
  const startCnt = initialCount ?? (compact ? 60 : 90);
  const [view, setView] = useState({ off: -PAD_BARS + 2, cnt: startCnt });
  const offF = useSharedValue(-PAD_BARS + 2);
  const cntF = useSharedValue(startCnt);
  const nSV = useSharedValue(n);
  const plotWSV = useSharedValue(plotW);
  const pStart = useSharedValue(0);
  const cStart = useSharedValue(0);
  const crossOn = useSharedValue(0);
  const crossX = useSharedValue(0);
  const [crossSlot, setCrossSlot] = useState(-1);

  useEffect(() => { nSV.set(n); }, [n, nSV]);
  useEffect(() => { plotWSV.set(plotW); }, [plotW, plotWSV]);

  // Only crossing a whole bar re-renders React; sub-bar motion is a transform on the UI thread.
  useAnimatedReaction(
    () => Math.round(offF.get()) * 1000 + Math.round(cntF.get()),
    (k, prev) => { if (k !== prev) scheduleOnRN(setView, { off: Math.round(offF.get()), cnt: Math.round(cntF.get()) }); },
    [],
  );
  useAnimatedReaction(
    () => (crossOn.get() ? Math.floor(crossX.get() / (plotWSV.get() / cntF.get())) : -1),
    (k, prev) => {
      if (k === prev) return;
      scheduleOnRN(setCrossSlot, k);
      if (k >= 0) scheduleOnRN(Haptics.selectionAsync);
    },
    [],
  );

  const placeAt = useCallback((y: number) => {
    onPlaceLine?.(yToPrice(y));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onPlaceLine]); // yToPrice read through ref below
  const geomRef = useMemo(() => ({ yToPrice: (_y: number): number => 0 }), []);
  const yToPrice = (y: number) => geomRef.yToPrice(y);

  const pan = usePanGesture({
    minDistance: 4,
    onActivate: () => { cancelAnimation(offF); pStart.set(offF.get()); },
    onUpdate: (e) => {
      const barW = plotWSV.get() / cntF.get();
      offF.set(Math.max(-PAD_BARS, Math.min(nSV.get() - MIN_CNT, pStart.get() + e.translationX / barW)));
    },
    onDeactivate: (e) => {
      const barW = plotWSV.get() / cntF.get();
      offF.set(withDecay({ velocity: e.velocityX / barW, clamp: [-PAD_BARS, nSV.get() - MIN_CNT] }));
    },
  });
  const crosshair = usePanGesture({
    activateAfterLongPress: 220,
    onActivate: (e) => { crossX.set(e.x); crossOn.set(1); },
    onUpdate: (e) => { crossX.set(Math.max(0, Math.min(plotWSV.get() - 1, e.x))); },
    onDeactivate: () => { crossOn.set(0); },
  });
  const pinch = usePinchGesture({
    onActivate: () => { cStart.set(cntF.get()); },
    onUpdate: (e) => { cntF.set(Math.max(MIN_CNT, Math.min(MAX_CNT, cStart.get() / e.scale))); },
  });
  const tap = useTapGesture({ enabled: tool === 'hline', onActivate: (e) => { scheduleOnRN(placeAt, e.y); } });
  const scroll = useExclusiveGestures(crosshair, pan);
  const gesture = useSimultaneousGestures(pinch, scroll, tap);

  const shift = useAnimatedStyle(() => {
    const barW = plotWSV.get() / cntF.get();
    return { transform: [{ translateX: (offF.get() - Math.round(offF.get())) * barW }] };
  });

  /* ---- geometry ---- */
  const { off, cnt } = view;
  const barW = plotW / cnt;
  const hi = n - 1 - off;
  const lo = hi - (cnt - 1);
  const idxOf = (k: number) => hi - (cnt - 1 - k);

  const g = useMemo(() => {
    let min = Infinity, max = -Infinity;
    for (let i = Math.max(0, lo); i <= Math.min(n - 1, hi); i++) {
      min = Math.min(min, bars[i].l); max = Math.max(max, bars[i].h);
      for (const arr of [sma, ema]) { const v = arr?.[i]; if (v != null) { min = Math.min(min, v); max = Math.max(max, v); } }
    }
    if (!isFinite(min)) { min = 0; max = 1; }
    const pad = (max - min) * 0.08 || 1;
    min -= pad; max += pad;
    const padB = showVolume ? plotH * 0.2 : 8;
    const top = 6;
    const h = plotH - top - padB;
    const y = (p: number) => top + (1 - (p - min) / (max - min)) * h;
    let maxV = 0;
    for (let i = Math.max(0, lo); i <= Math.min(n - 1, hi); i++) maxV = Math.max(maxV, bars[i].v);
    const ox = barW; // svg is 2 bars wider than the plot so the shift never reveals a gap
    let uw = '', ub = '', dw = '', db = '', uv = '', dv = '', smaP = '', emaP = '';
    const bw = Math.max(1, barW * 0.68);
    for (let k = -1; k <= cnt; k++) {
      const i = idxOf(k);
      if (i < 0 || i >= n) continue;
      const b = bars[i];
      const x = ox + (k + 0.5) * barW;
      const up = b.c >= b.o;
      const yo = y(b.o), yc = y(b.c);
      const wick = `M${x.toFixed(1)} ${y(b.h).toFixed(1)}V${y(b.l).toFixed(1)}`;
      const body = `M${(x - bw / 2).toFixed(1)} ${Math.min(yo, yc).toFixed(1)}h${bw.toFixed(1)}v${Math.max(1, Math.abs(yc - yo)).toFixed(1)}h${(-bw).toFixed(1)}Z`;
      if (up) { uw += wick; ub += body; } else { dw += wick; db += body; }
      if (showVolume && maxV > 0) {
        const vh = (b.v / maxV) * plotH * 0.16 + 1;
        const vr = `M${(x - bw / 2).toFixed(1)} ${(plotH - vh).toFixed(1)}h${bw.toFixed(1)}v${vh.toFixed(1)}h${(-bw).toFixed(1)}Z`;
        if (up) uv += vr; else dv += vr;
      }
      const sv = sma?.[i]; if (sv != null) smaP += `${smaP ? 'L' : 'M'}${x.toFixed(1)} ${y(sv).toFixed(1)}`;
      const ev = ema?.[i]; if (ev != null) emaP += `${emaP ? 'L' : 'M'}${x.toFixed(1)} ${y(ev).toFixed(1)}`;
    }
    return { min, max, y, ox, uw, ub, dw, db, uv, dv, smaP, emaP };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bars, view, plotW, plotH, showVolume, sma, ema]);
  geomRef.yToPrice = (y: number) => {
    const top = 6, padB = showVolume ? plotH * 0.2 : 8, h = plotH - top - padB;
    return g.min + (1 - (y - top) / h) * (g.max - g.min);
  };

  const ticks = useMemo(() => niceTicks(g.min, g.max, compact ? 3 : 6), [g.min, g.max, compact]);
  const timeEvery = Math.max(1, Math.round(cnt / 4));
  const last = bars[n - 1];
  const lastUp = last ? last.c >= last.o : true;
  const lastColor = lastUp ? t.up : t.down;
  const cross = crossSlot >= 0 && idxOf(crossSlot) >= 0 && idxOf(crossSlot) < n ? bars[idxOf(crossSlot)] : null;

  useEffect(() => { onCrosshair?.(cross); }, [cross]); // eslint-disable-line react-hooks/exhaustive-deps

  const clampY = (y: number) => Math.max(8, Math.min(plotH - 8, y));
  const tag = (y: number, text: string, bg: string) => (
    <G key={text + y}>
      <Rect x={plotW + 1} y={y - 9} width={axisW - 2} height={18} rx={4} fill={bg} />
      <SvgText x={plotW + axisW / 2} y={y + 4} fontSize={10.5} fontWeight="700" fill="#fff" textAnchor="middle">{text}</SvgText>
    </G>
  );

  const body = (
    <View style={{ width, height }}>
      <View style={{ width: plotW, height }}>
        <View style={{ width: plotW, height, overflow: 'hidden' }}>
          <Animated.View style={[{ width: plotW, height }, shift]}>
            <Svg width={plotW + 2 * barW} height={height} style={{ position: 'absolute', left: -barW }}>
              {ticks.map((p) => <Line key={p} x1={0} x2={plotW + 2 * barW} y1={g.y(p)} y2={g.y(p)} stroke={t.grid} strokeWidth={1} />)}
              {!compact && Array.from({ length: cnt + 2 }, (_, j) => j - 1).filter((k) => idxOf(k) >= 0 && idxOf(k) < n && (n - 1 - idxOf(k)) % timeEvery === 0).map((k) => (
                <G key={k}>
                  <Line x1={g.ox + (k + 0.5) * barW} x2={g.ox + (k + 0.5) * barW} y1={0} y2={plotH} stroke={t.grid} strokeWidth={1} />
                  <SvgText x={g.ox + (k + 0.5) * barW} y={plotH + 15} fontSize={10.5} fill={t.mutedForeground} textAnchor="middle">{fmtTime(bars[idxOf(k)].ts, tf)}</SvgText>
                </G>
              ))}
              <Path d={g.uv} fill={t.up + '55'} />
              <Path d={g.dv} fill={t.down + '55'} />
              <Path d={g.uw} stroke={t.up} strokeWidth={1} />
              <Path d={g.dw} stroke={t.down} strokeWidth={1} />
              <Path d={g.ub} fill={t.up} />
              <Path d={g.db} fill={t.down} />
              {!!g.smaP && <Path d={g.smaP} stroke="#F59E0B" strokeWidth={1.5} fill="none" />}
              {!!g.emaP && <Path d={g.emaP} stroke="#8B5CF6" strokeWidth={1.5} fill="none" />}
            </Svg>
          </Animated.View>
        </View>
        {/* static overlay: axis, last price, drawings, crosshair */}
        <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
          {!compact && ticks.map((p) => <SvgText key={p} x={plotW + axisW / 2} y={g.y(p) + 4} fontSize={10.5} fill={t.mutedForeground} textAnchor="middle">{fmtPrice(p)}</SvgText>)}
          {last && g.y(last.c) > 0 && g.y(last.c) < plotH && (
            <>
              <Line x1={0} x2={plotW} y1={g.y(last.c)} y2={g.y(last.c)} stroke={lastColor} strokeWidth={1} strokeDasharray="3,4" opacity={0.7} />
              {!compact && tag(g.y(last.c), fmtPrice(last.c), lastColor)}
            </>
          )}
          {hlines.map((p, i) => g.y(p) > 0 && g.y(p) < plotH && (
            <G key={i}>
              <Line x1={0} x2={plotW} y1={g.y(p)} y2={g.y(p)} stroke={BLUE} strokeWidth={1.2} />
              {!compact && tag(g.y(p), fmtPrice(p), BLUE)}
            </G>
          ))}
          {cross && (
            <>
              <Line x1={(crossSlot + 0.5) * barW} x2={(crossSlot + 0.5) * barW} y1={0} y2={plotH} stroke={t.mutedForeground} strokeWidth={1} strokeDasharray="4,4" />
              <Line x1={0} x2={plotW} y1={clampY(g.y(cross.c))} y2={clampY(g.y(cross.c))} stroke={t.mutedForeground} strokeWidth={1} strokeDasharray="4,4" />
              {tag(clampY(g.y(cross.c)), fmtPrice(cross.c), t.primary)}
              <G>
                <Rect x={Math.max(0, Math.min(plotW - 92, (crossSlot + 0.5) * barW - 46))} y={plotH + 2} width={92} height={18} rx={4} fill={t.primary} />
                <SvgText x={Math.max(46, Math.min(plotW - 46, (crossSlot + 0.5) * barW))} y={plotH + 15} fontSize={10} fontWeight="700" fill={t.primaryForeground} textAnchor="middle">{fmtDateTime(cross.ts)}</SvgText>
              </G>
            </>
          )}
        </Svg>
      </View>
    </View>
  );

  return compact ? body : <GestureDetector gesture={gesture}>{body}</GestureDetector>;
}

export const Chart = memo(ChartImpl);
