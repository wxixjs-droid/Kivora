import type { PropsWithChildren } from 'react';
import { type ViewProps } from 'react-native';
import Animated, { withSpring } from 'react-native-reanimated';
import { useMotion } from '../design/motion';
import { materialSpring } from '../design/motion-tokens';

export function MotionContent({ children, style, ...props }: PropsWithChildren<ViewProps>) {
  const { enabled, speed, character } = useMotion();
  const spatial = materialSpring('spatial', speed, character);
  const effects = materialSpring('effects', speed);
  const enter = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: 16 }] },
      animations: {
        opacity: withSpring(1, effects),
        transform: [{ translateY: withSpring(0, spatial) }],
      },
    };
  };
  return <Animated.View {...props} entering={enabled ? enter : undefined} style={style}>{children}</Animated.View>;
}
