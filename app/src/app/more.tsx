import { useRouter } from 'expo-router';
import { Layers, LayoutGrid, Maximize2, Radio, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { BASE } from '@/lib/api';
import { useLive } from '@/lib/live';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { Badge, PressableScale, Separator, Text } from '@/ui';
import { Logo } from '@/components/Logo';

export default function More() {
  const t = useTheme(); const r = useRouter(); const a = useApp();
  const online = useLive((s) => s.online);
  const Row = ({ icon: I, title, sub, onPress, right }: { icon: LucideIcon; title: string; sub?: string; onPress?: () => void; right?: React.ReactNode }) => (
    <PressableScale onPress={onPress} haptic="selection" hitSlop={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 14 }}>
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><I size={19} color={t.accentForeground} /></View>
      <View style={{ flex: 1 }}><Text style={{ fontWeight: '600' }}>{title}</Text>{sub && <Text variant="small" muted>{sub}</Text>}</View>
      {right}
    </PressableScale>
  );
  return (
    <View style={{ flex: 1, paddingTop: 24 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 }}>
        <Logo size={34} /><View><Text variant="h2">DM Charts</Text><Text variant="small" muted>Mobile · v0.1.0 prototype</Text></View>
      </View>
      <Separator />
      <Row icon={LayoutGrid} title="Multi-chart grid" sub="Watch up to 8 markets at once" onPress={() => r.replace('/grid')} />
      <Row icon={Maximize2} title="Focus mode" sub="Chart only, no chrome" onPress={() => { a.set({ focus: true }); r.back(); }} />
      <Row icon={Layers} title="Reset drawings" sub="Remove all lines on this market" onPress={() => { a.clearLines(); r.back(); }} />
      <Row icon={Radio} title="Live feed" sub={BASE} right={<Badge label={online ? 'websocket' : 'polling'} tone={online ? 'up' : 'muted'} />} />
    </View>
  );
}
