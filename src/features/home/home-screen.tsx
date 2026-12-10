import { UnloadableContent, useGestureRetention } from '../experiments/screen-lifecycle';
import { RetainedScrollView } from '../experiments/retained-scroll';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { sliderCommand, type ConnectionState } from '../../adapters/connection';
import { Button, Heading, Icon, Surface, Text, shared } from '../../components/ui';
import { useTheme } from '../../design/theme';
import type { Preferences } from '../settings/settings-state';
import { useMotion, useMotionValue } from '../../design/motion';
import { materialSpring } from '../../design/motion-tokens';
import { MotionPressable } from '../../components/motion-pressable';
import { vpnErrorMessages, type VpnErrorCode } from '../../adapters/vpn-errors';
import { useScrollNavigation } from '../../components/scroll-navigation';

const statuses = {
  disconnected: 'Не подключено', connecting: 'Подключение…', connected: 'Подключено',
  reconnecting: 'Переподключение…', disconnecting: 'Отключение…', error: 'Ошибка подключения',
};

type Props = {
  preferences: Preferences;
  connection: ConnectionState;
  profile: { name: string; protocol: string; flag?: string; address: string } | null;
  offline: boolean;
  onToggle: () => void;
  onProfiles: () => void;
  onDiagnostics: () => void;
  demo: boolean;
};

export function HomeScreen({ preferences, connection, profile, offline, onToggle, onProfiles, onDiagnostics, demo }: Props) {
  const { colors, space, radius } = useTheme();
  const { report } = useScrollNavigation();
  const [errorVisible, setErrorVisible] = useState(false);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) setErrorVisible(connection.phase === 'error'); });
    const timer = connection.phase === 'error' ? setTimeout(() => setErrorVisible(false), 6000) : undefined;
    return () => { active = false; clearTimeout(timer); };
  }, [connection]);
  const connected = connection.phase === 'connected';
  const disabled = !profile || (offline && !connected) || connection.phase === 'disconnecting';
  const blocks = {
    connection: <ConnectionControl preferences={preferences} state={connection} disabled={disabled} onToggle={onToggle} />,
    status: <View style={styles.status} accessibilityLiveRegion="polite">
      <View style={shared.row}>
        <View style={[styles.dot, { backgroundColor: connected ? colors.success
          : connection.phase === 'error' ? colors.error : colors.outline }]} />
        <Text variant="heading">{statuses[connection.phase]}</Text>
      </View>
    </View>,
    server: (
      <MotionPressable accessibilityRole="button" onPress={onProfiles}
        accessibilityLabel={profile ? `Активный профиль ${profile.name}. Открыть профили` : 'Выбрать или добавить профиль'}
        style={({ pressed }) => [styles.server, {
          borderRadius: radius, paddingVertical: preferences.serverCardStyle === 'expressive' ? 19 : 12,
          backgroundColor: preferences.serverCardStyle === 'minimal' ? colors.surface : colors.surfaceContainer,
          borderColor: colors.outlineVariant, borderWidth: preferences.serverCardStyle === 'minimal' ? 1 : 0,
          opacity: pressed ? 0.7 : 1,
        }]}>
        <View style={[styles.serverIcon, { backgroundColor: colors.secondaryContainer, borderRadius: Math.min(16, radius) }]}>
          {profile?.flag ? <Text style={{ fontSize: 24 }}>{profile.flag}</Text>
            : <Icon name={profile ? 'server-outline' : 'add-outline'} size={23} color={colors.onSecondaryContainer} />}
        </View>
        <View style={shared.flex}>
          <Text variant="caption" muted>{profile ? 'Активный профиль' : 'Профиль не выбран'}</Text>
          <Text strong numberOfLines={2}>{profile?.name ?? 'Выбрать или добавить'}</Text>
          {profile && <Text variant="caption" muted>{profile.protocol}</Text>}
        </View>
        <Icon name="chevron-forward" size={18} color={colors.onSurfaceVariant} />
      </MotionPressable>
    ),
  };

  const wide = preferences.buttonStyle === 'wide';
  return (
    <UnloadableContent><View style={styles.flex}>
      <Heading title="Kivora" end={
        <View style={[styles.demo, { backgroundColor: colors.secondaryContainer }]}>
          <Icon name={demo ? 'flask-outline' : 'shield-checkmark-outline'} size={15} color={colors.onSecondaryContainer} />
          <Text variant="caption" strong style={{ color: colors.onSecondaryContainer }}>{demo ? 'Демо VPN' : 'VPN'}</Text>
        </View>
      } />
      <RetainedScrollView retentionKey="home" onScroll={(event) => report('home', event.nativeEvent.contentOffset.y)} scrollEventThrottle={64} style={styles.flex} contentContainerStyle={[styles.content, { paddingHorizontal: space + 4 }]}>
        {offline && <Surface style={[shared.row, { backgroundColor: colors.errorContainer, paddingVertical: 9 }]}>
          <Icon name="cloud-offline-outline" size={19} color={colors.onErrorContainer} />
          <Text variant="label" style={{ color: colors.onErrorContainer }}>Нет подключения к интернету</Text>
        </Surface>}
        <View style={styles.center}>
          {preferences.homeOrder.filter((key) => key === 'connection' ? !wide : !preferences.hiddenHome.includes(key))
            .map((key) => <View key={key} style={styles.module}>{blocks[key]}</View>)}
          {connection.phase === 'error' && errorVisible && <ErrorNotice key={connection.error} offline={connection.error === 'offline'}
            code={connection.nativeCode}
            onDiagnostics={onDiagnostics} />}
        </View>
        {wide && blocks.connection}
      </RetainedScrollView>
    </View></UnloadableContent>
  );
}

