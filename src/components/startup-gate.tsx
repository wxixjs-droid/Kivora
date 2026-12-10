import { useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '../design/theme';
import { useMotion } from '../design/motion';
import { materialSpring } from '../design/motion-tokens';
import { Text } from './ui';

const lightIcon = require('../../assets/icons/app-light.png');
const darkIcon = require('../../assets/icons/app-dark.png');

// Mount once for a cold JS launch. Background/foreground does not restart this
// gate; app initialization and the native VPN continue underneath it.
export function StartupGate({ ready, children }: PropsWithChildren<{ ready: boolean }>) {
  const { colors, dark } = useTheme();
  const { enabled, speed } = useMotion('transitions');
  const [elapsed, setElapsed] = useState(false);
  const [cover, setCover] = useState(true);
  const opacity = useSharedValue(1);
  const spring = useMemo(() => materialSpring('fastEffects', speed), [speed]);
  useEffect(() => {
    const timer = setTimeout(() => setElapsed(true), 500);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!elapsed || !ready || !cover) return;
    if (enabled) {
      opacity.set(withSpring(0, spring, (finished) => { if (finished) scheduleOnRN(setCover, false); }));
    } else {
      opacity.set(0);
      queueMicrotask(() => setCover(false));
    }
    return () => cancelAnimation(opacity);
  }, [cover, elapsed, enabled, opacity, ready, spring]);
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, opacity.get())) }));
  return <View style={styles.root}>
    <View style={styles.root} pointerEvents={cover ? 'none' : 'auto'} accessibilityElementsHidden={cover}
      importantForAccessibility={cover ? 'no-hide-descendants' : 'auto'}>{children}</View>
    {cover && <Animated.View testID="startup-cover" accessible accessibilityLabel="Запуск Kivora"
      style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: colors.background }, fade]}>
      <Image source={dark ? darkIcon : lightIcon} resizeMode="contain" accessible={false} style={styles.icon} />
      <Text variant="title" strong>Kivora</Text>
    </Animated.View>}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  cover: { alignItems: 'center', justifyContent: 'center', gap: 18 },
  icon: { width: 144, height: 144, borderRadius: 32 },
});
