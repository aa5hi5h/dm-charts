import { useRouter } from 'expo-router';
import { Bell, Bookmark, LayoutGrid, Maximize2, Minimize2, BookOpen, Eye, EyeOff, Timer } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BASE, type Bar } from '@/lib/api';
import { fmtCompact, fmtPct, fmtPrice } from '@/lib/format';
import { ema, heikinAshi, sma } from '@/lib/indicators';
import { useLive, useLiveScopes } from '@/lib/live';
import { byId, TIMEFRAMES } from '@/lib/markets';
import { applyTick, stats24h, useBars } from '@/hooks/useBars';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Badge, Button, Chip, IconButton, PressableScale, Text } from '@/ui';
import { BottomBar } from '@/components/BottomBar';
import { Chart } from '@/components/Chart';
import { DomPanel } from '@/components/DomPanel';
import { DrawToolbar } from '@/components/DrawToolbar';
import { RulerBar } from '@/components/Ruler';
import { Logo } from '@/components/Logo';

const FADE = FadeIn.duration(220).easing(Easing.bezier(0.23, 1, 0.32, 1));

export default function ChartScreen() {
  const t = useTheme();
  const r = useRouter();
  const ins = useSafeAreaInsets();
  const app = useApp();
  const { marketId, tf, showVolume, showDom, sma20, ema50, tool, hlines, focus, watchlist, chartType, magnet, alerts } = app;
  const market = byId(marketId);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [cross, setCross] = useState<Bar | null>(null);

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

  return (
    <View style={{ flex: 1, backgroundColor: t.background, paddingTop: focus ? ins.top : ins.top + 4 }}>
      {!focus && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Logo size={26} />
            <PressableScale onPress={() => r.push('/search')} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flex: 1 }}>
              <Text variant="h2" style={{ fontWeight: '800', fontSize: 20 }}>{market.asset.toUpperCase()}</Text>
              <Text variant="h2" color={cross ? t.foreground : up ? t.up : t.down} style={{ fontSize: 20, fontVariant: ['tabular-nums'] }}>{fmtPrice(cross?.c ?? price)}</Text>
            </PressableScale>
            <IconButton icon={Bookmark} label="Add to watchlist" active={starred} onPress={() => app.toggleWatch(market.id)} />
            <IconButton icon={LayoutGrid} label="Multi-chart grid" onPress={() => r.push('/grid')} />
            <IconButton icon={Maximize2} label="Focus mode" onPress={() => app.set({ focus: true })} />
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
        <View style={{ flex: 1 }}>
          {box.w > 0 && bars.length > 0 && (
            <Animated.View entering={FADE} key={`${market.id}-${tf}`}>
              <Chart
                bars={shown} lastPrice={last?.c} type={chartType === 'line' || chartType === 'area' ? chartType : 'candles'} tf={tf} width={box.w - domW} height={box.h} sma={smaS} ema={emaS} showVolume={showVolume}
                hlines={hlines[market.id]} tool={tool} magnet={magnet} alerts={alerts.filter((a) => a.marketId === market.id).map((a) => a.price)} onPlaceLine={app.addLine} onCrosshair={setCross}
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
              <View style={{ position: 'absolute', left: 8, bottom: 80 }}><DrawToolbar /></View>
              <View style={{ position: 'absolute', left: 10, bottom: 30, flexDirection: 'row', gap: 8 }}>
                <IconButton icon={BookOpen} label="Depth of market" tone="card" active={showDom} onPress={() => app.set({ showDom: !showDom })} />
                <IconButton icon={Bell} label="Price alerts" tone="card" onPress={() => r.push('/alert')} />
                <IconButton icon={showVolume ? Eye : EyeOff} label="Toggle volume" tone="card" onPress={() => app.set({ showVolume: !showVolume })} />
              </View>
            </>
          )}
          {tool === 'ruler' && <View style={{ position: 'absolute', bottom: 80, right: 66 }}><RulerBar /></View>}
          {tool !== 'cursor' && (
            <View style={{ position: 'absolute', top: 8, alignSelf: 'center' }}><Badge label={tool === 'hline' ? 'Tap the chart to place a line' : tool === 'ruler' ? 'Drag across the chart to measure' : 'Tap two points on the chart'} tone="accent" /></View>
          )}
          {focus && <View style={{ position: 'absolute', right: 70, top: 8 }}><IconButton icon={Minimize2} label="Exit focus mode" tone="card" onPress={() => app.set({ focus: false })} /></View>}
        </View>
        {showDom && <DomPanel market={market} price={price} />}
      </View>

      {!focus && (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingLeft: 16 }}>
          <Timer size={20} color={t.mutedForeground} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12 }}>
            {TIMEFRAMES.map((x) => <Chip key={x.sec} label={x.label} selected={x.sec === tf} onPress={() => app.setTf(x.sec)} />)}
          </ScrollView>
        </View>
      )}
      {!focus && <BottomBar />}
    </View>
  );
}

const absFill = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;
