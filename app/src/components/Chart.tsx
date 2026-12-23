import * as Haptics from 'expo-haptics';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  GestureDetector, useExclusiveGestures, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDecay, withTiming } from 'react-native-reanimated';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { Bar } from '@/lib/api';
import { indexToTs, tsToIndex, type Drawing, type Pt, type Shape } from '@/lib/drawings';
import { fmtDateTime, fmtPrice, fmtTime, niceTicks } from '@/lib/format';
import { profileLevels, type Profile, type Walls } from '@/lib/orderflow';
import { CARD_W, RulerCard } from '@/components/Ruler';
import { useTheme } from '@/theme/useTheme';

const AXIS_W = 58;
const TIME_H = 22;
const PAD_BARS = 5; // empty slots right of the latest candle
const MIN_CNT = 20;
const MAX_CNT = 300;
const BLUE = '#3B82F6';
const POC = '#06B6D4';
// heatmap ramp, weakest to strongest wall (size relative to the server's threshold)
const HEAT = [
  { from: 0, dark: '#7C3AED55', light: '#7C3AED40' },
  { from: 0.85, dark: '#EA580C77', light: '#F9731666' },
  { from: 1.15, dark: '#F59E0BAA', light: '#D9770699' },
  { from: 1.6, dark: '#FDE047DD', light: '#B45309CC' },
];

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
  type?: 'candles' | 'line' | 'area';
  lastPrice?: number; // real close, when `bars` are transformed (Heikin Ashi)
  hlines?: Drawing[];
  tool?: 'cursor' | 'hline' | 'trend' | 'rect' | 'ruler';
  magnet?: boolean;
  alerts?: number[];
  onPlaceLine?: (d: Drawing) => void;
  onCrosshair?: (b: Bar | null) => void;
  latestKey?: number; // bump to glide back to the newest candle
  walls?: Walls; // liquidity heatmap, drawn behind the candles
  profile?: Profile; // volume profile, drawn against the price axis
};

