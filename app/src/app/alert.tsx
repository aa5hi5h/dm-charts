import { useLocalSearchParams, useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useToast } from '@/components/Alerts';
import { useBars } from '@/hooks/useBars';
import { fmtPrice } from '@/lib/format';
import { useLive } from '@/lib/live';
import { byId, venueLabel } from '@/lib/markets';
import { useApp } from '@/store/useApp';
import { Button, Chip, IconButton, Input, Text } from '@/ui';

export default function AlertSheet() {
  const r = useRouter();
  const { marketId: current, tf, alerts, addAlert, removeAlert } = useApp();
  const { id } = useLocalSearchParams<{ id?: string }>(); // set when opened from a watchlist row
  const marketId = id ?? current;
  const m = byId(marketId);
  const { bars } = useBars(m, tf, 300);
  const price = useLive((s) => s.ticks[m.scope]?.c) ?? bars[bars.length - 1]?.c;
  const [text, setText] = useState<string | null>(null); // null = follow the live price
  const value = text ?? (price != null ? String(price) : '');
  const target = Number(value.replace(',', '.'));
  const valid = price != null && target > 0 && target !== price;

  const create = () => {
    if (!valid) return;
    const id = addAlert({ marketId, price: target, above: target > price });
    useToast.getState().show(`Alert set on ${fmtPrice(target)}`, () => removeAlert(id));
    r.back();
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 28, gap: 14 }}>
      <View>
        <Text variant="h2">Set price alert</Text>
        <Text variant="small" muted>{m.asset.toUpperCase()}/{m.quote} · {venueLabel(m.venue)} · now {price != null ? fmtPrice(price) : '…'}</Text>
      </View>
      <Input value={value} onChangeText={setText} keyboardType="decimal-pad" accessibilityLabel="Alert price" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[-5, -1, 1, 5].map((p) => <Chip key={p} label={`${p > 0 ? '+' : '−'}${Math.abs(p)}%`} onPress={() => price != null && setText(String(Number((price * (1 + p / 100)).toPrecision(6))))} />)}
      </View>
      <Button title="Set alert" variant="accent" size="lg" disabled={!valid} onPress={create} />
      <Text variant="caption" muted>Alerts fire once, while the app is open.</Text>
      {alerts.filter((a) => a.marketId === marketId).map((a) => (
        <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="num">{a.above ? 'Above' : 'Below'} {fmtPrice(a.price)}</Text>
          <IconButton icon={Trash2} label="Delete alert" onPress={() => removeAlert(a.id)} />
        </View>
      ))}
    </ScrollView>
  );
}
