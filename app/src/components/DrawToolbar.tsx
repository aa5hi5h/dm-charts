import { Crosshair, Eraser, Minus, Redo2, Undo2, X, GripHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { IconButton } from '@/ui';

const IN = FadeIn.duration(180).easing(Easing.bezier(0.23, 1, 0.32, 1));
const OUT = FadeOut.duration(140).easing(Easing.bezier(0.23, 1, 0.32, 1));

// Floating drawing rail. Horizontal line is wired; the rest of the tools are on the README roadmap.
export function DrawToolbar() {
  const t = useTheme();
  const { tool, set, undoLine, clearLines } = useApp();
  const [open, setOpen] = useState(true);
  if (!open) return <Animated.View entering={IN} exiting={OUT}><IconButton icon={GripHorizontal} label="Open tools" tone="card" onPress={() => setOpen(true)} /></Animated.View>;
  return (
    <Animated.View entering={IN} exiting={OUT} style={{ backgroundColor: t.card, borderRadius: 26, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', gap: 4, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
      <IconButton icon={Crosshair} label="Cursor" tone="ghost" active={tool === 'cursor'} onPress={() => set({ tool: 'cursor' })} />
      <IconButton icon={Minus} label="Horizontal line" tone="ghost" active={tool === 'hline'} onPress={() => set({ tool: tool === 'hline' ? 'cursor' : 'hline' })} />
      <View style={{ height: 1, width: 22, backgroundColor: t.border }} />
      <IconButton icon={Undo2} label="Undo last line" tone="ghost" onPress={undoLine} />
      <IconButton icon={Eraser} label="Clear lines" tone="ghost" onPress={clearLines} />
      <IconButton icon={X} label="Close tools" tone="ghost" onPress={() => setOpen(false)} />
    </Animated.View>
  );
}
