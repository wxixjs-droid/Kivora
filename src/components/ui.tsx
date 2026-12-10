import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState, type ComponentProps, type PropsWithChildren, type ReactNode } from 'react';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text as NativeText, TextInput, View,
  useWindowDimensions, type TextProps, type TextInputProps, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../design/theme';
import { useMotion, useMotionValue } from '../design/motion';
import { materialSpring } from '../design/motion-tokens';
import { MotionPressable } from './motion-pressable';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import { useScreenInteraction } from '../features/experiments/screen-lifecycle';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export { Ionicons as Icon };
export type Notify = (message: string, undo?: () => void) => void;

const typeSize = {
  display: 43, title: 34, heading: 23, body: 16, label: 14, caption: 12,
};

export function Text({ variant = 'body', muted, strong, style, ...props }: TextProps & {
  variant?: keyof typeof typeSize; muted?: boolean; strong?: boolean;
}) {
  const { colors, fontFamily, strongFamily, fontScale } = useTheme();
  const emphasized = strong || variant === 'title' || variant === 'heading' || variant === 'display';
  return (
    <NativeText {...props} style={[
      { color: muted ? colors.onSurfaceVariant : colors.onSurface, fontSize: typeSize[variant] * fontScale,
        fontFamily: emphasized ? strongFamily : fontFamily,
        fontWeight: emphasized && (!strongFamily || strongFamily !== 'RobotoStrong') ? '600' : '400' },
      style,
    ]} />
  );
}

export function Heading({ title, end, onBack }: { title: string; end?: ReactNode; onBack?: () => void }) {
  const theme = useTheme();
  const [endWidth, setEndWidth] = useState(48);
  if (theme.components.headingStyle === 'center') return <View style={[styles.heading, { paddingHorizontal: theme.space + 4 }]}>
    <View style={{ width: Math.max(48, endWidth) }}>{onBack && <IconButton name="arrow-back" label="Назад" onPress={onBack} />}</View>
    <Text variant={onBack ? 'heading' : 'title'} accessibilityRole="header" numberOfLines={2} style={[styles.flex, { textAlign: 'center' }]}>{title}</Text>
    <View style={{ width: Math.max(48, endWidth), alignItems: 'flex-end' }}><View onLayout={(event) => setEndWidth(event.nativeEvent.layout.width)}>{end}</View></View>
  </View>;
  return (
    <View style={[styles.heading, { paddingHorizontal: theme.space + 4 }]}>
      {onBack && <IconButton name="arrow-back" label="Назад" onPress={onBack} />}
      <Text variant={onBack || theme.components.headingStyle === 'compact' ? 'heading' : 'title'} accessibilityRole="header"
        style={styles.flex}>{title}</Text>
      {end}
    </View>
  );
}

export function IconButton({ name, label, onPress, tonal = false, disabled = false }: {
  name: IconName; label: string; onPress: () => void; tonal?: boolean; disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <MotionPressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [styles.iconButton, {
        backgroundColor: tonal || pressed ? colors.secondaryContainer : 'transparent', opacity: disabled ? 0.38 : 1,
      }]}>
      <Ionicons name={name} size={22} color={tonal ? colors.onSecondaryContainer : colors.onSurface} />
    </MotionPressable>
  );
}

export function Button({ label, onPress, icon, variant = 'primary', disabled, danger = false, large = false }: {
  label: string; onPress: () => void; icon?: IconName; variant?: 'primary' | 'tonal' | 'plain' | 'outlined'; disabled?: boolean; danger?: boolean; large?: boolean;
}) {
  const { colors, components } = useTheme();
  const background = danger ? variant === 'primary' ? colors.error : colors.errorContainer
    : { primary: colors.primary, tonal: colors.secondaryContainer, plain: 'transparent', outlined: 'transparent' }[variant];
  const foreground = danger ? variant === 'primary' ? colors.onError : colors.onErrorContainer
    : { primary: colors.onPrimary, tonal: colors.onSecondaryContainer, plain: colors.primary, outlined: colors.primary }[variant];
  return (
    <MotionPressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
      expressive={components.actionButtonShape === 'expressive'}
      style={({ pressed }) => [styles.button, { backgroundColor: background,
        minHeight: large ? 56 : 46,
        borderRadius: components.actionButtonShape === 'rounded' ? 14 : 28,
        borderWidth: variant === 'outlined' ? 1 : 0, borderColor: colors.outline,
        opacity: disabled ? 0.42 : pressed ? 0.76 : 1 }]}>
      {icon && <Ionicons name={icon} size={19} color={foreground} />}
      <Text variant="label" strong style={{ color: foreground, flexShrink: 1 }}>{label}</Text>
    </MotionPressable>
  );
}

