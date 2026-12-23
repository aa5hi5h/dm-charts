import { Crosshair, Eraser, Minus, PencilLine, Redo2, Ruler, Square, TrendingUp, Undo2, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOutDown, LinearTransition } from 'react-native-reanimated';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { IconButton } from '@/ui';

const EASE = Easing.bezier(0.23, 1, 0.32, 1);
const IN = FadeInDown.duration(200).easing(EASE);
const OUT = FadeOutDown.duration(140).easing(EASE);
const GROW = LinearTransition.duration(220).easing(EASE);

// Bottom-anchored drawing rail: grows upward from the pencil button; undo / redo stay in reach.
export function DrawToolbar() {
  const t = useTheme();
  const { tool, set, undoLine, redoLine, clearLines } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <Animated.View layout={GROW} style={{ backgroundColor: t.card, borderRadius: 26, paddingVertical: 6, paddingHorizontal: 4, alignItems: 'center', gap: 4, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
      {open && (
        <Animated.View entering={IN} exiting={OUT} style={{ alignItems: 'center', gap: 4 }}>
          <IconButton icon={Crosshair} label="Cursor" tone="ghost" active={tool === 'cursor'} onPress={() => set({ tool: 'cursor' })} />
          <IconButton icon={Minus} label="Horizontal line" tone="ghost" active={tool === 'hline'} onPress={() => set({ tool: tool === 'hline' ? 'cursor' : 'hline' })} />
          <IconButton icon={TrendingUp} label="Trend line" tone="ghost" active={tool === 'trend'} onPress={() => set({ tool: tool === 'trend' ? 'cursor' : 'trend' })} />
          <IconButton icon={Square} label="Rectangle" tone="ghost" active={tool === 'rect'} onPress={() => set({ tool: tool === 'rect' ? 'cursor' : 'rect' })} />
          <IconButton icon={Ruler} label="Measure" tone="ghost" active={tool === 'ruler'} onPress={() => set({ tool: tool === 'ruler' ? 'cursor' : 'ruler' })} />
          <IconButton icon={Eraser} label="Clear drawings" tone="ghost" onPress={clearLines} />
          <View style={{ height: 1, width: 22, backgroundColor: t.border }} />
        </Animated.View>
      )}
      <IconButton icon={Redo2} label="Redo drawing" tone="ghost" onPress={redoLine} />
      <IconButton icon={Undo2} label="Undo last drawing" tone="ghost" onPress={undoLine} />
      <IconButton icon={open ? X : tool === 'ruler' ? Ruler : PencilLine} label={open ? 'Close tools' : 'Open tools'} tone="ghost"
        onPress={() => { if (open) set({ tool: 'cursor' }); setOpen(!open); }} />
    </Animated.View>
  );
}
