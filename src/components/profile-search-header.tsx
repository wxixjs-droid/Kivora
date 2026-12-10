import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import Animated, { useAnimatedStyle, interpolate } from 'react-native-reanimated';
import { useMotionValue } from '../design/motion';
import { useTheme } from '../design/theme';
import { IconButton, Input, Text } from './ui';

export function ProfileSearchHeader({ open, query, onChange, onOpen, onClose, onAdd, compact = false }: {
  compact?: boolean;
  open: boolean; query: string; onChange: (value: string) => void; onOpen: () => void; onClose: () => void; onAdd: () => void;
}) {
  const { colors, space, components } = useTheme();
  const [width, setWidth] = useState(350);
  const progress = useMotionValue(open ? 1 : 0, 'spatial', 'transitions');
  const label = useMotionValue(open ? 1 : 0, 'fastEffects', 'transitions');
  const shrink = useMotionValue(compact && !open ? 1 : 0, 'fastSpatial', 'transitions');
  const centered = components.headingStyle === 'center';
  const titleStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - shrink.get() * 0.22 }], transformOrigin: centered ? 'center' : 'left center' }));
  const frame = useAnimatedStyle(() => ({ height: 66 + progress.get() * 62 }));
  const search = useAnimatedStyle(() => ({
    left: interpolate(progress.get(), [0, 1], [width - 104, 0]),
    top: interpolate(progress.get(), [0, 1], [8, 70]),
    width: interpolate(progress.get(), [0, 1], [48, width]),
    height: interpolate(progress.get(), [0, 1], [48, 54]),
    borderRadius: interpolate(progress.get(), [0, 1], [24, 22]),
  }));
  const inputStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, label.get())) }));
  return <Animated.View style={[{ marginHorizontal: space + 4 }, frame]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 66, gap: 8 }}>
      <Animated.View style={[{ flex: 1, paddingRight: 104, paddingLeft: components.headingStyle === 'center' ? 104 : 0 }, titleStyle]}><Text variant={components.headingStyle === 'compact' ? 'heading' : 'title'} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ textAlign: components.headingStyle === 'center' ? 'center' : 'left' }}>Профили</Text></Animated.View>
      <View style={{ position: 'absolute', right: 0 }}><IconButton name="add" label="Добавить профиль" tonal onPress={onAdd} /></View>
    </View>
    <Animated.View style={[{ position: 'absolute', backgroundColor: colors.surfaceElevated, overflow: 'hidden' }, search]}>
      <Animated.View pointerEvents={open ? 'auto' : 'none'} style={[{ position: 'absolute', left: 0, right: 48, top: 2 }, inputStyle]}>
        {open && <Input accessibilityLabel="Поиск по названию профиля" placeholder="Название профиля" value={query} onChangeText={onChange}
          autoFocus style={{ backgroundColor: 'transparent' }} />}
      </Animated.View>
      <View style={{ position: 'absolute', right: 0, top: open ? 3 : 0 }}>
        <IconButton name={open ? 'close' : 'search-outline'} label={open ? 'Закрыть поиск' : 'Поиск по названию'}
          onPress={open ? () => { Keyboard.dismiss(); onClose(); } : onOpen} />
      </View>
    </Animated.View>
  </Animated.View>;
}
