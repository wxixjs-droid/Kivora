import { useState } from 'react';
import { Pressable, type PressableProps } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useMotionValue } from '../design/motion';
import { useScreenInteraction } from '../features/experiments/screen-lifecycle';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// M3 state layer and spring shape feedback share the existing touch target.
export function MotionPressable({ children, style, onPressIn, onPressOut, expressive = false, motionStyle, ...props }: PressableProps & {
  expressive?: boolean; motionStyle?: ReturnType<typeof useAnimatedStyle>;
}) {
  const [pressed, setPressed] = useState(false);
  useScreenInteraction(pressed);
  const pressure = useMotionValue(pressed && !props.disabled ? 1 : 0, 'fastSpatial', 'press');
  const animatedStyle = useAnimatedStyle(() => ({
    ...(expressive ? { borderTopLeftRadius: 22 - pressure.get() * 8, borderTopRightRadius: 10 + pressure.get() * 10,
      borderBottomLeftRadius: 10 + pressure.get() * 10, borderBottomRightRadius: 22 - pressure.get() * 8 } : {}),
    transform: [{ scale: 1 - Math.min(1.15, Math.max(0, pressure.get())) * 0.04 }],
  }));
  return <AnimatedPressable {...props}
    onPressIn={(event) => { setPressed(true); onPressIn?.(event); }}
    onPressOut={(event) => { setPressed(false); onPressOut?.(event); }}
    style={[typeof style === 'function' ? style({ pressed }) : style, motionStyle, animatedStyle]}>
    {children}
  </AnimatedPressable>;
}
