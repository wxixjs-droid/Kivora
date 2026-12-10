import { useRef, useState, type ComponentRef, type PropsWithChildren } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Chip, Icon, IconButton, Sheet, Text, shared, type IconName } from '../../components/ui';
import { SegmentedControl, SwitchControl, ValueSlider } from '../../components/selection-controls';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../design/theme';
import type { Preferences } from './settings-state';

export function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  const { colors } = useTheme();
  return <View style={styles.section}>
    <Text strong variant="label" accessibilityRole="header" style={{ color: colors.primary, marginLeft: 3 }}>{title}</Text>
    {children}
  </View>;
}

export function Choice<T extends string | number>({ title, options, value, onChange, segmented = false }: {
  title: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void; segmented?: boolean;
}) {
  const { components, colors } = useTheme();
  const [open, setOpen] = useState(false);
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const [position, setPosition] = useState({ x: 16, y: 80, height: 48, width: 240 });
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const select = (next: T) => { setOpen(false); onChange(next); };
  const content = options.map(([id, label]) => <Pressable key={id} accessibilityRole="radio" accessibilityLabel={label}
    aria-checked={value === id}
    accessibilityState={{ checked: value === id }} onPress={() => select(id)}
    style={[styles.choiceRow, { backgroundColor: value === id ? colors.secondaryContainer : 'transparent' }]}>
    <Text style={shared.flex}>{label}</Text>{value === id && <Icon name="checkmark" size={18} color={colors.onSecondaryContainer} />}
  </Pressable>);
  if (components.choicePresentation === 'inline') return <Section title={title}>
    {segmented ? <SegmentedControl label={title} options={options} value={value} onChange={onChange} />
      : <View style={shared.wrap}>{options.map(([id, label]) => <Chip key={id} title={label} selected={value === id} onPress={() => onChange(id)} />)}</View>}
  </Section>;
  const menuHeight = Math.min(320, options.length * 52 + 16, height - insets.top - insets.bottom - 32);
  const menuWidth = Math.min(340, width - insets.left - insets.right - 32);
  return <Section title={title}>
    <View ref={anchor} collapsable={false}>
      <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: open }}
        onPress={() => anchor.current?.measureInWindow((x, y, w, h) => { setPosition({ x, y, width: w, height: h }); setOpen(true); })}
        style={[styles.choiceRow, { backgroundColor: colors.surfaceContainer }]}>
        <Text style={shared.flex}>{options.find(([id]) => id === value)?.[1]}</Text><Icon name="chevron-down" size={18} color={colors.onSurfaceVariant} />
      </Pressable>
    </View>
    {components.choicePresentation === 'sheet' ? <Sheet visible={open} title={title} onClose={() => setOpen(false)}>{content}</Sheet>
      : <Modal visible={open} transparent animationType="none" onRequestClose={() => setOpen(false)}>
        <Pressable accessible={false} onPress={() => setOpen(false)} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal accessibilityLabel={title} style={{ position: 'absolute', width: menuWidth, maxHeight: menuHeight,
          left: Math.max(insets.left + 16, Math.min(position.x, width - menuWidth - insets.right - 16)),
          top: Math.max(insets.top + 8, Math.min(position.y + position.height + 4, height - insets.bottom - menuHeight - 8)),
          backgroundColor: colors.surfaceElevated, padding: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.outlineVariant }}>
          <ScrollView keyboardShouldPersistTaps="handled">{content}</ScrollView>
        </View>
      </Modal>}
  </Section>;
}

export function Toggle({ label, detail, value, onChange, disabled }: {
  label: string; detail?: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  const { colors, radius, rowHeight } = useTheme();
  return <View style={[styles.toggle, { minHeight: rowHeight, backgroundColor: colors.surfaceContainer, borderRadius: radius }]}>
    <View style={shared.flex}><Text>{label}</Text>{detail && <Text variant="caption" muted>{detail}</Text>}</View>
    <SwitchControl label={label} disabled={disabled} value={value} onChange={onChange} />
  </View>;
}

export function Range({ label, value, minimum, maximum, step, format, onChange }: {
  label: string; value: number; minimum: number; maximum: number; step: number;
  format: (value: number) => string; onChange: (value: number) => void;
}) {
  return <View>
    <View style={styles.rangeLabels}><Text strong variant="label">{label}</Text>
      <Text variant="label" muted>{format(value)}</Text></View>
    <ValueSlider label={label} minimum={minimum} maximum={maximum} step={step} value={value} onChange={onChange}
      discrete={Number.isInteger((maximum - minimum) / step) && (maximum - minimum) / step <= 12} />
  </View>;
}

export function SettingsRow({ label, detail, icon, onPress, first = true, last = true, layout = 'grouped' }: {
  label: string; detail?: string; icon: IconName; onPress: () => void;
  first?: boolean; last?: boolean; layout?: Preferences['settingsLayout'];
}) {
  const { colors, rowHeight, radius, components } = useTheme();
  const outer = layout === 'cards' ? 14 : radius;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={detail} onPress={onPress}
    style={({ pressed }) => [styles.row, { minHeight: rowHeight + 4, backgroundColor: pressed ? colors.surfaceElevated : colors.surfaceContainer,
      borderTopLeftRadius: first || layout === 'cards' ? outer : components.settingsGroupStyle === 'solid' ? 0 : 5, borderTopRightRadius: first || layout === 'cards' ? outer : components.settingsGroupStyle === 'solid' ? 0 : 5,
      borderBottomLeftRadius: last || layout === 'cards' ? outer : components.settingsGroupStyle === 'solid' ? 0 : 5, borderBottomRightRadius: last || layout === 'cards' ? outer : components.settingsGroupStyle === 'solid' ? 0 : 5 }]}>
    {components.showSettingsIcons && <View style={[styles.rowIcon, { backgroundColor: colors.secondaryContainer }]}>
      <Icon name={icon} size={19} color={colors.onSecondaryContainer} />
    </View>}
    <View style={shared.flex}><Text strong>{label}</Text>{detail && components.settingDescriptions !== 'minimal' && <Text variant="caption" muted>{detail}</Text>}</View>
    <Icon name="chevron-forward" size={17} color={colors.onSurfaceVariant} />
  </Pressable>;
}

export function OrderItem({ label, index, length, onMove, hidden, onToggle }: {
  label: string; index: number; length: number; onMove: (direction: -1 | 1) => void; hidden: boolean; onToggle?: () => void;
}) {
  const { colors, radius } = useTheme();
  return <View style={[styles.order, { backgroundColor: colors.surfaceContainer, borderRadius: radius }]}>
    <Text style={shared.flex} muted={hidden}>{label}</Text>
    {onToggle && <IconButton name={hidden ? 'eye-off-outline' : 'eye-outline'}
      label={`${hidden ? 'Показать' : 'Скрыть'}: ${label}`} onPress={onToggle} />}
    <IconButton name="arrow-up-outline" label={`Выше: ${label}`} onPress={() => onMove(-1)} disabled={index === 0} />
    <IconButton name="arrow-down-outline" label={`Ниже: ${label}`} onPress={() => onMove(1)} disabled={index === length - 1} />
  </View>;
}

const styles = StyleSheet.create({
  choiceRow: { minHeight: 48, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  section: { gap: 7 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, paddingVertical: 8 },
  rangeLabels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 12 },
  rowIcon: { width: 39, height: 39, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  order: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12 },
});
