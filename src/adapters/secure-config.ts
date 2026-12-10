import * as SecureStore from 'expo-secure-store';

const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const chunkSize = 1400;

export async function saveSecret(value: string) {
  if (!await SecureStore.isAvailableAsync()) throw new Error('Импорт конфигураций доступен в приложении iOS или Android');
  const id = 'kivora-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  // Base64 keeps every Keychain item comfortably under the byte limit, including Unicode.
  const encoded = btoa(encodeURIComponent(value).replace(/%([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))));
  const chunks = Math.ceil(encoded.length / chunkSize);
  const written: string[] = [];
  try {
    for (let index = 0; index < chunks; index++) {
      const key = id + '-' + index;
      await SecureStore.setItemAsync(key, encoded.slice(index * chunkSize, (index + 1) * chunkSize), options);
      written.push(key);
    }
    await SecureStore.setItemAsync(id, String(chunks), options);
    return id;
  } catch {
    await Promise.all(written.map((key) => SecureStore.deleteItemAsync(key, options).catch(() => {})));
    throw new Error('Не удалось сохранить конфигурацию в защищённом хранилище');
  }
}

export async function readSecret(id: string) {
  const count = Number(await SecureStore.getItemAsync(id, options));
  if (!Number.isInteger(count) || count < 1 || count > 3000) throw new Error('Конфигурация отсутствует в защищённом хранилище');
  const chunks = await Promise.all(Array.from({ length: count }, (_, index) => SecureStore.getItemAsync(id + '-' + index, options)));
  if (chunks.some((value) => value === null)) throw new Error('Конфигурация повреждена');
  return decodeURIComponent(Array.from(atob(chunks.join('')), (char) => '%' + char.charCodeAt(0).toString(16).padStart(2, '0')).join(''));
}
