import type { PropsWithChildren } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { materialSpring } from '../../design/motion-tokens';
import { useMotion } from '../../design/motion';
import { useGestureRetention } from '../experiments/screen-lifecycle';

export function ProfileSwipe({ enabled, onAction, children }: PropsWithChildren<{
  enabled: boolean; onAction: (direction: 'left' | 'right') => void;
}>) {
  const offset = useSharedValue(0);
  const { enabled: animate, speed, character } = useMotion('lists');
  const { track, enabled: retain } = useGestureRetention();
  const gesture = usePanGesture({
    enabled, activeOffsetX: [-24, 24], failOffsetY: [-12, 12],
    onActivate: () => { 'worklet'; if (retain) scheduleOnRN(track, true); },
    onUpdate: (event) => { 'worklet'; offset.set(Math.max(-88, Math.min(88, event.translationX))); },
    onDeactivate: (event) => {
      'worklet';
      if (retain) scheduleOnRN(track, false);
      if (!event.canceled && Math.abs(event.translationX) >= 70) scheduleOnRN(onAction, event.translationX < 0 ? 'left' : 'right');
      offset.set(animate ? withSpring(0, materialSpring('fastSpatial', speed, character)) : 0);
    },
  });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));
  return <GestureDetector gesture={gesture} touchAction="pan-y"><Animated.View style={[{ flex: 1, minWidth: 0 }, style]}>{children}</Animated.View></GestureDetector>;
}
