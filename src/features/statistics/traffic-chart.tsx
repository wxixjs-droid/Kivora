import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import Animated, { useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';
import { materialSpring } from '../../design/motion-tokens';
import { useMotion } from '../../design/motion';
import { Text, shared } from '../../components/ui';
import { useTheme } from '../../design/theme';
import type { Preferences } from '../settings/settings-state';
import { formatBytes, type Bucket, type Period } from './model';
import { trafficBars, type BarLayout } from './bar-layout';
import { useGestureRetention, useRetainedState } from '../experiments/screen-lifecycle';

const height = 130;
const AnimatedRect = Animated.createAnimatedComponent(Rect);

function TrafficBar({ x, extent, baseline, down, width, color }: { x: number; extent: number; baseline: number; down: boolean; width: number; color: string }) {
  const { enabled, speed, character } = useMotion('charts');
  const progress = useSharedValue(enabled ? 0 : 1);
  useEffect(() => {
    progress.set(enabled ? withSpring(1, materialSpring('spatial', speed, character)) : 1);
  }, [character, enabled, progress, speed]);
  const props = useAnimatedProps(() => {
    const length = Math.max(0, extent * progress.get());
    return { y: down ? baseline : baseline - length, height: length };
  });
  return <AnimatedRect animatedProps={props} x={x} width={width} rx={Math.min(5, width / 2)} fill={color} />;
}

function mark(time: number, period: Period) {
  return period === '24h' ? new Date(time).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })
    : new Date(time).toLocaleDateString('ru', { day: 'numeric', month: 'short' }).replace(/\.$/, '');
}

export const TrafficChart = memo(function TrafficChart({ buckets, chart, period, barLayout = 'stacked', cacheKey = '' }: { buckets: Bucket[]; chart: Preferences['chartStyle']; period: Period; barLayout?: BarLayout; cacheKey?: string }) {
  const { colors } = useTheme();
  const [picked, setPicked] = useRetainedState<number | undefined>(`chart/${cacheKey}/picked`, undefined);
  const { track, enabled: retain } = useGestureRetention();
  const [width, setWidth] = useState(280);
  const maximum = Math.max(1, ...buckets.map(({ rxBytes, txBytes }) => rxBytes + txBytes));
  const column = width / buckets.length;
  const y = (value: number) => height - 4 - ((height - 15) * value / maximum);
  const x = (index: number) => column * (index + 0.5);
  const points = buckets.map(({ rxBytes, txBytes }, index) => `${x(index)} ${y(rxBytes + txBytes)}`);
  const active = picked ?? buckets.findLastIndex(({ samples }) => samples > 0);
  const bucket = buckets[active];
  function pick(at: number) {
    setPicked(Math.min(buckets.length - 1, Math.max(0, Math.floor(at / column))));
  }
  const tap = useTapGesture({
    onDeactivate(event) {
      'worklet';
      if (!event.canceled) scheduleOnRN(pick, event.x);
    },
  });
  const drag = usePanGesture({
    activeOffsetX: [-6, 6], failOffsetY: [-12, 12],
    onActivate() { 'worklet'; if (retain) scheduleOnRN(track, true); },
    onDeactivate() { 'worklet'; if (retain) scheduleOnRN(track, false); },
    onUpdate(event) {
      'worklet';
      scheduleOnRN(pick, event.x);
    },
  });
  const gesture = useCompetingGestures(drag, tap);
  const bars = trafficBars(buckets, width, height, barLayout);

  return <>
    <GestureDetector gesture={gesture} touchAction="pan-y">
    <View style={styles.chart} onLayout={(event) => {
      if (event.nativeEvent.layout.width >= buckets.length * 5) setWidth(event.nativeEvent.layout.width);
    }}
      accessible accessibilityRole="adjustable" accessibilityLabel="График локального трафика"
      accessibilityValue={{ text: bucket ? `${mark(bucket.from, period)} · ${bucket.samples ? formatBytes(bucket.rxBytes + bucket.txBytes) : 'Нет измерений'}` : 'Нет измерений' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => {
        const next = active + (event.nativeEvent.actionName === 'increment' ? 1 : -1);
        setPicked(Math.max(0, Math.min(buckets.length - 1, next)));
      }}>
      <View pointerEvents="none">
        <Svg width={width} height={height}>
          {[20, 72, height - 4].map((position) => <Line key={position} y1={position} y2={position} x1={0} x2={width}
            stroke={colors.outlineVariant} strokeWidth={0.8} />)}
          {active >= 0 && <Rect x={x(active) - column / 2 + 2} y={0} width={column - 4} height={height}
            fill={colors.primaryContainer} rx={8} opacity={0.54} />}
          {chart === 'bar' && barLayout === 'mirrored' && <Line x1={0} x2={width} y1={height / 2} y2={height / 2} stroke={colors.onSurfaceVariant} strokeWidth={1} />}
          {chart === 'bar' ? bars.map((bar) => <TrafficBar key={`${bar.bucket}/${bar.upload}`} {...bar} color={bar.upload ? colors.tertiary : colors.primary} />) : <>
            {chart === 'area' && <Path d={`M ${x(0)} ${height - 4} L ${points.join(' L ')} L ${x(buckets.length - 1)} ${height - 4} Z`}
              fill={colors.primaryContainer} />}
            <Path d={`M ${points.join(' L ')}`} fill="none" stroke={colors.primary} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
          </>}
        </Svg>
      </View>
    </View>
    </GestureDetector>
    {chart === 'bar' && <View style={shared.row}><Text variant="caption" style={{ color: colors.primary }}>↓ Приём</Text><Text variant="caption" style={{ color: colors.tertiary }}>↑ Отдача</Text></View>}
    <View style={styles.axis}>
      <Text variant="caption" muted>{mark(buckets[0].from, period)}</Text>
      <Text variant="caption" muted>{mark(buckets.at(-1)!.to, period)}</Text>
    </View>
    {bucket && <View style={[styles.selection, { borderTopColor: colors.outlineVariant }]}>
      <Text variant="caption" muted>{mark(bucket.from, period)} – {mark(bucket.to, period)}</Text>
      <View style={shared.wrap}>
        <Text variant="label" strong>↓ {bucket.samples ? formatBytes(bucket.rxBytes) : '—'}</Text>
        <Text variant="label" strong>↑ {bucket.samples ? formatBytes(bucket.txBytes) : '—'}</Text>
      </View>
      {picked !== undefined && <Pressable onPress={() => setPicked(undefined)} accessibilityRole="button"
        style={styles.reset}><Text variant="caption" style={{ color: colors.primary }}>Сбросить выбор</Text></Pressable>}
    </View>}
  </>;
});

const styles = StyleSheet.create({
  chart: { marginTop: 6, height, overflow: 'hidden' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  selection: { marginTop: 5, paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth, gap: 5 },
  reset: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
