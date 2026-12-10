import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useMotionValue } from '../design/motion';
import { useTheme } from '../design/theme';
import { IconButton, Input } from './ui';

export function SettingsSearch({ open, query, onChange, onOpen, onClose }: {
  open: boolean; query: string; onChange: (value: string) => void; onOpen: () => void; onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const extent = useMotionValue(open ? Math.min(width, 520) - 48 : 48, 'spatial', 'transitions');
  const shape = useMotionValue(open ? 16 : 24, 'fastSpatial', 'morph');
  const style = useAnimatedStyle(() => ({ width: extent.get(), borderRadius: shape.get() }));
  return <Animated.View style={[{ height: 50, overflow: 'hidden', backgroundColor: colors.secondaryContainer }, style]}>
    {open && <Input accessibilityLabel="Поиск настроек" autoFocus placeholder="Найти настройку" value={query} onChangeText={onChange}
      style={{ position: 'absolute', width: Math.min(width, 520) - 48, paddingRight: 48, backgroundColor: 'transparent' }} />}
    <View style={{ position: 'absolute', right: 0, top: 1 }}>
      <IconButton name={open ? 'close' : 'search-outline'} label={open ? 'Закрыть поиск' : 'Поиск настроек'}
        onPress={open ? onClose : onOpen} />
    </View>
  </Animated.View>;
}
