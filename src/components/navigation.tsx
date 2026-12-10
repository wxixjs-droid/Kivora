import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '../design/theme';
import { tabs, type Tab } from '../domain/tabs';
import type { Preferences } from '../features/settings/settings-state';
import { Icon, Text, type IconName } from './ui';
import { MotionPressable } from './motion-pressable';
import { useMotion, useMotionValue } from '../design/motion';
import { useScrollNavigation } from './scroll-navigation';
import { useExperiments } from '../features/experiments/experiment-context';
import { useTabTransition } from '../features/experiments/interactive-tabs';
import { materialSpring } from '../design/motion-tokens';

const entries: Record<Tab, { label: string; icon: IconName; selected: IconName }> = {
  home: { label: 'Главная', icon: 'home-outline', selected: 'home' },
  profiles: { label: 'Профили', icon: 'layers-outline', selected: 'layers' },
  statistics: { label: 'Статистика', icon: 'stats-chart-outline', selected: 'stats-chart' },
  settings: { label: 'Настройки', icon: 'settings-outline', selected: 'settings' },
};

function NavigationItem({ item, active, floating, rowLabel, labels, height, onChange }: {
  item: Tab; active: boolean; floating: boolean; rowLabel: boolean; labels: 'always' | 'active' | 'icons';
  height: number; onChange: (tab: Tab) => void;
}) {
  const { colors } = useTheme();
  const { preview, progress } = useTabTransition();
  const from = preview?.from === item;
  const to = preview?.to === item;
  const transitioning = preview !== null;
  const { label, icon, selected } = entries[item];
  const [labelWidth, setLabelWidth] = useState(0);
  const show = labels === 'always' || (labels === 'active' && active);
  const expand = useMotionValue(show && rowLabel ? Math.min(110, labelWidth) + 12 : 0, 'fastSpatial', 'transitions');
  const selection = useMotionValue(active ? 1 : 0, 'fastEffects', 'transitions');
  const pillStyle = useAnimatedStyle(() => ({
    width: rowLabel ? 44 + (transitioning ? (Math.min(110, labelWidth) + 12) * (from ? 1 - progress.get() : to ? progress.get() : 0) : expand.get()) : 44,
    backgroundColor: interpolateColor(Math.max(0, Math.min(1, transitioning ? from ? 1 - progress.get() : to ? progress.get() : 0 : selection.get())), [0, 1], [colors.surfaceElevated, colors.secondaryContainer]),
  }));
  const labelStyle = useAnimatedStyle(() => {
    const extent = transitioning ? (Math.min(110, labelWidth) + 12) * (from ? 1 - progress.get() : to ? progress.get() : 0) : expand.get();
    return { width: Math.max(0, extent - 8), opacity: Math.max(0, Math.min(1, extent / 20)) };
  });
  const bottomLabel = useAnimatedStyle(() => ({ opacity: labels === 'always' ? 1 : transitioning ? from ? 1 - progress.get() : to ? progress.get() : 0 : active ? 1 : 0 }));
  return <MotionPressable onPress={() => onChange(item)} accessibilityRole="tab" accessibilityLabel={label} aria-selected={active} accessibilityState={{ selected: active }}
    style={[styles.item, { minHeight: Math.max(44, height - (floating ? 8 : 0)), flex: rowLabel ? undefined : 1, minWidth: rowLabel ? 44 : 0 }]}>
    <Animated.View style={[styles.indicator, { height: rowLabel || labels === 'icons' ? 40 : height <= 48 ? 24 : 30 }, pillStyle]}>
      <Icon name={active ? selected : icon} size={height <= 48 && labels !== 'icons' ? 19 : 21} color={active ? colors.onSecondaryContainer : colors.onSurfaceVariant} />
      {rowLabel && <Animated.View style={[{ overflow: 'hidden' }, labelStyle]}><Text variant="caption" strong numberOfLines={1}
        style={{ color: colors.onSecondaryContainer }}>{label}</Text></Animated.View>}
    </Animated.View>
    {rowLabel && <Text variant="caption" strong accessible={false} pointerEvents="none" onLayout={(event) => setLabelWidth(event.nativeEvent.layout.width)}
      style={{ position: 'absolute', opacity: 0 }}>{label}</Text>}
    {!rowLabel && labels !== 'icons' && <Animated.View style={[{ maxWidth: '100%' }, bottomLabel]}><Text variant="caption" strong={active} muted={!active} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
      style={{ textAlign: 'center', paddingHorizontal: 2, maxWidth: '100%' }}>{label}</Text></Animated.View>}
  </MotionPressable>;
}

