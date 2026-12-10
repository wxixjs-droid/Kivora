import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '../design/theme';
import { useScreenInteraction } from '../features/experiments/screen-lifecycle';
import { useMotionValue } from '../design/motion';
import { MotionPressable } from './motion-pressable';
import { Icon, Text } from './ui';
import { rangeValue } from '../domain/range-value';

export function SwitchControl({ label, value, onChange, disabled }: {
  label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  const { colors, components } = useTheme();
  const selection = useMotionValue(value ? 1 : 0, 'fastSpatial', 'morph');
  const [pressed, setPressed] = useState(false);
  useScreenInteraction(pressed);
  const pressure = useMotionValue(pressed ? 1 : 0, 'fastSpatial', 'press');
  const minimal = components.switchStyle === 'minimal';
  const expressive = components.switchStyle === 'expressive';
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: selection.get() * 20 }],
    width: minimal ? 18 : expressive ? 18 + selection.get() * 6 + pressure.get() * 5 : value ? 24 : 18,
    height: minimal ? 18 : expressive ? 24 - pressure.get() * 4 : value ? 24 : 18,
    borderRadius: expressive ? 12 - selection.get() * 5 + pressure.get() * 3 : 20,
  }));
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value, disabled }} aria-checked={value}
    disabled={disabled} onPress={() => onChange(!value)} onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)}
    style={[styles.switchHit, { opacity: disabled ? 0.38 : 1 }]}>
    <View style={{ width: 52, height: minimal ? 12 : 32, borderRadius: 18,
      borderWidth: minimal || value ? 0 : 2, borderColor: colors.outline,
      backgroundColor: value ? colors.primary : colors.surfaceElevated }} />
    <Animated.View pointerEvents="none" style={[styles.thumb, thumb, { left: minimal ? 3 : 4,
      backgroundColor: value ? colors.onPrimary : colors.outline }]}>
      {expressive && value && <Icon name="checkmark" size={14} color={colors.primary} />}
    </Animated.View>
  </Pressable>;
}

export function Checkbox({ label, value, onChange, disabled }: {
  label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  return <MotionPressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: value, disabled }} aria-checked={value}
    disabled={disabled} onPress={() => onChange(!value)} style={[styles.checkboxRow, { opacity: disabled ? 0.38 : 1 }]}>
    <CheckboxIndicator value={value} /><Text style={{ flex: 1 }}>{label}</Text>
  </MotionPressable>;
}
export function CheckboxIndicator({ value }: { value: boolean }) {
  const { colors, components } = useTheme();
  const selection = useMotionValue(value ? 1 : 0, 'fastSpatial', 'morph');
  const shape = useAnimatedStyle(() => ({ borderRadius: components.checkboxStyle === 'circle' ? 12
    : components.checkboxStyle === 'expressive' ? 5 + selection.get() * 6 : 3,
    transform: [{ scale: components.checkboxStyle === 'expressive' ? 1 + selection.get() * 0.06 : 1 }],
  }));
  return <Animated.View accessible={false} pointerEvents="none" style={[styles.check, shape, { backgroundColor: value ? colors.primary : 'transparent', borderColor: value ? colors.primary : colors.outline }]}>
      {value && <Icon name="checkmark" size={18} color={colors.onPrimary} />}
    </Animated.View>;
}

export function SegmentedControl<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void;
}) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.segments}>
    {options.map(([id, title]) => <Segment key={id} title={title} selected={id === value} onPress={() => onChange(id)} />)}
  </View>;
}
function Segment({ title, selected, onPress }: { title: string; selected: boolean; onPress: () => void }) {
  const { colors, components } = useTheme();
  const selection = useMotionValue(selected ? 1 : 0, 'fastSpatial', 'morph');
  const motion = useAnimatedStyle(() => ({ borderRadius: components.segmentStyle === 'expressive' ? 22 - selection.get() * 12 : 22 }));
  const filled = selected && components.segmentStyle !== 'outlined';
  return <MotionPressable accessibilityRole="radio" accessibilityLabel={title} accessibilityState={{ checked: selected }} aria-checked={selected} onPress={onPress}
    motionStyle={motion} style={[styles.segment, { backgroundColor: filled ? colors.secondaryContainer : 'transparent',
      borderColor: selected && !filled ? colors.primary : colors.outlineVariant, borderWidth: 1 }]}>
    <Text strong={selected} variant="label" style={{ textAlign: 'center', color: filled ? colors.onSecondaryContainer : colors.onSurface }}>{title}</Text>
  </MotionPressable>;
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const { colors, components } = useTheme();
  const fraction = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const height = components.progressStyle === 'thick' ? 12 : components.progressStyle === 'segmented' ? 8 : 4;
  return <View accessibilityRole="progressbar" accessibilityLabel={label}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)}
    accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
    style={{ height, borderRadius: height / 2, overflow: 'hidden', backgroundColor: colors.surfaceElevated, flexDirection: 'row', gap: 3 }}>
    {components.progressStyle === 'segmented' ? Array.from({ length: 10 }, (_, index) =>
      <View key={index} style={{ flex: 1, height, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.outlineVariant }}>
        <View style={{ height, width: `${Math.min(1, Math.max(0, fraction * 10 - index)) * 100}%`, backgroundColor: colors.primary }} />
      </View>) : <View style={{ height, borderRadius: height / 2, width: `${fraction * 100}%`, backgroundColor: colors.primary }} />}
  </View>;
}

