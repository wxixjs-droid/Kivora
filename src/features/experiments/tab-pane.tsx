import type { PropsWithChildren } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { Tab } from '../../domain/tabs';
import { useTabTransition } from './interactive-tabs';
import { ScreenDensityProvider } from '../../design/theme';
import type { Density } from '../settings/settings-state';
import { ScreenLifecycleProvider } from './screen-lifecycle';

export function TabPane({ tab, active, density, children }: PropsWithChildren<{ tab: Tab; active: boolean; density: Density }>) {
  const { preview, progress, width } = useTabTransition();
  const from = preview?.from === tab;
  const to = preview?.to === tab;
  const direction = preview?.direction ?? 1;
  const shown = active || from || to;
  const style = useAnimatedStyle(() => {
    const amount = Math.max(0, Math.min(1, progress.get()));
    return { transform: [{ translateX: from ? -direction * amount * width : to ? direction * (1 - amount) * width : 0 }],
      opacity: to ? 0.25 + 0.75 * amount : 1 };
  });
  return <Animated.View testID={`tab-pane-${tab}`} pointerEvents={preview || !active ? 'none' : 'auto'}
    accessibilityElementsHidden={!active || !!preview} importantForAccessibility={active && !preview ? 'auto' : 'no-hide-descendants'}
    style={[{ flex: 1, minHeight: 0 }, preview && StyleSheet.absoluteFill, !shown && { display: 'none' }, style]}><ScreenDensityProvider density={density}>
      <ScreenLifecycleProvider active={shown} transition={preview !== null}>{children}</ScreenLifecycleProvider>
    </ScreenDensityProvider></Animated.View>;
}