function ErrorNotice({ offline, code, onDiagnostics }: { offline: boolean; code?: VpnErrorCode; onDiagnostics: () => void }) {
  const { colors } = useTheme();
  return <Surface style={{ backgroundColor: colors.errorContainer, alignSelf: 'stretch' }}>
    <Text strong style={{ color: colors.onErrorContainer }}>
      {offline ? 'Соединение прервано' : 'Не удалось подключиться'}
    </Text>
    {code && <Text variant="caption" style={{ color: colors.onErrorContainer }}>{vpnErrorMessages[code]}</Text>}
    <Button label="Открыть журнал" onPress={onDiagnostics} icon="reader-outline" variant="plain" />
  </Surface>;
}

function ConnectionControl({ preferences, state, disabled, onToggle }: {
  preferences: Preferences; state: ConnectionState; disabled: boolean; onToggle: () => void;
}) {
  const { colors, radius } = useTheme();
  const connected = state.phase === 'connected';
  const cancellable = state.phase === 'connecting' || state.phase === 'reconnecting';
  const loading = cancellable || state.phase === 'disconnecting';
  const action = cancellable ? 'Отменить подключение' : connected ? 'Отключиться' : 'Подключиться';
  const label = state.phase === 'disconnecting' ? 'Отключение…' : action;
  const color = disabled && !loading ? colors.onSurfaceVariant : connected ? colors.onPrimary : colors.onPrimaryContainer;
  const fill = disabled && !loading ? colors.surfaceElevated : connected ? colors.primary : colors.primaryContainer;
  const height = preferences.buttonStyle === 'wide' ? Math.round(preferences.buttonSize * 0.40 + 10) : preferences.buttonSize;
  const shape = useMotionValue(connected ? 1 : 0, 'fastSpatial', 'morph');
  const effects = useMotionValue(connected ? 1 : 0, 'fastEffects', 'morph');
  const [pressed, setPressed] = useState(false);
  const pressure = useMotionValue(pressed ? 1 : 0, 'fastSpatial', 'press');
  const wide = preferences.buttonStyle === 'wide';
  const circle = preferences.buttonStyle === 'circle';
  const powerStyle = useAnimatedStyle(() => ({
    borderRadius: circle || wide ? height / 2 : height * (0.31 + shape.get() * 0.19) - pressure.get() * height * 0.06,
    backgroundColor: disabled && !loading ? colors.surfaceElevated
      : interpolateColor(Math.max(0, Math.min(1, effects.get())), [0, 1], [colors.primaryContainer, colors.primary]),
    transform: [{ scale: 1 - pressure.get() * 0.055 }],
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressure.get() * 0.08 }],
  }));

  if (preferences.buttonStyle === 'slider') {
    return <ConnectionSlider disabled={disabled} label={label} connected={connected} loading={loading}
      cancellable={cancellable} height={height} onToggle={onToggle} />;
  }

  return (
    <View style={wide ? styles.wideArea : styles.powerArea}>
      {!wide && <View pointerEvents="none" style={[styles.halo, {
        width: height + 54, height: height + 54, borderRadius: circle ? height : Math.max(radius + 23, height * 0.45),
        backgroundColor: colors.surfaceContainer,
      }]} />}
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy: loading }}
        disabled={disabled} onPress={onToggle} onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)}
        style={{ alignSelf: wide ? 'stretch' : 'center' }}>
        <Animated.View style={[styles.power, {
          flexDirection: cancellable && !wide ? 'column' : 'row',
          height, width: wide ? '100%' : height, backgroundColor: fill,
        }, powerStyle]}>
          {loading ? <ActivityIndicator size={wide ? 'small' : 'large'} color={color} />
            : <Animated.View style={iconStyle}><Icon name="power-outline" size={wide ? 25 : Math.round(height * 0.34)} color={color} /></Animated.View>}
          {(wide || cancellable) && <Text strong variant="label" style={{ color }}>{cancellable ? 'Отмена' : label}</Text>}
        </Animated.View>
      </Pressable>
    </View>
  );
}

