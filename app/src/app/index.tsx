import { useFocusEffect, useRouter } from 'expo-router';
import { Bell, Bookmark, LayoutGrid, Maximize2, Minimize2, BookOpen, ChevronsRight, Eye, EyeOff } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { BASE, type Bar } from '@/lib/api';
import { fmtCompact, fmtPct, fmtPrice } from '@/lib/format';
import { ema, heikinAshi, sma } from '@/lib/indicators';
import { useLive, useLiveScopes } from '@/lib/live';
import { byId } from '@/lib/markets';
import { applyTick, stats24h, useBars } from '@/hooks/useBars';
import { useVolumeProfile, useWalls } from '@/hooks/useOrderflow';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Badge, Button, IconButton, PressableScale, Text } from '@/ui';
import { BottomBar } from '@/components/BottomBar';
import { Chart } from '@/components/Chart';
import { DomPanel } from '@/components/DomPanel';
import { DrawToolbar } from '@/components/DrawToolbar';
import { RulerBar } from '@/components/Ruler';
import { Logo } from '@/components/Logo';
import { ChartRow } from '@/components/ChartRow';
import { RollingNumber } from '@/components/RollingNumber';
import { TimeframeSheet } from '@/components/TimeframeSheet';

const FADE = FadeIn.duration(220).easing(Easing.bezier(0.23, 1, 0.32, 1));

