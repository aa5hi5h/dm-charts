import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion , cubicBezier }  from 'react-native-reanimated';

type Props = {
  onPress?: () => void;
  onLongPress?: () => void;
  haptic?: 'selection' | 'light' | false;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  hitSlop?: number;
  accessibilityLabel?: string;
};

// Press feedback: 0.97 scale in 120ms, a CSS transition on the UI thread (animate-expo "Press feedback" recipe).
export function PressableScale({ onPress, onLongPress, haptic = false, disabled, style, children, hitSlop = 8, accessibilityLabel }: Props) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={() => {
        if (haptic === 'selection') Haptics.selectionAsync();
        else if (haptic === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress?.();
      }}
      onLongPress={onLongPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={hitSlop}
      pressRetentionOffset={16}
    >
      <Animated.View style={[styles.box, style, pressed && (reduced ? styles.dimmed : styles.pressed)]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = {
  box: {
    transform: [{ scale: 1 }],
    transitionProperty: 'transform' as const,
    transitionDuration: '120ms',
    transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
  },
  pressed: { transform: [{ scale: 0.97 }] },
  dimmed: { opacity: 0.6 },
};
