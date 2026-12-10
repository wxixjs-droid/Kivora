import { View } from 'react-native';
import { useTheme } from '../design/theme';
import { Text, shared } from './ui';

export function ConnectionTimer({ value }: { value: string }) {
  const { colors, components } = useTheme();
  const text = { fontVariant: ['tabular-nums'] as 'tabular-nums'[] };
  if (components.timerStyle === 'text') return <Text variant="label" style={text}>{value}</Text>;
  return <View style={[shared.row, { alignSelf: 'flex-start', borderRadius: 24, padding: components.timerStyle === 'capsule' ? 8 : 0,
    backgroundColor: components.timerStyle === 'capsule' ? colors.secondaryContainer : undefined }]} accessible accessibilityLabel={`Длительность подключения: ${value}`}>
    {(components.timerStyle === 'blocks' ? value.split(':') : [value]).map((part, index) => <View key={index} style={{ borderRadius: 9,
      paddingHorizontal: 8, paddingVertical: components.timerStyle === 'blocks' ? 8 : 0, backgroundColor: colors.secondaryContainer }}>
      <Text variant="label" strong accessible={false} style={[text, { color: colors.onSecondaryContainer }]}>{part}</Text>
    </View>)}
  </View>;
}
