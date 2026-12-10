import type { PropsWithChildren } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text, shared } from '../../components/ui';
import { useTheme } from '../../design/theme';

/** One selection treatment shared by visual selectors and their compact alternative. */
export function AppearanceOption({ label, selected, onPress, onLongPress, children }: PropsWithChildren<{
  label: string; selected: boolean; onPress: () => void; onLongPress?: () => void;
}>) {
  const { colors, components } = useTheme();
  const list = components.previewMode === 'list';
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }}
    onPress={onPress} onLongPress={onLongPress} accessibilityActions={onLongPress ? [{ name: 'options', label: 'Действия' }] : undefined}
    onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === 'options') onLongPress?.(); }}
    style={{ borderWidth: 1.5, borderColor: selected && components.previewSelection === 'outline' ? colors.primary : colors.outlineVariant,
      backgroundColor: selected && components.previewSelection === 'tonal' ? colors.secondaryContainer : colors.surfaceContainer,
      borderRadius: 16, minHeight: 48, minWidth: list ? '100%' : 70, flexGrow: list ? 0 : 1,
      paddingHorizontal: 10, paddingVertical: 8, flexDirection: list ? 'row' : 'column', gap: 5,
      alignItems: list ? 'center' : 'center', justifyContent: 'center', position: 'relative' }}>
    {!list && children}
    <Text strong={selected} variant="label" style={list ? shared.flex : { textAlign: 'center' }}>{label}</Text>
    {selected && components.previewSelection !== 'corner' && list && <Icon name="checkmark" size={18} color={colors.primary} />}
    {selected && components.previewSelection === 'corner' && <View pointerEvents="none" style={{ position: 'absolute', right: 3, top: 3,
      backgroundColor: colors.primary, borderRadius: 10, padding: 2 }}><Icon name="checkmark" size={14} color={colors.onPrimary} /></View>}
  </Pressable>;
}