export function ValueSlider({ label, value, minimum, maximum, step, onChange, disabled, discrete = false }: {
  label: string; value: number; minimum: number; maximum: number; step: number; onChange: (value: number) => void;
  disabled?: boolean; discrete?: boolean;
}) {
  const { colors, components } = useTheme();
  const [width, setWidth] = useState(0);
  const [pressed, setPressed] = useState(false);
  const span = Math.max(Number.EPSILON, maximum - minimum);
  useScreenInteraction(pressed);
  const fraction = useSharedValue(Math.max(0, Math.min(1, (value - minimum) / span)));
  const pressure = useMotionValue(pressed ? 1 : 0, 'fastSpatial', 'press');
  const expressive = components.sliderStyle === 'expressive';
  const marks = components.sliderStyle === 'segmented' && discrete && (maximum - minimum) / step <= 20;
  useEffect(() => { fraction.set(Math.max(0, Math.min(1, (value - minimum) / span))); }, [value, minimum, span, fraction]);
  const commit = (raw: number) => {
    onChange(rangeValue(raw, minimum, maximum, step));
    setPressed(false);
  };
  const pan = usePanGesture({
    enabled: !disabled, activeOffsetX: [-4, 4], failOffsetY: [-12, 12],
    onActivate(event) { 'worklet'; fraction.set(Math.max(0, Math.min(1, (event.x - 12) / Math.max(1, width - 24)))); scheduleOnRN(setPressed, true); },
    onUpdate(event) { 'worklet'; fraction.set(Math.max(0, Math.min(1, (event.x - 12) / Math.max(1, width - 24)))); },
    onDeactivate(event) { 'worklet';
      if (!event.canceled) scheduleOnRN(commit, minimum + fraction.get() * span);
      else { fraction.set(Math.max(0, Math.min(1, (value - minimum) / span))); scheduleOnRN(setPressed, false); }
    },
  });
  const tap = useTapGesture({ enabled: !disabled,
    onActivate(event) { 'worklet';
      const target = Math.max(0, Math.min(1, (event.x - 12) / Math.max(1, width - 24)));
      fraction.set(target); scheduleOnRN(commit, minimum + target * span);
    },
  });
  const interaction = useExclusiveGestures(pan, tap);
  const active = useAnimatedStyle(() => ({ width: Math.max(0, (width - 24) * fraction.get()) }));
  const handle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.max(0, width - 24) * fraction.get() }],
    width: expressive ? 5 + pressure.get() * 3 : 20,
    height: expressive ? 34 - pressure.get() * 6 : 20,
    borderRadius: expressive ? 4 : 12,
    marginLeft: expressive ? 9 : 2,
  }));
  return <GestureDetector gesture={interaction} touchAction="pan-y">
    <Pressable accessibilityRole="adjustable" accessibilityLabel={label} accessibilityState={{ disabled }}
      aria-valuemin={minimum} aria-valuemax={maximum} aria-valuenow={value}
      accessibilityValue={{ min: minimum, max: maximum, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => { if (!disabled) commit(value + (nativeEvent.actionName === 'increment' ? step : -step)); }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)} disabled={disabled}
      style={{ height: 48, justifyContent: 'center', opacity: disabled ? 0.38 : 1 }}>
      <View pointerEvents="none" style={{ height: expressive ? 14 : 4, marginHorizontal: 12, borderRadius: 8, backgroundColor: colors.outlineVariant }}>
        <Animated.View style={[active, { height: '100%', backgroundColor: colors.primary, borderRadius: 8 }]} />
      </View>
      {marks && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { marginHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        {Array.from({ length: Math.round(span / step) + 1 }, (_, index) => <View key={index} style={{ width: 3, height: 8, borderRadius: 2, backgroundColor: colors.onSurfaceVariant }} />)}
      </View>}
      <Animated.View pointerEvents="none" style={[handle, styles.sliderThumb, { backgroundColor: colors.primary,
        borderColor: colors.surface, borderWidth: expressive ? 2 : 0 }]} />
    </Pressable>
  </GestureDetector>;
}

const styles = StyleSheet.create({
  switchHit: { width: 60, height: 44, justifyContent: 'center' },
  thumb: { position: 'absolute', alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  checkboxRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, paddingVertical: 8 },
  check: { width: 24, height: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  segments: { flexDirection: 'row', gap: 4, alignItems: 'stretch' },
  segment: { flex: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 8 },
  sliderThumb: { position: 'absolute', left: 0, alignSelf: 'center' },
});