export function Surface({ style, importance = 'secondary', ...props }: ViewProps & { importance?: 'primary' | 'secondary' }) {
  const { colors, radius, components } = useTheme();
  const outlined = components.surfaceStyle === 'outlined' || (components.surfaceStyle === 'mixed' && importance === 'secondary');
  return <View {...props} style={[{ backgroundColor: outlined ? 'transparent' : colors.surfaceContainer,
    borderWidth: outlined ? 1 : 0, borderColor: colors.outlineVariant, borderRadius: radius, padding: 16, gap: 8 }, style]} />;
}

export function Input({ style, ...props }: TextInputProps) {
  const { colors, fontScale, fontFamily, components } = useTheme();
  const [focused, setFocused] = useState(false);
  const outlined = components.textFieldStyle === 'outlined';
  return (
    <TextInput placeholderTextColor={colors.onSurfaceVariant} selectionColor={colors.primary} {...props}
      onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
      style={[styles.input, { color: colors.onSurface, backgroundColor: outlined ? 'transparent' : colors.surfaceElevated,
        borderRadius: components.textFieldStyle === 'capsule' ? 28 : 14, borderWidth: 1,
        borderColor: focused ? colors.primary : outlined ? colors.outline : 'transparent',
        fontFamily, fontSize: 16 * fontScale }, style]} />
  );
}

export function Chip({ title, selected, onPress }: { title: string; selected?: boolean; onPress: () => void }) {
  const { colors, components } = useTheme();
  const expressive = components.interactiveChipStyle === 'expressive';
  const outlined = components.interactiveChipStyle === 'outlined';
  const selection = useMotionValue(selected ? 1 : 0, 'fastSpatial', 'morph');
  const morphStyle = useAnimatedStyle(() => ({ borderRadius: expressive ? 26 - selection.get() * 14 : 26 }));
  const foreground = selected ? expressive ? colors.onPrimary : outlined ? colors.primary : colors.onSecondaryContainer : colors.onSurface;
  return (
    <MotionPressable accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={title} onPress={onPress}
      motionStyle={morphStyle}
      style={({ pressed }) => [styles.chip, { borderColor: outlined ? selected ? colors.primary : colors.outline : 'transparent',
        backgroundColor: selected && expressive ? colors.primary : (selected && !outlined) || pressed ? colors.secondaryContainer : 'transparent' }]}>
      {selected && <Ionicons name="checkmark" size={16} color={foreground} />}
      <Text variant="label" style={{ color: foreground }}>{title}</Text>
    </MotionPressable>
  );
}

export function Sheet({ visible, title, onClose, children, presentation = 'sheet' }: PropsWithChildren<{
  visible: boolean; title: string; onClose: () => void; presentation?: 'sheet' | 'dialog';
}>) {
  useScreenInteraction(visible);
  const { colors, components } = useTheme();
  const { enabled, speed, character } = useMotion();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const dim = useSharedValue(0);
  const drag = useSharedValue(0);
  const isDialog = presentation === 'dialog';
  const floating = !isDialog && components.sheetStyle === 'floating';
  const expressive = isDialog ? components.dialogStyle === 'expressive' : components.sheetStyle === 'expressive';
  const spatial = useMemo(() => materialSpring(isDialog ? 'fastSpatial' : 'spatial', speed, character), [character, speed, isDialog]);
  const effects = useMemo(() => materialSpring(isDialog ? 'fastEffects' : 'effects', speed), [speed, isDialog]);
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    if (!mounted) return;
    const target = visible ? 1 : 0;
    progress.set(enabled ? withSpring(target, { ...spatial, overshootClamping: !visible }, (finished) => {
      if (finished && !visible) scheduleOnRN(setMounted, false);
    }) : target);
    if (!enabled) {
      dim.set(target);
      if (!visible) queueMicrotask(() => setMounted(false));
    } else {
      dim.set(withSpring(target, effects));
    }
    return () => { cancelAnimation(progress); cancelAnimation(dim); };
  }, [visible, mounted, enabled, speed, progress, dim, spatial, effects]);
  const dismiss = usePanGesture({
    enabled: !isDialog, activeOffsetY: 6, failOffsetX: [-18, 18],
    onUpdate(event) { 'worklet'; drag.set(Math.max(0, event.translationY)); },
    onDeactivate(event) { 'worklet';
      if (!event.canceled && (event.translationY > 70 || event.velocityY > 700)) scheduleOnRN(onClose);
      drag.set(enabled ? withSpring(0, spatial) : 0);
    },
  });
  const sheetMotion = useAnimatedStyle(() => isDialog
    ? { opacity: Math.max(0, Math.min(1, progress.get())), transform: [{ scale: 0.92 + progress.get() * 0.08 }] }
    : { transform: [{ translateY: (1 - progress.get()) * height + drag.get() }] });
  const scrimMotion = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, dim.get())) * 0.25 }));
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={mounted} transparent animationType="none"
      onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardAvoidingView style={[styles.modal, { justifyContent: isDialog ? 'center' : 'flex-end' }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, scrimMotion]}>
          <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Animated.View accessibilityViewIsModal style={[styles.sheet, sheetMotion, { backgroundColor: colors.surfaceContainer,
          width: isDialog || floating ? '92%' : '100%', maxWidth: isDialog ? 420 : 580,
          marginBottom: floating ? Math.max(insets.bottom, 12) : 0,
          borderTopLeftRadius: expressive ? 40 : 28, borderTopRightRadius: expressive ? 14 : 28,
          borderBottomLeftRadius: isDialog || floating || expressive ? 28 : 0,
          borderBottomRightRadius: isDialog || floating || expressive ? 28 : 0,
          paddingBottom: isDialog || floating ? 16 : Math.max(insets.bottom, 14), paddingLeft: Math.max(insets.left, 16),
          paddingRight: Math.max(insets.right, 16) }]}>
          {!isDialog && <GestureDetector gesture={dismiss} touchAction="none"><View testID="sheet-drag-handle" style={{ minHeight: 44, justifyContent: 'center' }}>
            <View style={[styles.handle, { backgroundColor: colors.outline }]} />
          </View></GestureDetector>}
          <View style={styles.sheetTitle}>
            <Text variant="heading" accessibilityRole="header" style={styles.flex}>{title}</Text>
            <IconButton name="close" label="Закрыть" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.sheetContent,
            expressive && { gap: 4, padding: 8, borderRadius: 22, backgroundColor: colors.surfaceElevated }]}>{children}</ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

