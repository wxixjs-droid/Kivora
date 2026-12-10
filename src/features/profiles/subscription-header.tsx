import { Pressable, View } from 'react-native';
import { Icon, IconButton, Text, shared } from '../../components/ui';
import { ProgressBar } from '../../components/selection-controls';
import { useTheme } from '../../design/theme';
import type { Preferences } from '../settings/settings-state';
import type { Subscription } from './profile-state';

export function SubscriptionHeader({ id, title, count, collapsed, subscription, preferences: p, toggle, onMenu, height }: {
  height: number;
  id: string; title: string; count: number; collapsed: boolean; subscription?: Subscription; preferences: Preferences;
  toggle: () => void; onMenu: () => void;
}) {
  const { colors, radius, rowHeight } = useTheme();
  const unified = p.subscriptionContainer === 'unified';
  const joined = !collapsed && count > 0;
  const provider = subscription?.provider;
  const quota = provider?.usedBytes !== undefined && provider.limitBytes !== undefined && provider.limitBytes > 0;
  return <View style={{ height: height - 8, marginTop: 8, padding: unified && joined ? 3 : 0,
    paddingBottom: unified && joined ? 2 : 0, backgroundColor: p.profileGroupStyle === 'tonal' ? colors.surfaceElevated : colors.surface,
    borderWidth: p.profileGroupStyle === 'outlined' ? 1 : 0, borderColor: colors.outlineVariant,
    borderTopLeftRadius: radius, borderTopRightRadius: radius, borderBottomLeftRadius: joined ? unified ? 0 : 5 : radius,
    borderBottomRightRadius: joined ? unified ? 0 : 5 : radius }}>
    <View style={[shared.row, { flex: 1 }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: !collapsed }} onPress={toggle}
        onLongPress={p.contextMenu === 'longPress' ? onMenu : undefined}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, paddingVertical: 7, minHeight: Math.max(48, rowHeight - 4) }}>
        <Icon name={id === 'favorites' ? 'star-outline' : id === 'local' ? 'folder-outline' : 'albums-outline'} size={20} color={colors.primary} />
        <View style={shared.flex}><Text strong variant="label" numberOfLines={2}>{title}</Text>
          {p.subscriptionHeader === 'information' && subscription && <Text variant="caption" muted numberOfLines={1}>{subscription.refreshedAt
            ? `Обновлено: ${new Date(subscription.refreshedAt).toLocaleString('ru')}` : 'Ещё не обновлялась'}</Text>}
          {p.subscriptionHeader === 'progress' && subscription && <>
            <Text variant="caption" muted>{quota ? `${((provider.usedBytes ?? 0) / 1e9).toFixed(1)} / ${((provider.limitBytes ?? 0) / 1e9).toFixed(1)} ГБ${subscription.demo ? ' · демо' : ''}` : provider?.limitBytes === 0 ? 'Безлимит' : 'Квота неизвестна'}</Text>
            <Text variant="caption" muted>{provider?.expiresAt === 0 ? 'Без срока' : provider?.expiresAt ? `До ${new Date(provider.expiresAt).toLocaleDateString('ru')}` : 'Срок неизвестен'}</Text>
          </>}
        </View>
        {subscription?.pinned && <Icon name="pin" size={15} color={colors.primary} />}
        {p.showGroupCounts && <Text variant="caption" muted>{count}</Text>}
        <Icon name={collapsed ? 'chevron-down' : 'chevron-up'} size={17} color={colors.onSurfaceVariant} />
      </Pressable>
      {p.contextMenu === 'ellipsis' && <IconButton name="ellipsis-horizontal" label={`Действия: ${title}`} onPress={onMenu} />}
    </View>
    {p.subscriptionHeader === 'progress' && quota && <View style={{ paddingHorizontal: 13, paddingBottom: 8 }}><ProgressBar value={(provider.usedBytes ?? 0) / (provider.limitBytes ?? 1)} label={`Квота: ${title}`} /></View>}
  </View>;
}