function ChartImpl({ bars, tf, width, height, compact, initialCount, sma, ema, showVolume = true, type = 'candles', lastPrice, hlines = [], tool = 'cursor', magnet, alerts = [], onPlaceLine, onCrosshair, latestKey = 0, walls, profile }: Props) {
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
  useEffect(() => {
    if (!latestKey) return;
    cancelAnimation(offF);
    offF.set(withTiming(-PAD_BARS + 2, { duration: 420 }));
  }, [latestKey, offF]);

  // Only crossing a whole bar re-renders React; sub-bar motion is a transform on the UI thread.
  useAnimatedReaction(
    () => Math.round(offF.get()) * 1000 + Math.round(cntF.get()),
    (k, prev) => { if (k !== prev) scheduleOnRN(setView, { off: Math.round(offF.get()), cnt: Math.round(cntF.get()) }); },
    [],
  );
  useAnimatedReaction(
    () => (crossOn.get() ? Math.floor(crossX.get() / (plotWSV.get() / Math.round(cntF.get()))) : -1),
    (k, prev) => {
      if (k === prev) return;
      scheduleOnRN(setCrossSlot, k);
      if (k >= 0) scheduleOnRN(Haptics.selectionAsync);
    },
    [],
  );

  const geomRef = useMemo(() => ({ place: (_x: number, _y: number) => {}, drag: (_a: number, _b: number, _c: number, _d: number, _e: boolean) => {} }), []);
  const placeAt = useCallback((x: number, y: number) => geomRef.place(x, y), [geomRef]);
  const [pending, setPending] = useState<Pt | null>(null); // first point of a two-tap shape
  const [ruler, setRuler] = useState<{ a: Pt; b: Pt; done: boolean } | null>(null);
  useEffect(() => {
    setPending(null); setRuler(null);
    // the ruler draws on the static layer, so rest the chart on a whole bar first
    if (tool === 'ruler') { cancelAnimation(offF); offF.set(Math.round(offF.get())); }
  }, [tool, offF]);
  const dragRuler = useCallback((x0: number, y0: number, x1: number, y1: number, done: boolean) => geomRef.drag(x0, y0, x1, y1, done), [geomRef]);

  const pan = usePanGesture({
    enabled: tool !== 'ruler',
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
    enabled: tool !== 'ruler',
    activateAfterLongPress: 220,
    // snap to a whole bar so the crosshair sits exactly on the candle centre
    onActivate: (e) => { cancelAnimation(offF); offF.set(Math.round(offF.get())); crossX.set(e.x); crossOn.set(1); },
    onUpdate: (e) => { crossX.set(Math.max(0, Math.min(plotWSV.get() - 1, e.x))); },
    onDeactivate: () => { crossOn.set(0); },
  });
  const pinch = usePinchGesture({
    onActivate: () => { cStart.set(cntF.get()); },
    onUpdate: (e) => { cntF.set(Math.max(MIN_CNT, Math.min(MAX_CNT, cStart.get() / e.scale))); },
  });
  const tap = useTapGesture({ enabled: tool !== 'cursor', maxDistance: 8, onActivate: (e) => {
    // remove the sub-bar pan offset so the point lands under the finger
    const x = e.x - (offF.get() - Math.round(offF.get())) * (plotWSV.get() / cntF.get());
    scheduleOnRN(placeAt, x, e.y);
  } });
  const measure = usePanGesture({
    enabled: tool === 'ruler',
    minDistance: 6,
    maxPointers: 1,
    onUpdate: (e) => { scheduleOnRN(dragRuler, e.x - e.translationX, e.y - e.translationY, e.x, e.y, false); },
    onDeactivate: (e) => { scheduleOnRN(dragRuler, e.x - e.translationX, e.y - e.translationY, e.x, e.y, true); },
  });
  const scroll = useExclusiveGestures(measure, crosshair, pan);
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
    let uw = '', ub = '', dw = '', db = '', uv = '', dv = '', smaP = '', emaP = '', lineP = '', x0 = 0, x1 = 0;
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
      if (type !== 'candles') {
        if (!lineP) x0 = x;
        x1 = x;
        lineP += `${lineP ? 'L' : 'M'}${x.toFixed(1)} ${yc.toFixed(1)}`;
      } else if (up) { uw += wick; ub += body; } else { dw += wick; db += body; }
      if (showVolume && maxV > 0) {
        const vh = (b.v / maxV) * plotH * 0.16 + 1;
        const vr = `M${(x - bw / 2).toFixed(1)} ${(plotH - vh).toFixed(1)}h${bw.toFixed(1)}v${vh.toFixed(1)}h${(-bw).toFixed(1)}Z`;
        if (up) uv += vr; else dv += vr;
      }
      const sv = sma?.[i]; if (sv != null) smaP += `${smaP ? 'L' : 'M'}${x.toFixed(1)} ${y(sv).toFixed(1)}`;
      const ev = ema?.[i]; if (ev != null) emaP += `${emaP ? 'L' : 'M'}${x.toFixed(1)} ${y(ev).toFixed(1)}`;
    }
    const areaP = type === 'area' && lineP ? `${lineP}L${x1.toFixed(1)} ${plotH}L${x0.toFixed(1)} ${plotH}Z` : '';
    return { lineP, areaP, min, max, y, ox, uw, ub, dw, db, uv, dv, smaP, emaP };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bars, view, plotW, plotH, showVolume, sma, ema, type]);
  /* ---- order-flow layers ---- */
  // Walls are anchored to time and price, so they pan and zoom with the candles.
  const heat = useMemo(() => {
    const paths = HEAT.map(() => '');
    if (!walls || !n) return paths;
    const left = 0, right = (cnt + 2) * barW;
    // left edge of the candle that starts at `ts`, clipped to just past the latest candle
    const xAt = (ts: number) => g.ox + (Math.min(n, tsToIndex(bars, ts, tf)) - lo) * barW;
    for (const s of walls.segs) {
      const yTop = g.y(s.price + s.rowH / 2), yBot = g.y(s.price - s.rowH / 2);
      if (yBot < 0 || yTop > plotH) continue;
      if (xAt(walls.t0 + s.c0 * walls.colMs) > right || xAt(walls.t0 + (s.c1 + 1) * walls.colMs) < left) continue;
      const h = Math.max(1.5, yBot - yTop);
      const level = (size: number) => HEAT.reduce((best, c, i) => (size / s.thr >= c.from ? i : best), 0);
      // neighbouring columns of equal strength merge into one rectangle
      for (let a = 0; a < s.sizes.length; ) {
        const lv = level(s.sizes[a]);
        let b = a + 1;
        while (b < s.sizes.length && level(s.sizes[b]) === lv) b++;
        const x0 = Math.max(left, xAt(walls.t0 + (s.c0 + a) * walls.colMs));
        const x1 = Math.min(right, xAt(walls.t0 + (s.c0 + b) * walls.colMs));
        if (x1 > x0) paths[lv] += `M${x0.toFixed(1)} ${yTop.toFixed(1)}h${(x1 - x0).toFixed(1)}v${h.toFixed(1)}h${(x0 - x1).toFixed(1)}Z`;
        a = b;
      }
    }
    return paths;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walls, g, bars, tf]);

  const levels = useMemo(() => (profile ? profileLevels(profile) : null), [profile]);
  // Rows are re-binned to at least 3px so they stay legible at any price scale.
  const vp = useMemo(() => {
    if (!profile?.rows.length || !levels || compact) return null;
    const pxPerRow = Math.abs(g.y(0) - g.y(profile.row));
    if (!(pxPerRow > 0)) return null;
    const step = profile.row * Math.max(1, Math.ceil(3 / pxPerRow));
    const bins = new Map<number, { buy: number; sell: number }>();
    for (const r of profile.rows) {
      const key = Math.floor((r.price + profile.row / 2) / step);
      const cur = bins.get(key);
      if (cur) { cur.buy += r.buy; cur.sell += r.sell; } else bins.set(key, { buy: r.buy, sell: r.sell });
    }
    const max = Math.max(...[...bins.values()].map((v) => v.buy + v.sell));
    const maxW = plotW * 0.3;
    const out = { buy: '', sell: '', buyVA: '', sellVA: '' };
    const rect = (x: number, y: number, w: number, h: number) => `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`;
    for (const [key, v] of bins) {
      const yTop = g.y((key + 1) * step), yBot = g.y(key * step);
      if (yBot < 0 || yTop > plotH || !(max > 0)) continue;
      const h = Math.max(1, yBot - yTop - 1);
      const wb = (v.buy / max) * maxW, ws = (v.sell / max) * maxW;
      const mid = (key + 0.5) * step;
      const inVA = mid >= levels.val && mid <= levels.vah;
      const sell = rect(plotW - ws, yTop, ws, h), buy = rect(plotW - ws - wb, yTop, wb, h);
      if (inVA) { out.sellVA += sell; out.buyVA += buy; } else { out.sell += sell; out.buy += buy; }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, levels, g, plotW, plotH, compact]);

  // screen point -> (candle time, price); magnet snaps to the nearest O/H/L/C
  const toPt = (x: number, y: number): Pt => {
    const top = 6, padB = showVolume ? plotH * 0.2 : 8, h = plotH - top - padB;
    let p = g.min + (1 - (y - top) / h) * (g.max - g.min);
    const i = Math.round(lo + Math.min(x, plotW) / barW - 0.5);
    const b = bars[i];
    if (magnet && b) p = [b.o, b.h, b.l, b.c].reduce((best, v) => (Math.abs(v - p) < Math.abs(best - p) ? v : best));
    return { ts: indexToTs(bars, i, tf), p };
  };
  geomRef.drag = (x0, y0, x1, y1, done) => { if (n && x0 <= plotW) setRuler({ a: toPt(x0, y0), b: toPt(x1, y1), done }); };
  geomRef.place = (x: number, y: number) => {
    if (!n || x > plotW) return;
    const top = 6, padB = showVolume ? plotH * 0.2 : 8, h = plotH - top - padB;
    const p = g.min + (1 - (y - top) / h) * (g.max - g.min);
    if (tool === 'ruler') {
      const pt = toPt(x, y);
      setRuler((r) => (r && !r.done ? { a: r.a, b: pt, done: true } : { a: pt, b: pt, done: false }));
      Haptics.selectionAsync();
      return;
    }
    if (tool === 'hline') return onPlaceLine?.(p);
    if (tool !== 'trend' && tool !== 'rect') return;
    const pt = { ts: indexToTs(bars, Math.round(lo + x / barW - 0.5), tf), p }; // time snaps to a candle
    if (!pending) { setPending(pt); Haptics.selectionAsync(); return; }
    setPending(null);
    onPlaceLine?.({ kind: tool, a: pending, b: pt });
  };
  const px = (pt: Pt) => g.ox + (tsToIndex(bars, pt.ts, tf) - lo + 0.5) * barW;
  let m = null;
  if (ruler && n) {
    const ia = Math.round(tsToIndex(bars, ruler.a.ts, tf)), ib = Math.round(tsToIndex(bars, ruler.b.ts, tf));
    const x0 = (ia - lo + 0.5) * barW, x1 = (ib - lo + 0.5) * barW, y0 = g.y(ruler.a.p), y1 = g.y(ruler.b.p);
    const diff = ruler.b.p - ruler.a.p;
    const vol = bars.slice(Math.max(0, Math.min(ia, ib)), Math.max(0, Math.max(ia, ib)) + 1).reduce((s, b) => s + b.v, 0);
    const above = Math.min(y0, y1) - 70;
    m = {
      x0, x1, y0, y1, diff, pct: (diff / ruler.a.p) * 100, bars: ib - ia, sec: (ib - ia) * tf, vol, color: diff >= 0 ? t.up : t.down,
      left: Math.max(4, Math.min(plotW - CARD_W - 4, (x0 + x1) / 2 - CARD_W / 2)),
      top: above >= 4 ? above : Math.min(plotH - 66, Math.max(y0, y1) + 10),
    };
  }
  const shapes = n ? hlines.filter((d): d is Shape => typeof d !== 'number') : [];
  const priceLines = hlines.filter((d): d is number => typeof d === 'number');

  const ticks = useMemo(() => niceTicks(g.min, g.max, compact ? 3 : 6), [g.min, g.max, compact]);
  const timeEvery = Math.max(1, Math.round(cnt / 4));
  const last = bars[n - 1];
  const lastUp = last ? last.c >= last.o : true;
  const lastC = lastPrice ?? last?.c ?? 0;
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
    <View style={{ width, height }} accessible accessibilityLabel={last ? `Price chart, last ${fmtPrice(lastC)}, ${lastUp ? 'up' : 'down'} on the latest candle` : 'Price chart'}>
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
              {heat.map((d, i) => !!d && <Path key={i} d={d} fill={t.isDark ? HEAT[i].dark : HEAT[i].light} />)}
              <Path d={g.uv} fill={t.up + '55'} />
              <Path d={g.dv} fill={t.down + '55'} />
              <Path d={g.uw} stroke={t.up} strokeWidth={1} />
              <Path d={g.dw} stroke={t.down} strokeWidth={1} />
              {!!g.areaP && <Path d={g.areaP} fill={t.accent + '26'} />}
              {!!g.lineP && <Path d={g.lineP} stroke={t.accent} strokeWidth={1.8} fill="none" />}
              <Path d={g.ub} fill={t.up} />
              <Path d={g.db} fill={t.down} />
              {!!g.smaP && <Path d={g.smaP} stroke="#F59E0B" strokeWidth={1.5} fill="none" />}
              {!!g.emaP && <Path d={g.emaP} stroke="#8B5CF6" strokeWidth={1.5} fill="none" />}
              {shapes.map((d, i) => d.kind === 'trend'
                ? <Line key={i} x1={px(d.a)} y1={g.y(d.a.p)} x2={px(d.b)} y2={g.y(d.b.p)} stroke={BLUE} strokeWidth={1.6} />
                : <Rect key={i} x={Math.min(px(d.a), px(d.b))} y={Math.min(g.y(d.a.p), g.y(d.b.p))} width={Math.abs(px(d.b) - px(d.a))} height={Math.abs(g.y(d.b.p) - g.y(d.a.p))} stroke={BLUE} strokeWidth={1.2} fill={BLUE + '22'} />)}
              {pending && n > 0 && <Rect x={px(pending) - 4} y={g.y(pending.p) - 4} width={8} height={8} rx={4} fill={BLUE} />}
            </Svg>
          </Animated.View>
        </View>
        {/* static overlay: axis, last price, drawings, crosshair */}
        <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
          {vp && levels && (
            <>
              <Path d={vp.buy} fill={t.up + '30'} />
              <Path d={vp.sell} fill={t.down + '30'} />
              <Path d={vp.buyVA} fill={t.up + '66'} />
              <Path d={vp.sellVA} fill={t.down + '66'} />
              {([['VAH', levels.vah], ['POC', levels.poc + (profile?.row ?? 0) / 2], ['VAL', levels.val]] as const).map(([name, p]) => g.y(p) > 8 && g.y(p) < plotH && (
                <G key={name}>
                  <Line x1={0} x2={plotW} y1={g.y(p)} y2={g.y(p)} stroke={POC} strokeWidth={name === 'POC' ? 1.2 : 0.8} strokeDasharray={name === 'POC' ? undefined : '2,4'} />
                  <SvgText x={4} y={g.y(p) - 3} fontSize={9.5} fontWeight="700" fill={POC}>{name} {fmtPrice(p)}</SvgText>
                </G>
              ))}
            </>
          )}
          {!compact && ticks.map((p) => <SvgText key={p} x={plotW + axisW / 2} y={g.y(p) + 4} fontSize={10.5} fill={t.mutedForeground} textAnchor="middle">{fmtPrice(p)}</SvgText>)}
          {last && g.y(lastC) > 0 && g.y(lastC) < plotH && (
            <>
              <Line x1={0} x2={plotW} y1={g.y(lastC)} y2={g.y(lastC)} stroke={lastColor} strokeWidth={1} strokeDasharray="3,4" opacity={0.7} />
              {!compact && tag(g.y(lastC), fmtPrice(lastC), lastColor)}
            </>
          )}
          {priceLines.map((p, i) => g.y(p) > 0 && g.y(p) < plotH && (
            <G key={i}>
              <Line x1={0} x2={plotW} y1={g.y(p)} y2={g.y(p)} stroke={BLUE} strokeWidth={1.2} />
              {!compact && tag(g.y(p), fmtPrice(p), BLUE)}
            </G>
          ))}
          {alerts.map((p, i) => g.y(p) > 0 && g.y(p) < plotH && (
            <G key={`a${i}`}>
              <Line x1={0} x2={plotW} y1={g.y(p)} y2={g.y(p)} stroke="#F59E0B" strokeWidth={1} strokeDasharray="6,4" />
              {!compact && tag(g.y(p), fmtPrice(p), '#F59E0B')}
            </G>
          ))}
          {m && ruler && (
            <>
              <Rect x={Math.min(m.x0, m.x1)} y={Math.min(m.y0, m.y1)} width={Math.abs(m.x1 - m.x0)} height={Math.abs(m.y1 - m.y0)} fill={m.color + '22'} />
              <Line x1={m.x0} x2={m.x1} y1={m.y0} y2={m.y0} stroke={t.mutedForeground} strokeDasharray="4,4" />
              <Line x1={m.x0} x2={plotW} y1={m.y1} y2={m.y1} stroke={t.mutedForeground} strokeDasharray="4,4" />
              <Line x1={m.x1} x2={m.x1} y1={m.y0} y2={m.y1} stroke={m.color} strokeWidth={1.5} />
              <Rect x={m.x0 - 4} y={m.y0 - 4} width={8} height={8} rx={4} fill={t.background} stroke={t.mutedForeground} strokeWidth={1.5} />
              <Rect x={m.x1 - 5} y={m.y1 - 5} width={10} height={10} rx={5} fill={m.color} />
              {tag(m.y0, fmtPrice(ruler.a.p), t.mutedForeground)}
              {tag(m.y1, fmtPrice(ruler.b.p), m.color)}
              <SvgText x={Math.max(56, Math.min(plotW - 56, m.x1))} y={plotH + 15} fontSize={10.5} fontWeight="700" fill={t.foreground} textAnchor="middle">{fmtDateTime(ruler.b.ts)}</SvgText>
            </>
          )}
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
        {m && <RulerCard diff={m.diff} pct={m.pct} bars={m.bars} sec={m.sec} vol={m.vol} left={m.left} top={m.top} />}
      </View>
    </View>
  );

  return compact ? body : <GestureDetector gesture={gesture}>{body}</GestureDetector>;
}

export const Chart = memo(ChartImpl);