export default function ChartScreen() {
  const t = useTheme();
  const r = useRouter();
  const ins = useSafeAreaInsets();
  const app = useApp(useShallow((s) => ({
    marketId: s.marketId, tf: s.tf, showVolume: s.showVolume, showDom: s.showDom, sma20: s.sma20, ema50: s.ema50, heatmap: s.heatmap, vprofile: s.vprofile, tool: s.tool, hlines: s.hlines,
    focus: s.focus, watchlist: s.watchlist, chartType: s.chartType, magnet: s.magnet, alerts: s.alerts,
    set: s.set, addLine: s.addLine, toggleWatch: s.toggleWatch, setTf: s.setTf,
  })));
  const { marketId, tf, showVolume, showDom, sma20, ema50, heatmap, vprofile, tool, hlines, focus, watchlist, chartType, magnet, alerts } = app;
  const market = byId(marketId);
  const alertPrices = useMemo(() => alerts.filter((a) => a.marketId === market.id).map((a) => a.price), [alerts, market.id]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [cross, setCross] = useState<Bar | null>(null);

  // eye and "latest" buttons show while the chart is touched, then fade out
  const [controls, setControls] = useState(false);
  const hideT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearHide = () => { if (hideT.current) clearTimeout(hideT.current); };
  const wake = () => { clearHide(); setControls(true); };
  const sleepSoon = () => { clearHide(); hideT.current = setTimeout(() => setControls(false), 2500); };
  useEffect(() => clearHide, []);
  // coming back to this screen, or tapping ">>", glides to the newest candle
  const [latestKey, setLatestKey] = useState(0);
  useFocusEffect(useCallback(() => { setLatestKey((k) => k + 1); }, []));
  const [tfOpen, setTfOpen] = useState(false);
  const closeTf = useCallback(() => setTfOpen(false), []);
  const openTf = useCallback(() => setTfOpen(true), []);
  const [footerH, setFooterH] = useState(120);

  useLiveScopes([market.scope]);
  const tick = useLive((s) => s.ticks[market.scope]);
  const { bars: raw, loading, error } = useBars(market, tf, 300);
  const bars = useMemo(() => applyTick(raw, tick, tf), [raw, tick, tf]);
  const smaS = useMemo(() => (sma20 ? sma(bars, 20) : undefined), [bars, sma20]);
  const emaS = useMemo(() => (ema50 ? ema(bars, 50) : undefined), [bars, ema50]);
  const shown = useMemo(() => (chartType === 'heikin' ? heikinAshi(bars) : bars), [bars, chartType]);
  const st = useMemo(() => stats24h(bars, tf), [bars, tf]);
  const last = bars[bars.length - 1];
  const price = tick?.c ?? last?.c;
  const up = (st?.pct ?? 0) >= 0;
  const starred = watchlist.includes(market.id);
  const domW = showDom ? 118 : 0;
  const walls = useWalls(market, heatmap);
  const profile = useVolumeProfile(market, vprofile, last?.c ?? 0);
  // say why a switched-on indicator isn't visible yet
  const feedNotes = ([['Heatmap', walls], ['Volume profile', profile]] as const).flatMap(([name, f]) =>
    f.loading ? [`${name}: loading…`] : f.error ? [`${name}: can’t load, retrying`] : f.empty ? [`${name}: no data for ${market.asset.toUpperCase()}`] : []);

  return (
    <View style={{ flex: 1, backgroundColor: t.background, paddingTop: focus ? ins.top : ins.top + 4 }}>
      {!focus && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: -6 }}>
            <View style={{ flex: 1, alignItems: 'flex-start' }}>
            <PressableScale onPress={() => r.push('/search')} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Text variant="h2" style={{ fontWeight: '800', fontSize: 20 }}>{market.asset.toUpperCase()}</Text>
              <RollingNumber key={`${market.id}${cross ? 'x' : ''}`} value={cross?.c ?? price} size={19} color={cross ? t.foreground : up ? t.up : t.down} />
            </PressableScale>
            </View>
            <IconButton size={34} icon={Bell} label="Price alerts" onPress={() => r.push('/alert')} />
            <IconButton size={34} icon={Bookmark} label="Add to watchlist" active={starred} onPress={() => app.toggleWatch(market.id)} />
            <IconButton size={34} icon={LayoutGrid} label="Multi-chart grid" onPress={() => r.push('/grid')} />
            <IconButton size={34} icon={Maximize2} label="Focus mode" onPress={() => app.set({ focus: true })} />
          </View>
          {cross ? (
            <Text variant="small" style={{ fontVariant: ['tabular-nums'], marginTop: 2 }} muted>
              O <Text variant="small" color={t.foreground}>{fmtPrice(cross.o)}</Text>  H <Text variant="small" color={t.foreground}>{fmtPrice(cross.h)}</Text>  L <Text variant="small" color={t.foreground}>{fmtPrice(cross.l)}</Text>  C <Text variant="small" color={t.foreground}>{fmtPrice(cross.c)}</Text>  V <Text variant="small" color={t.foreground}>{fmtCompact(cross.v)}</Text>
            </Text>
          ) : st ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
              <Text variant="small" color={up ? t.up : t.down} style={{ fontVariant: ['tabular-nums'], fontWeight: '600' }}>
                {st.full ? '24h' : 'Range'} {up ? '+' : '−'}{fmtPrice(Math.abs(st.change))} ({fmtPct(st.pct)})
              </Text>
              <Text variant="small" muted>Vol ≈ ${fmtCompact(st.vol)}</Text>
              {!market.verified && <Badge label="beta" />}
            </View>
          ) : <Text variant="small" muted> </Text>}
        </View>
      )}

      <View style={{ flex: 1, flexDirection: 'row' }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <View style={{ flex: 1 }} onTouchStart={wake} onTouchEnd={sleepSoon} onTouchCancel={sleepSoon}>
          {box.w > 0 && bars.length > 0 && (
            <Animated.View entering={FADE} key={`${market.id}-${tf}`}>
              <Chart
                bars={shown} lastPrice={last?.c} type={chartType === 'line' || chartType === 'area' ? chartType : 'candles'} tf={tf} width={box.w - domW} height={box.h} sma={smaS} ema={emaS} showVolume={showVolume}
                hlines={hlines[market.id]} tool={tool} magnet={magnet} alerts={alertPrices} onPlaceLine={app.addLine} onCrosshair={setCross} latestKey={latestKey}
                walls={walls.data} profile={profile.data}
              />
            </Animated.View>
          )}
          {loading && !bars.length && <View style={{ ...absFill, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={t.accent} /></View>}
          {error && !bars.length && (
            <View style={{ ...absFill, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 }}>
              <Text variant="h2">Can’t load {market.asset.toUpperCase()}</Text>
              <Text variant="small" muted style={{ textAlign: 'center' }}>{error}{'\n'}Is the data proxy running at {BASE}? Start everything with “npm start”.</Text>
              <Button title="Try another market" variant="secondary" size="sm" onPress={() => r.push('/search')} />
            </View>
          )}
          {!focus && bars.length > 0 && (
            <>
              <View style={{ position: 'absolute', left: 8, bottom: 28, flexDirection: 'row', gap: 8 }}>
                <PressableScale onPress={() => r.push('/more')} haptic="selection" accessibilityLabel="DM Charts menu"
                  style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: t.card, elevation: 4 }}>
                  <Logo size={20} />
                </PressableScale>
                <IconButton size={34} icon={BookOpen} label="Depth of market" tone="card" active={showDom} onPress={() => app.set({ showDom: !showDom })} />
              </View>
              <DrawToolbar boxW={box.w - domW} boxH={box.h} />
            </>
          )}
          {controls && bars.length > 0 && (
            <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(400)} onTouchStart={wake}
              style={{ position: 'absolute', right: 64, bottom: 28, gap: 8 }}>
              <IconButton size={34} icon={ChevronsRight} label="Go to latest price" tone="card" onPress={() => setLatestKey((k) => k + 1)} />
              <IconButton size={34} icon={showVolume ? Eye : EyeOff} label="Toggle volume" tone="card" onPress={() => app.set({ showVolume: !showVolume })} />
            </Animated.View>
          )}
          {tool === 'cursor' && bars.length > 0 && feedNotes.length > 0 && (
            <View pointerEvents="none" style={{ position: 'absolute', top: 8, left: 8, gap: 4, alignItems: 'flex-start' }}>
              {feedNotes.map((note) => <Badge key={note} label={note} />)}
            </View>
          )}
          {tool === 'ruler' && <View style={{ position: 'absolute', bottom: 120, right: 66 }}><RulerBar /></View>}
          {tool !== 'cursor' && (
            <View style={{ position: 'absolute', top: 8, alignSelf: 'center' }}><Badge label={tool === 'hline' ? 'Tap the chart to place a line' : tool === 'ruler' ? 'Drag across the chart to measure' : 'Tap two points on the chart'} tone="accent" /></View>
          )}
          {focus && <View style={{ position: 'absolute', right: 70, top: 8 }}><IconButton icon={Minimize2} label="Exit focus mode" tone="card" onPress={() => app.set({ focus: false })} /></View>}
        </View>
        {showDom && <DomPanel market={market} price={price} />}
      </View>

      {!focus && (
        <View onLayout={(e) => setFooterH(e.nativeEvent.layout.height)}>
          <ChartRow onMoreTf={openTf} />
          <BottomBar />
        </View>
      )}
      {tfOpen && !focus && <TimeframeSheet bottom={footerH + 4} onClose={closeTf} />}
    </View>
  );
}

const absFill = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;
