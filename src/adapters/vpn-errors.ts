export const vpnErrorMessages = {
  IOS_EXTENSION_MISSING: 'В сборке отсутствует VPN-расширение.',
  APP_GROUP_UNAVAILABLE: 'Общий контейнер недоступен. App Group в настройках приложения, PacketTunnel и правах подписи должна совпадать.',
  INVALID_CONFIG: 'Не удалось прочитать конфигурацию сервера.',
  VPN_PERMISSION_DENIED: 'iOS не разрешила сохранить VPN-профиль. Разреши добавление конфигурации при повторном подключении.',
  VPN_CONFIGURATION_FAILED: 'iOS не сохранила VPN-профиль. Проверь права Network Extension в подписи приложения и PacketTunnel.',
  TUNNEL_START_FAILED: 'VPN-расширение не запустилось. Проверь сервер и права PacketTunnel в подписи.',
  TUNNEL_START_TIMEOUT: 'VPN-расширение не ответило за 30 секунд.',
  TUNNEL_STOP_TIMEOUT: 'iOS ещё завершает отключение VPN.',
} as const;
export type VpnErrorCode = keyof typeof vpnErrorMessages;
export function safeVpnError(value?: string): VpnErrorCode | undefined {
  return value && Object.hasOwn(vpnErrorMessages, value) ? value as VpnErrorCode : undefined;
}