export function ConfirmationDialog({ visible, title, detail, actionLabel = 'Подтвердить', onConfirm, onClose, danger = false }: {
  visible: boolean; title: string; detail: string; actionLabel?: string; onConfirm: () => void; onClose: () => void; danger?: boolean;
}) {
  return <Sheet visible={visible} title={title} onClose={onClose} presentation="dialog">
    <ConfirmationContent detail={detail} actionLabel={actionLabel} onConfirm={onConfirm} onClose={onClose} danger={danger} />
  </Sheet>;
}

export function ConfirmationContent({ detail, actionLabel = 'Подтвердить', onConfirm, onClose, danger = false }: {
  detail: string; actionLabel?: string; onConfirm: () => void; onClose: () => void; danger?: boolean;
}) {
  const { colors, components } = useTheme();
  return <>
    {components.dialogStyle !== 'compact' && <View style={{ alignSelf: 'flex-start', padding: 12, borderRadius: 20,
      backgroundColor: danger ? colors.errorContainer : colors.secondaryContainer }}>
      <Ionicons name={danger ? 'warning-outline' : 'help-circle-outline'} size={components.dialogStyle === 'expressive' ? 32 : 24}
        color={danger ? colors.onErrorContainer : colors.onSecondaryContainer} />
    </View>}
    <Text>{detail}</Text>
    <Button label={actionLabel} danger={danger} large={components.dialogStyle === 'expressive'} onPress={() => { onClose(); onConfirm(); }} />
    <Button label="Отмена" variant="plain" onPress={onClose} />
  </>;
}

export function ActionRow({ icon, label, detail, onPress, disabled, decorativeIcon = false }: {
  icon: IconName; label: string; detail?: string; onPress: () => void; disabled?: boolean; decorativeIcon?: boolean;
}) {
  const { colors, rowHeight, components } = useTheme();
  return (
    <MotionPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, { minHeight: rowHeight, backgroundColor: colors.surfaceElevated,
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}>
      {(!decorativeIcon || components.showSettingsIcons) && <Ionicons name={icon} size={21} color={colors.primary} />}
      <View style={styles.flex}>
        <Text>{label}</Text>
        {detail && <Text variant="caption" muted>{detail}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={17} color={colors.onSurfaceVariant} />
    </MotionPressable>
  );
}

export const shared = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  column: { gap: 10 },
  flex: { flex: 1, minWidth: 0 },
});

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 66, paddingTop: 6, paddingBottom: 8 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  button: { minHeight: 46, justifyContent: 'center', alignItems: 'center', flexDirection: 'row',
    gap: 8, paddingVertical: 10, paddingHorizontal: 17, borderRadius: 28 },
  input: { borderRadius: 14, minHeight: 50, paddingHorizontal: 14, paddingVertical: 10 },
  chip: { flexDirection: 'row', minHeight: 44, alignItems: 'center', gap: 6, borderRadius: 26,
    paddingHorizontal: 13, paddingVertical: 6, borderWidth: 1, maxWidth: '100%' },
  modal: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 580, maxHeight: '85%', paddingTop: 10, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { width: 32, height: 4, borderRadius: 2, alignSelf: 'center' },
  sheetTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 6, paddingLeft: 3 },
  sheetContent: { gap: 8, paddingTop: 8, paddingBottom: 8 },
  action: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 12, paddingVertical: 8, borderRadius: 12 },
});