export function Navigation({ tab, onChange, preferences: p }: { tab: Tab; onChange: (tab: Tab) => void; preferences: Preferences }) {
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const { hidden } = useScrollNavigation();
  const { flags } = useExperiments();
  const { enabled: interactive, width: contentWidth, progress, begin, settle, finish, request, settling } = useTabTransition();
  const { speed, character } = useMotion('transitions');
  const dragDirection = useSharedValue(0);
  const floating = p.navigation !== 'standard';
  const labels = p.navigationLabels ?? (floating ? 'active' : 'always');
  const height = { compact: 48, standard: 64, large: 80 }[p.navigationSize];
  const rowLabel = floating && labels === 'active' && width >= 360 && fontScale <= 1.35;
  const reveal = useMotionValue(hidden ? 0 : 1, 'fastSpatial', 'transitions');
  const motion = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, reveal.get())), transform: [{ translateY: (1 - reveal.get()) * (height + 16) }] }));
  const pan = usePanGesture({
    enabled: (flags.swipeTabs || flags.interactiveTabs) && !hidden && !settling, activeOffsetX: [-25, 25], failOffsetY: [-15, 15],
    onActivate: () => {
      'worklet';
      dragDirection.set(0);
    },
    onUpdate: (event) => {
      'worklet';
      if (!interactive) return;
      let direction = dragDirection.get();
      if (!direction && Math.abs(event.translationX) >= 1) {
        const nextDirection = event.translationX < 0 ? 1 : -1;
        if (!tabs[tabs.indexOf(tab) + nextDirection]) return;
        direction = nextDirection;
        dragDirection.set(nextDirection);
        scheduleOnRN(begin, nextDirection);
      }
      if (direction) progress.set(Math.max(0, Math.min(1, -event.translationX * direction / contentWidth)));
    },
    onDeactivate: (event) => {
      'worklet';
      const direction = dragDirection.get();
      if (interactive) {
        if (!direction) return;
        const commit = !event.canceled && (progress.get() >= 0.28 || (progress.get() > 0.04 && -event.velocityX * direction > 700));
        scheduleOnRN(settle);
        progress.set(withSpring(commit ? 1 : 0, { ...materialSpring('fastSpatial', speed, character), overshootClamping: true,
          velocity: -event.velocityX * direction / contentWidth }, (finished) => { if (finished) scheduleOnRN(finish, commit); }));
        dragDirection.set(0);
        return;
      }
      if (event.canceled || Math.abs(event.translationX) < 52) return;
      const next = tabs[tabs.indexOf(tab) + (event.translationX < 0 ? 1 : -1)];
      if (next) scheduleOnRN(onChange, next);
    },
  });
  const button = (item: Tab) => <NavigationItem key={item} item={item} active={item === tab} floating={floating} rowLabel={rowLabel} labels={labels} height={height} onChange={request} />;
  const pill = { backgroundColor: colors.surfaceElevated, flex: rowLabel ? undefined : 1, height, paddingHorizontal: 4, paddingVertical: height <= 48 ? 0 : 4 };
  return <GestureDetector gesture={pan} touchAction="pan-y"><Animated.View accessibilityRole="tablist" accessibilityElementsHidden={hidden}
    importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} pointerEvents={hidden ? 'none' : 'auto'}
    style={[styles.navigation, { minHeight: height, paddingVertical: 0 }, floating ? { gap: 7, marginHorizontal: 8, paddingVertical: 4 } : {
      backgroundColor: colors.surfaceContainer, borderTopColor: colors.outlineVariant, borderTopWidth: StyleSheet.hairlineWidth,
    }, motion]}>
    {p.navigation === 'split' ? <>
      <View style={[styles.pill, pill, !rowLabel && { flex: 3 }]}>{tabs.slice(0, 3).map(button)}</View>
      <View style={[styles.pill, pill]}>{button('settings')}</View>
    </> : floating ? <View style={[styles.pill, pill]}>{tabs.map(button)}</View> : tabs.map(button)}
  </Animated.View></GestureDetector>;
}

const styles = StyleSheet.create({
  navigation: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  pill: { flexDirection: 'row', borderRadius: 40, alignItems: 'center' },
  item: { alignItems: 'center', justifyContent: 'center', gap: 1 },
  indicator: { borderRadius: 21, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 },
});
