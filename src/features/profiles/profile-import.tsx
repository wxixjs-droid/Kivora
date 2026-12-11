import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { ActionRow, Button, Chip, Input, Sheet, Text, type Notify, shared } from '../../components/ui';
import { endpointValid, protocols, type Profile, type Subscription, type Protocol } from './profile-state';
import { importSubscription } from '../../adapters/subscriptions';
import { completeManualConfig, emptyTransportFields } from '../../adapters/manual-config';

export function ProfileImport({ onClose, onPrepared, notify }: {
  onClose: () => void;
  onPrepared: (result: { profiles: Profile[]; subscription?: Subscription }) => void; notify: Notify;
}) {
  const [mode, setMode] = useState<'menu' | 'url' | 'qr' | 'manual'>('menu');
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [port, setPort] = useState('443');
  const [protocol, setProtocol] = useState<Protocol>('VLESS');
  const [advanced, setAdvanced] = useState(false);
  const [transport, setTransport] = useState('');
  const [security, setSecurity] = useState('');
  const [credential, setCredential] = useState('');
  const [password, setPassword] = useState('');
  const [serverName, setServerName] = useState('');
  const [publicKey, setPublicKey] = useState('');
  const [shortId, setShortId] = useState('');
  const [method, setMethod] = useState('chacha20-ietf-poly1305');
  const [fields, setFields] = useState(emptyTransportFields);
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [busy, setBusy] = useState(false);
  const importing = useRef(false);

  async function importText(text: string) {
    if (text.length > 2_000_000) {
      notify('Файл или текст слишком большой');
      return;
    }
    if (importing.current) return;
    importing.current = true;
    setBusy(true);
    try {
      const imported = await importSubscription(text);
      onPrepared(imported);
      onClose();
      notify('Добавлено серверов: ' + imported.profiles.length);
    } catch (error) {
      notify(error instanceof SyntaxError ? 'Некорректный формат подписки'
        : error instanceof Error ? error.message : 'Не удалось импортировать подписку');
    } finally { importing.current = false; setBusy(false); setScanned(false); }
  }

  async function importFile() {
    setBusy(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'application/json', 'application/octet-stream'], copyToCacheDirectory: true,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if ((asset.size ?? 0) > 2_000_000) {
        notify('Файл или текст слишком большой');
        return;
      }
      const text = asset.file ? await asset.file.text() : await new File(asset.uri).text();
      await importText(text);
    } catch {
      notify('Не удалось прочитать файл');
    } finally {
      setBusy(false);
    }
  }

  const title = { menu: 'Добавить профиль', url: 'Импорт ссылки', qr: 'Сканировать QR', manual: 'Ручной профиль' }[mode];
  return <Sheet visible title={title} onClose={onClose}>
    {mode === 'menu' && <>
      <ActionRow icon="clipboard-outline" label="Из буфера обмена" onPress={() => {
        Clipboard.getStringAsync().then(importText).catch(() => notify('Не удалось прочитать буфер обмена'));
      }} disabled={busy} />
      <ActionRow icon="link-outline" label="По ссылке" onPress={() => setMode('url')} />
      <ActionRow icon="qr-code-outline" label="QR-код" onPress={() => Platform.OS === 'web' ? notify('Функция пока недоступна') : setMode('qr')} />
      <ActionRow icon="document-outline" label="Из файла" onPress={() => void importFile()} disabled={busy} />
      <ActionRow icon="create-outline" label="Вручную" onPress={() => setMode('manual')} />
    </>}
    {mode === 'url' && <>
      <Text muted variant="label">HTTPS-подписка, happ://add/… или ссылка на сервер. Конфигурации сохраняются в защищённом хранилище.</Text>
      <Input accessibilityLabel="Ссылка на профиль" placeholder="Ссылка на профиль" autoCapitalize="none"
        autoCorrect={false} value={url} onChangeText={setUrl} />
      <Button label={busy ? 'Загрузка…' : 'Импортировать'} disabled={!url.trim() || busy} onPress={() => void importText(url)} />
    </>}
    {mode === 'qr' && (permission?.granted
      ? <CameraView style={{ height: 250, width: '100%' }} barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanned ? undefined : (event) => {
          setScanned(true);
          importText(event.data);
        }} />
      : <Button label="Разрешить доступ к камере" icon="camera-outline" onPress={() => {
        void requestPermission().catch(() => notify('Камера недоступна'));
      }} />)}
    {mode === 'manual' && <>
      <View style={shared.wrap}>{protocols.filter((item) => item !== 'WireGuard' && item !== 'Hysteria').map((item) => <Chip key={item} title={item} selected={item === protocol}
        onPress={() => { setProtocol(item); setFields(emptyTransportFields); setTransport(''); setSecurity(''); }} />)}</View>
      <Input accessibilityLabel="Название" placeholder="Название" maxLength={100} value={name} onChangeText={setName} />
      <Input accessibilityLabel="Адрес" placeholder="Адрес сервера" value={address} autoCapitalize="none"
        autoCorrect={false} onChangeText={setAddress} />
      <Input accessibilityLabel="Порт" placeholder="Порт" value={port} keyboardType="number-pad" onChangeText={setPort} />
      <Input accessibilityLabel={['VLESS', 'VMess', 'TUIC'].includes(protocol) ? 'UUID' : protocol === 'SOCKS5' ? 'Пользователь' : 'Пароль'}
        placeholder={['VLESS', 'VMess', 'TUIC'].includes(protocol) ? 'UUID' : protocol === 'SOCKS5' ? 'Пользователь' : 'Пароль'}
        value={credential} onChangeText={setCredential} autoCapitalize="none" autoCorrect={false} secureTextEntry />
      {(protocol === 'TUIC' || protocol === 'SOCKS5') && <Input accessibilityLabel="Пароль" placeholder="Пароль"
        value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />}
      {protocol === 'Shadowsocks' && <Input accessibilityLabel="Метод шифрования" value={method} onChangeText={setMethod} autoCapitalize="none" />}
      <Button label={advanced ? 'Скрыть дополнительные поля' : 'Дополнительные поля'} variant="plain" onPress={() => setAdvanced(!advanced)} />
      {advanced && <>
        <Input accessibilityLabel="Транспорт" placeholder="Транспорт, например tcp" maxLength={32} value={transport} onChangeText={setTransport} />
        <Input accessibilityLabel="Защита" placeholder="Защита транспорта, например tls" maxLength={32} value={security} onChangeText={(value) => setSecurity(value.toLowerCase().trim())} />
        <Input accessibilityLabel="SNI" placeholder="SNI" value={serverName} onChangeText={setServerName} autoCapitalize="none" />
        {(['VLESS', 'VMess', 'Trojan'].includes(protocol) ? ['host', 'path', 'serviceName', 'alpn', 'fingerprint', ...(protocol === 'VLESS' ? ['flow'] : [])]
          : protocol === 'Hysteria 2' ? ['alpn', 'obfsPassword'] : protocol === 'TUIC' ? ['alpn'] : []).map((key) => {
          const field = key as keyof typeof fields;
          const label = { host: 'Host', path: 'Путь, например /edge', serviceName: 'Имя сервиса gRPC', flow: 'Flow: xtls-rprx-vision',
            alpn: 'ALPN через запятую, например h2', fingerprint: 'Fingerprint, например chrome', obfsPassword: 'Пароль Salamander (необязательно)' }[field];
          return <Input key={field} accessibilityLabel={label} placeholder={label} value={fields[field]}
            onChangeText={(value) => setFields(previous => ({ ...previous, [field]: value }))}
            autoCapitalize="none" autoCorrect={false} secureTextEntry={field === 'obfsPassword'} />;
        })}
        {security === 'reality' && <>
          <Input accessibilityLabel="Публичный ключ Reality" placeholder="Публичный ключ Reality" value={publicKey} onChangeText={setPublicKey} autoCapitalize="none" />
          <Input accessibilityLabel="Short ID" placeholder="Short ID" value={shortId} onChangeText={setShortId} autoCapitalize="none" />
        </>}
      </>}
      <Button label={busy ? 'Сохранение…' : 'Добавить'} disabled={busy || !name.trim() || !endpointValid(address.trim(), Number(port))
        || (protocol !== 'SOCKS5' && !credential.trim()) || (security === 'reality' && !publicKey.trim())} onPress={() => {
        const type = ({ VLESS: 'vless', VMess: 'vmess', Trojan: 'trojan', Shadowsocks: 'shadowsocks',
          'Hysteria 2': 'hysteria2', TUIC: 'tuic', SOCKS5: 'socks' } as Record<string, string>)[protocol];
        const outbound: Record<string, unknown> = { type, tag: name.trim(), server: address.trim().replace(/^\[|\]$/g, ''), server_port: Number(port) };
        if (['vless', 'vmess', 'tuic'].includes(type)) outbound.uuid = credential.trim();
        if (type === 'vmess') outbound.security = 'auto';
        if (type === 'socks') { outbound.version = '5'; outbound.username = credential; outbound.password = password; }
        else if (type === 'tuic') outbound.password = password;
        else if (['trojan', 'shadowsocks', 'hysteria2'].includes(type)) outbound.password = credential;
        if (type === 'shadowsocks') outbound.method = method;
        if (security === 'tls' || security === 'reality' || ['trojan', 'hysteria2', 'tuic'].includes(type)) {
          outbound.tls = { enabled: true, server_name: serverName || undefined,
            ...(security === 'reality' ? { utls: { enabled: true, fingerprint: 'chrome' },
              reality: { enabled: true, public_key: publicKey, short_id: shortId } } : {}) };
        }
        try { void importText(completeManualConfig(outbound, transport, fields)); }
        catch (error) { notify(error instanceof Error ? error.message : 'Проверьте параметры сервера'); }
      }} />
    </>}
    {mode !== 'menu' && <Button label="Назад к способам импорта" variant="plain" onPress={() => setMode('menu')} />}
  </Sheet>;
}

