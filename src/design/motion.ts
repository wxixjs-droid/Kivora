import { useEffect } from 'react';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { materialSpring, type MotionToken } from './motion-tokens';
import { useTheme } from './theme';
import type { Preferences } from '../features/settings/settings-state';
import { useExperiments } from '../features/experiments/experiment-context';
import { useScrollNavigation } from '../components/scroll-navigation';

export function useMotion(category: keyof Preferences['motionEffects'] = 'transitions') {
  const { reducedMotion, motionSpeed, motionEffects } = useTheme();
  const { flags, springCharacter } = useExperiments();
  const { fast } = useScrollNavigation();
  return { enabled: !reducedMotion && !fast && motionEffects[category], speed: motionSpeed, character: flags.springPhysics ? springCharacter : undefined };
}

export function useMotionValue(target: number, token: MotionToken, category: keyof Preferences['motionEffects']) {
  const { enabled, speed, character } = useMotion(category);
  const value = useSharedValue(target);
  useEffect(() => {
    value.set(enabled ? withSpring(target, materialSpring(token, speed, character)) : target);
  }, [character, enabled, speed, target, token, value]);
  return value;
}
