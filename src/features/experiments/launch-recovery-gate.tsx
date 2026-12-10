import { useEffect, useState, type ReactNode } from 'react';
import { Platform, PlatformColor, Pressable, Text, View, useColorScheme } from 'react-native';
import { nativeRuntime } from '../../adapters/native-runtime';

/** This gate mounts before settings screens, animation providers, or sensor components. */
export function LaunchRecoveryGate({ children }: { children: (safeMode: boolean) => ReactNode }) {
  const [choice, setChoice] = useState<'loading' | 'offer' | 'normal' | 'safe'>('loading');
  const dark = useColorScheme() === 'dark';
  useEffect(() => {
    let active = true;
    const native = nativeRuntime();
    if (!native) { queueMicrotask(() => { if (active) setChoice('normal'); }); return () => { active = false; }; }
    native.beginLaunch().then((value) => { if (active) setChoice(value.offerRecovery ? 'offer' : 'normal'); })
      .catch(() => { if (active) setChoice('normal'); });
    return () => { active = false; };
  }, []);
  if (choice === 'normal' || choice === 'safe') return children(choice === 'safe');
  const foreground = Platform.OS === 'ios' ? PlatformColor('label') : dark ? '#FFFFFF' : '#141414';
  const background = Platform.OS === 'ios' ? PlatformColor('systemBackground') : dark ? '#121212' : '#FFFFFF';
  return <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 20, backgroundColor: background }}>
    <Text style={{ color: foreground, fontSize: 28, fontWeight: '600' }}>Kivora</Text>
    {choice === 'offer' && <>
      <Text style={{ color: foreground, fontSize: 17 }}>Несколько запусков не завершили проверку готовности. Причина завершения неизвестна.</Text>
      <Text style={{ color: foreground, fontSize: 16 }}>Можно временно отключить эксперименты. Профили, VPN, настройки, пресеты и статистика сохранятся.</Text>
      {(['safe', 'normal'] as const).map((value) => <Pressable key={value} accessibilityRole="button" onPress={() => setChoice(value)}
        style={{ minHeight: 52, borderWidth: 1, borderColor: foreground, borderRadius: 20, justifyContent: 'center', padding: 12 }}>
        <Text style={{ color: foreground, fontSize: 17 }}>{value === 'safe' ? 'Запустить без экспериментов' : 'Обычный запуск'}</Text>
      </Pressable>)}
    </>}
  </View>;
}
