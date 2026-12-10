import { useState } from 'react';
import { Button, Input, Surface, Text } from '../../components/ui';
import { validDomainList, type VpnOptions } from '../../adapters/vpn-options';
import { Choice, Range, Section, Toggle } from './controls';
import type { SettingsModel } from './use-settings';

export function VpnSettings({ model }: { model: SettingsModel }) {
  const p = model.preferences.vpn;
  const [domains, setDomains] = useState(p.bypassDomains);
  const change = <K extends keyof VpnOptions>(key: K, value: VpnOptions[K]) => model.update('vpn', { ...p, [key]: value });
  return <>
    <Surface><Text variant="heading">Параметры соединения</Text>
      <Text variant="caption" muted>Изменения туннеля, DNS и маршрутов применяются при следующем подключении.</Text></Surface>
    <Section title="Проверка задержки">
      <Choice title="Тайм-аут TCP" options={[[2000, '2 с'], [5000, '5 с'], [10000, '10 с']]} value={p.pingTimeout}
        onChange={(value) => change('pingTimeout', value)} />
      <Choice title="Одновременные проверки" options={[[1, '1'], [2, '2']]} value={p.pingConcurrency}
        onChange={(value) => change('pingConcurrency', value)} />
      <Toggle label="Проверять TCP при запуске" value={model.preferences.pingOnLaunch}
        onChange={(value) => model.update('pingOnLaunch', value)} />
      <Text muted variant="caption">TCP проверяет соединение с адресом сервера, без авторизации в VPN. Проверка выполняется при отключённом VPN. Hysteria, TUIC и WireGuard пропускаются: они используют UDP.</Text>
    </Section>
    <Section title="Туннель">
      <Choice title="Сетевой стек" options={[[ 'gvisor', 'gVisor' ], ['system', 'Системный'], ['mixed', 'Смешанный']]}
        value={p.stack} onChange={(value) => change('stack', value)} />
      <Range label="MTU" value={p.mtu} minimum={1280} maximum={1500} step={10} format={(value) => String(value)}
        onChange={(value) => change('mtu', value)} />
      <Toggle label="IPv6 в туннеле" value={p.ipv6} onChange={(value) => change('ipv6', value)} />
      <Choice title="DNS через VPN" options={[[ '1.1.1.1', 'Cloudflare' ], ['8.8.8.8', 'Google'], ['9.9.9.9', 'Quad9']]}
        value={p.dnsServer} onChange={(value) => change('dnsServer', value)} />
    </Section>
    <Section title="Маршрутизация">
      <Toggle label="Локальные сети напрямую" detail="Частные IP-адреса идут вне VPN" value={p.bypassPrivate}
        onChange={(value) => change('bypassPrivate', value)} />
      <Text strong variant="label">Домены вне VPN</Text>
      <Input accessibilityLabel="Домены вне VPN" multiline autoCapitalize="none" autoCorrect={false}
        placeholder="example.com" value={domains} onChangeText={setDomains} style={{ minHeight: 100 }} />
      <Text variant="caption" muted>{validDomainList(domains) ? 'По одному домену в строке. Правило включает поддомены.'
        : 'Введите домены без https://, путей и специальных символов.'}</Text>
      <Button label="Сохранить маршруты" disabled={!validDomainList(domains) || domains.length > 8000} variant="tonal"
        onPress={() => change('bypassDomains', domains)} />
    </Section>
  </>;
}
