import { ActivityIndicator, Pressable, View } from 'react-native';
import { CheckboxIndicator } from '../../components/selection-controls';
import { Icon, IconButton, Text, shared } from '../../components/ui';
import { useTheme } from '../../design/theme';
import { supportsTcpProbe } from '../../adapters/tcp-probe';
import type { Preferences } from '../settings/settings-state';
import type { Profile } from './profile-state';
import { ProfileRowSurface } from './profile-row-surface';
import { ProfileSwipe } from './profile-swipe';

export function ProfileCell({ profile, preferences: p, selected, bulk, last, onSelect, onMenu, onSwipe }: {
  profile: Profile; preferences: Preferences; selected: boolean; bulk: boolean; last: boolean;
  onSelect: () => void; onMenu: () => void; onSwipe: (direction: 'left' | 'right') => void;
}) {
  const { colors, radius, rowHeight } = useTheme();
  const grid = p.profileLayout === 'grid';
  const unified = p.subscriptionContainer === 'unified';
  const fill = selected && p.selectionStyle === 'fill';
  const outline = selected && p.selectionStyle === 'outline';
  const tint = fill ? colors.onSecondaryContainer : colors.onSurface;
  const latency = supportsTcpProbe(profile.protocol) ? profile.latency : undefined;
  const latencyColor = latency === undefined ? colors.onSurfaceVariant : latency < 100 ? colors.success : latency < 250 ? colors.warning : colors.error;
  return <ProfileSwipe enabled={p.profileSwipes && !bulk} onAction={onSwipe}>
    <ProfileRowSurface fill={fill} outline={outline} style={{ flex: 1, flexDirection: 'row', alignItems: 'center',
      minHeight: grid ? 114 : rowHeight - 4, borderWidth: 1, borderRadius: unified ? 5 : radius,
      borderTopLeftRadius: 5, borderTopRightRadius: 5,
      borderBottomLeftRadius: !unified && last ? radius : 5, borderBottomRightRadius: !unified && last ? radius : 5 }}>
      {selected && p.selectionStyle === 'indicator' && <View style={{ width: 3, height: 25, borderRadius: 2, position: 'absolute', left: 0, backgroundColor: colors.primary }} />}
      <Pressable onPress={onSelect} onLongPress={p.contextMenu === 'longPress' && !bulk ? onMenu : undefined}
        accessibilityRole={bulk ? 'checkbox' : 'button'} accessibilityState={bulk ? { checked: selected } : { selected }}
        accessibilityLabel={`${profile.name}, ${profile.protocol}`} style={({ pressed }) => ({ flex: 1, minWidth: 0,
          alignSelf: 'stretch', flexDirection: grid ? 'column' : 'row', alignItems: grid ? 'flex-start' : 'center', justifyContent: 'center',
          gap: grid ? 6 : 9, paddingHorizontal: 10, paddingVertical: grid ? 10 : 5, opacity: pressed ? 0.65 : 1 })}>
        {p.showFlag && <View style={{ width: 31, height: 31, borderRadius: p.profileIconShape === 'circle' ? 18 : 10,
          ...(p.profileIconShape === 'arch' ? { borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomLeftRadius: 5, borderBottomRightRadius: 5 } : {}),
          backgroundColor: p.showProfileColor ? colors.tertiaryContainer : colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' }}>
          {profile.flag ? <Text>{profile.flag}</Text> : <Icon name="globe-outline" size={17} color={colors.onTertiaryContainer} />}
        </View>}
        <View style={grid ? { alignSelf: 'stretch' } : shared.flex}>
          <Text strong={selected} numberOfLines={p.nameLines} style={{ color: tint }}>{profile.name}</Text>
          {p.showProtocol && <Text variant="caption" muted>{[profile.protocol, profile.transport, profile.security].filter(Boolean).join(' · ')}</Text>}
        </View>
        <View style={[shared.row, grid && { alignSelf: 'stretch' }]}>
          {p.showLatency && <View style={shared.row}>{profile.latencyStatus === 'checking' ? <ActivityIndicator size="small" color={colors.primary} /> : <>
            {p.latencyStyle !== 'number' && <Icon name="cellular" size={15} color={latencyColor} />}
            {p.latencyStyle !== 'bars' && <Text variant="caption" style={{ color: latencyColor }}>{latency === undefined ? profile.latencyStatus === 'timeout' ? 'Тайм-аут' : '—' : `${latency} мс`}</Text>}
          </>}</View>}
          {grid && <View style={shared.flex} />}
          {bulk ? <CheckboxIndicator value={selected} /> : selected && <Icon name="checkmark" size={17} color={tint} />}
        </View>
      </Pressable>
      {p.contextMenu === 'ellipsis' && !bulk && <IconButton name="ellipsis-horizontal" label={`Действия: ${profile.name}`} onPress={onMenu} />}
    </ProfileRowSurface>
  </ProfileSwipe>;
}
