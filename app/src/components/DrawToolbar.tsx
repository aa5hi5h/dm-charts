import { memo } from 'react';
import { Eraser, GripHorizontal, Minus, PencilLine, Redo2, Ruler, Square, TrendingUp, Undo2, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useShallow } from 'zustand/react/shallow';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { IconButton } from '@/ui';

const EASE = Easing.bezier(0.23, 1, 0.32, 1);
const IN = FadeIn.duration(200).easing(EASE);
const OUT = FadeOut.duration(140).easing(EASE);
const GROW = LinearTransition.duration(220).easing(EASE);
const B = 34; // button size

/** Collapsed: a pencil button. Open: tools + redo / undo. Drag the pencil, or the grip when open. */
function DrawToolbarImpl({ boxW, boxH }: { boxW: number; boxH: number }) {
  const t = useTheme();
  const { tool, set, undoLine, redoLine, clearLines, toolPos } = useApp(useShallow((s) => ({ tool: s.tool, set: s.set, undoLine: s.undoLine, redoLine: s.redoLine, clearLines: s.clearLines, toolPos: s.toolPos })));
  const [open, setOpen] = useState(false);
  const x = useSharedValue(toolPos.x);
  const y = useSharedValue(toolPos.y); // from the bottom, so the rail grows upward
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const h = useSharedValue(44);

  const save = (nx: number, ny: number) => set({ toolPos: { x: nx, y: ny } });
  const drag = usePanGesture({
    minDistance: 6,
    onActivate: () => {
      // start from where it is drawn, which may differ from the stored value after clamping
      sx.set(Math.max(4, Math.min(boxW - 104, x.get())));
      sy.set(Math.max(24, Math.min(boxH - h.get() - 4, y.get())));
    },
    onUpdate: (e) => {
      x.set(Math.max(4, Math.min(boxW - 104, sx.get() + e.translationX))); // keeps clear of the price axis
      y.set(Math.max(24, Math.min(boxH - h.get() - 4, sy.get() - e.translationY)));
    },
    onDeactivate: () => { scheduleOnRN(save, x.get(), y.get()); },
  });
  const pos = useAnimatedStyle(() => ({
    left: Math.max(4, Math.min(boxW - 104, x.get())),
    bottom: Math.max(24, Math.min(boxH - h.get() - 4, y.get())),
  }));
  const toggle = (k: 'hline' | 'trend' | 'rect' | 'ruler') => () => set({ tool: tool === k ? 'cursor' : k });

  return (
    <Animated.View style={[{ position: 'absolute' }, pos]} onLayout={(e) => h.set(e.nativeEvent.layout.height)}>
      <Animated.View layout={GROW} style={{ backgroundColor: t.card, borderRadius: 24, padding: 3, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
        {open ? (
          <Animated.View key="open" entering={IN} exiting={OUT} style={{ alignItems: 'center', gap: 2 }}>
            <GestureDetector gesture={drag}>
              <View accessibilityLabel="Drag to move tools" style={{ width: B, height: 26, alignItems: 'center', justifyContent: 'center' }}><GripHorizontal size={18} color={t.mutedForeground} /></View>
            </GestureDetector>
            <IconButton size={B} icon={Minus} label="Horizontal line" tone="ghost" active={tool === 'hline'} onPress={toggle('hline')} />
            <IconButton size={B} icon={TrendingUp} label="Trend line" tone="ghost" active={tool === 'trend'} onPress={toggle('trend')} />
            <IconButton size={B} icon={Square} label="Rectangle" tone="ghost" active={tool === 'rect'} onPress={toggle('rect')} />
            <IconButton size={B} icon={Ruler} label="Measure" tone="ghost" active={tool === 'ruler'} onPress={toggle('ruler')} />
            <IconButton size={B} icon={Eraser} label="Clear drawings" tone="ghost" onPress={clearLines} />
            <IconButton size={B} icon={Redo2} label="Redo drawing" tone="ghost" onPress={redoLine} />
            <IconButton size={B} icon={Undo2} label="Undo drawing" tone="ghost" onPress={undoLine} />
            <IconButton size={B} icon={X} label="Close tools" tone="ghost" onPress={() => { set({ tool: 'cursor' }); setOpen(false); }} />
          </Animated.View>
        ) : (
          <GestureDetector gesture={drag}>
            <Animated.View key="closed" entering={IN}>
              <IconButton size={B} icon={PencilLine} label="Open drawing tools" tone="ghost" onPress={() => setOpen(true)} />
            </Animated.View>
          </GestureDetector>
        )}
      </Animated.View>
    </Animated.View>
  );
}

export const DrawToolbar = memo(DrawToolbarImpl);
