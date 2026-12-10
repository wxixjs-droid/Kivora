import type { PropsWithChildren } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';
import { useMotionValue } from '../../design/motion';
import { useTheme } from '../../design/theme';

export function ProfileRowSurface({ fill, outline, style, children }: PropsWithChildren<{
  fill: boolean; outline: boolean; style: StyleProp<ViewStyle>;
}>) {
  const { colors } = useTheme();
  const filled = useMotionValue(fill ? 1 : 0, 'fastEffects', 'lists');
  const outlined = useMotionValue(outline ? 1 : 0, 'fastEffects', 'lists');
  const animated = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(Math.max(0, Math.min(1, filled.get())), [0, 1], [colors.surfaceContainer, colors.secondaryContainer]),
    borderColor: interpolateColor(Math.max(0, Math.min(1, outlined.get())), [0, 1], [colors.surfaceContainer, colors.primary]),
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