function ConnectionSlider({ disabled, label, connected, loading, cancellable, height, onToggle }: {
  disabled: boolean; label: string; connected: boolean; loading: boolean; cancellable: boolean;
  height: number; onToggle: () => void;
}) {
  const { colors } = useTheme();
  const { enabled, speed, character } = useMotion('morph');
  const { track, enabled: retain } = useGestureRetention();
  const spring = materialSpring('fastSpatial', speed, character);
  const [width, setWidth] = useState(0);
  const trackHeight = Math.round(height * 0.29 + 20);
  const thumb = trackHeight - 10;
  const travel = Math.max(0, width - thumb - 10);
  const anchor = useMotionValue(connected ? travel : 0, 'fastSpatial', 'morph');
  const start = connected ? travel : 0;
  const offset = useSharedValue(0);
  useEffect(() => { offset.set(0); }, [connected, offset, travel]);
  const submit = (translation: number) => {
    if (sliderCommand(translation, travel, connected)) onToggle();
  };
  const drag = usePanGesture({
    enabled: !disabled && !loading, activeOffsetX: [-6, 6], failOffsetY: [-16, 16],
    onActivate() { 'worklet'; if (retain) scheduleOnRN(track, true); },
    onUpdate(event) {
      'worklet';
      offset.set(Math.max(-start, Math.min(travel - start, event.translationX)));
    },
    onDeactivate(event) {
      'worklet';
      if (retain) scheduleOnRN(track, false);
      if (!event.canceled) scheduleOnRN(submit, event.translationX);
      offset.set(enabled ? withSpring(0, spring) : 0);
    },
  });
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, Math.min(travel, anchor.get() + offset.get())) }] }));
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.track, {
      height: trackHeight, borderRadius: trackHeight / 2, backgroundColor: colors.surfaceElevated,
    }]}>
      <View pointerEvents="none" style={styles.trackLabel}>
        <Text variant="caption" muted adjustsFontSizeToFit numberOfLines={1}>{connected ? '‹  Сдвиньте влево' : 'Сдвиньте вправо  ›'}</Text>
      </View>
      <Animated.View style={[styles.thumb, moving, { width: thumb, height: thumb, borderRadius: thumb / 2,
        backgroundColor: disabled ? colors.surfaceContainer : colors.primary }]}>
        <GestureDetector gesture={drag} touchAction="pan-y">
          <Pressable style={styles.thumbHit} accessibilityRole="button" accessibilityLabel={label}
            accessibilityActions={[{ name: 'activate', label }]} accessibilityState={{ disabled, busy: loading }}
            disabled={disabled}
            onAccessibilityTap={onToggle}
            onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === 'activate') onToggle(); }}
            onPress={cancellable ? onToggle : undefined}>
            {loading ? <ActivityIndicator color={disabled ? colors.onSurfaceVariant : colors.onPrimary} />
              : <Icon name="power-outline" size={23} color={disabled ? colors.onSurfaceVariant : colors.onPrimary} />}
          </Pressable>
        </GestureDetector>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, gap: 12, paddingVertical: 14 },
  center: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 22, paddingVertical: 12 },
  module: { alignSelf: 'stretch', alignItems: 'center' },
  demo: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, paddingVertical: 8, gap: 6, borderRadius: 24 },
  status: { alignItems: 'center', paddingHorizontal: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  server: { flexDirection: 'row', alignItems: 'center', marginTop: 6, width: '100%', maxWidth: 470, gap: 13, paddingHorizontal: 13 },
  serverIcon: { width: 47, height: 47, alignItems: 'center', justifyContent: 'center' },
  wideArea: { width: '100%', maxWidth: 470, alignSelf: 'center', marginBottom: 8 },
  powerArea: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', padding: 27 },
  halo: { position: 'absolute' },
  power: { alignItems: 'center', justifyContent: 'center', gap: 9 },
  track: { width: '100%', maxWidth: 330, justifyContent: 'center' },
  trackLabel: { alignItems: 'center', marginHorizontal: 63 },
  thumb: { position: 'absolute', left: 5, top: 5, overflow: 'hidden' },
  thumbHit: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
