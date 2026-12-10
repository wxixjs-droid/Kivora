# Kivora

Первый прототип для Expo Go на SDK 58. Приложение использует явно обозначенный адаптер «Демо VPN» и синтетические данные для проверки интерфейса.

## Запуск

```powershell
npm ci
npm start
```

Для просмотра на iPhone откройте ссылку Metro в совместимой версии Expo Go. Компьютер и iPhone должны быть доступны друг другу по сети. Актуальный порядок установки и входа описан в [документации Expo для физического iPhone](https://docs.expo.dev/get-started/set-up-your-environment/?device=physical&platform=ios).

Для веб-превью запустите `npm run web`. Рабочий сценарий после запуска проходит через выбор профиля и кнопку демоподключения на главной.

## Проверки

```powershell
npm run typecheck
npm run lint
npm test
npx expo install --check
npx expo-doctor
```

Результаты и ограничения первой версии перечислены в [STATUS.md](STATUS.md). Требования собраны в [SPEC](docs/SPEC.md) с более поздними [решениями 57–125](docs/DECISIONS-57-125.md). Проверка на iPhone предшествует работе над нативной частью и IPA.
