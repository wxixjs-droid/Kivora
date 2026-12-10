import { defaultPreferences, updatePreferences, type Preferences } from './settings-state.ts';

const labels: Record<string, string> = {
  experimentInteractiveTabs: 'Интерактивные переходы вкладок', experimentSpringPhysics: 'Пружинная физика',
  experimentUnloadScreens: 'Выгрузка неактивных экранов', experimentFastScroll: 'Оптимизация быстрой прокрутки',
  experimentSpatialCards: 'Пространственные переходы', experimentSafeStartup: 'Восстановление запуска', experimentLevitation: 'Levitation Mode', springCharacter: 'Характер пружины',
  theme: 'Тема', seed: 'Основной цвет', contrast: 'Контраст', geometry: 'Геометрия', radius: 'Скругление', density: 'Плотность',
  font: 'Шрифт', fontScale: 'Масштаб текста', spacing: 'Отступы', customFontUri: 'Файл шрифта', tabDensity: 'Плотность вкладок',
  navigation: 'Навигация', navigationLabels: 'Подписи вкладок', navigationSize: 'Размер навигации', hideNavigationOnScroll: 'Скрытие навигации',
  headingStyle: 'Заголовки экранов', timerStyle: 'Таймер подключения', buttonStyle: 'Кнопка подключения', buttonSize: 'Размер кнопки',
  serverCardStyle: 'Карточка сервера', homeOrder: 'Порядок главной', hiddenHome: 'Скрытые модули главной',
  animations: 'Анимации', animationSpeed: 'Скорость анимаций', motionEffects: 'Эффекты движения', haptics: 'Тактильный отклик',
  hapticEvents: 'События отклика', hapticIntensity: 'Интенсивность отклика', snackbarPosition: 'Уведомления в приложении',
  chartStyle: 'Вид графика', speedUnits: 'Единицы скорости', retention: 'Хранение истории', statisticsOrder: 'Порядок статистики',
  hiddenStatistics: 'Скрытые модули статистики', collapsedStatistics: 'Свёрнутые модули статистики', contextMenu: 'Контекстное меню',
  latencyStyle: 'Вид задержки', selectionStyle: 'Выбранный профиль', nameLines: 'Строки названия', refreshInterval: 'Интервал обновления',
  performance: 'Производительность', customFrameRate: 'Частота в пользовательском режиме', notifications: 'Уведомления',
  settingsLayout: 'Список настроек', diagnosticsLevel: 'Фильтр журнала', vpn: 'Работа VPN', profileIconShape: 'Форма значков',
  profileGroupStyle: 'Поверхность заголовка группы', profileLayout: 'Отображение профилей', subscriptionContainer: 'Контейнер подписки',
  subscriptionHeader: 'Содержимое заголовка подписки', profileSwipeLeft: 'Свайп влево', profileSwipeRight: 'Свайп вправо',
  collapseProfilesHeader: 'Сворачивание верхней панели', jumpToSelected: 'Кнопка «К выбранному»', showGroupCounts: 'Счётчики профилей',
  profileSwipes: 'Свайпы по профилям', showSettingsIcons: 'Иконки строк настроек', swipeTabs: 'Свайпы вкладок', restoreLastTab: 'Последняя вкладка',
  adaptive: 'Адаптивная оптимизация', autoConnect: 'Подключение при запуске', autoReconnect: 'Восстановление соединения',
  showFlag: 'Флаг', showProtocol: 'Протокол', showLatency: 'Задержка', showProfileColor: 'Цвет значка', pingOnLaunch: 'TCP при запуске', refreshOnLaunch: 'Обновление при запуске',
  actionButtonShape: 'Форма кнопок', interactiveChipStyle: 'Интерактивные чипы', surfaceStyle: 'Поверхности', textFieldStyle: 'Текстовые поля',
  switchStyle: 'Переключатели', choicePresentation: 'Простой выбор', sliderStyle: 'Ползунки', sheetStyle: 'Нижние панели', dialogStyle: 'Диалоги',
  checkboxStyle: 'Чекбоксы', progressStyle: 'Индикаторы прогресса', settingsGroupStyle: 'Группы настроек', segmentStyle: 'Активный сегмент',
  previewMode: 'Выбор оформления', previewSelection: 'Выделение миниатюр', settingDescriptions: 'Описания настроек', metricPairLayout: 'Парные показатели', barLayout: 'Столбцы графика',
  home: 'Главная', profiles: 'Профили', statistics: 'Статистика', settings: 'Настройки', press: 'Нажатия', connect: 'Подключение', disconnect: 'Отключение', error: 'Ошибка', selection: 'Выбор',
  morph: 'Изменение формы', transitions: 'Переходы', lists: 'Списки', charts: 'Графики', palette: 'Палитра', errors: 'Ошибки', connectionLost: 'Потеря соединения',
  expiry: 'Истечение подписки', connectionSuccess: 'Успех подключения', updateSuccess: 'Успех обновления', mtu: 'MTU', stack: 'Сетевой стек', dns: 'DNS',
  ipv6: 'IPv6', bypassPrivate: 'Локальные сети', directDomains: 'Прямые маршруты', blockDomains: 'Блокировка доменов', pingTimeout: 'Тайм-аут TCP', pingConcurrency: 'Параллельные TCP-проверки',
};

export type PreferenceChange = { path: string[]; label: string; baseline: unknown; value: unknown };
const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Defaults and validated preferences are the schema; newly added fields enter this screen automatically. */
export function changedPreferences(preferences: Preferences): PreferenceChange[] {
  const changes: PreferenceChange[] = [];
  const visit = (baseline: unknown, value: unknown, path: string[]) => {
    if (JSON.stringify(baseline) === JSON.stringify(value)) return;
    if (object(baseline) && object(value)) {
      for (const key of new Set([...Object.keys(baseline), ...Object.keys(value)])) visit(baseline[key], value[key], [...path, key]);
    } else changes.push({ path, baseline, value, label: path.map((key) => labels[key] ?? key.replace(/([a-z])([A-Z])/g, '$1 $2')).join(' · ') });
  };
  for (const key of new Set([...Object.keys(defaultPreferences), ...Object.keys(preferences)])) {
    if (key === 'frameRate' || key === 'interval') continue; // Derived performance outputs are not editable settings.
    visit(defaultPreferences[key as keyof Preferences], preferences[key as keyof Preferences], [key]);
  }
  return changes;
}

export function resetPreference(preferences: Preferences, path: readonly string[]): Preferences {
  if (!changedPreferences(preferences).some((entry) => entry.path.join('.') === path.join('.'))) return preferences;
  const copy = JSON.parse(JSON.stringify(preferences)) as Record<string, unknown>;
  let target = copy;
  let baseline: unknown = defaultPreferences;
  for (const key of path.slice(0, -1)) {
    if (!object(target[key])) target[key] = {};
    target = target[key] as Record<string, unknown>;
    baseline = object(baseline) ? baseline[key] : undefined;
  }
  const key = path.at(-1)!;
  const original = object(baseline) ? baseline[key] : undefined;
  if (original === undefined) delete target[key];
  else target[key] = original;
  const next = updatePreferences(defaultPreferences, copy as Partial<Preferences>);
  return next;
}

export function settingValue(value: unknown): string {
  if (value === undefined) return 'По умолчанию';
  if (typeof value === 'boolean') return value ? 'Включено' : 'Выключено';
  if (Array.isArray(value)) return value.length ? value.map(settingValue).join(', ') : 'Нет';
  if (typeof value === 'string') {
    if (value.startsWith('file://')) return 'Пользовательский файл';
    return labels[value] ?? ({ standard: 'Стандартный', compact: 'Компактный', large: 'Крупный', system: 'Как в системе', light: 'Светлый', dark: 'Тёмный',
      visual: 'Миниатюры', list: 'Список', outlined: 'Контур', outline: 'Контур', tonal: 'Тональный', expressive: 'Expressive', minimal: 'Минимальный',
      always: 'Всегда', active: 'Только активная', icons: 'Иконки', separate: 'Раздельный', combined: 'Единый', paired: 'Парный', stacked: 'Накопление', mirrored: 'Зеркальный',
      corner: 'Угловая отметка', detailed: 'Подробный', center: 'По центру', information: 'Последнее обновление', progress: 'Квота и срок', unified: 'Единый контейнер',
      grid: 'Сетка', favorite: 'Избранное', ping: 'Проверить TCP', hide: 'Скрыть', text: 'Текст', capsule: 'Капсула', blocks: 'Часы, минуты, секунды',
      rounded: 'Скруглённый', arch: 'Арка', circle: 'Круг', strict: 'Строгий', soft: 'Мягкий', high: 'Высокий',
      floating: 'Плавающая', split: 'Раздельная', wide: 'Широкая', slider: 'Слайдер', filled: 'Заполненный', square: 'Квадратный',
      mixed: 'Комбинированный', material: 'Material 3', classic: 'Классический', inline: 'Внутри экрана', sheet: 'Нижняя панель', menu: 'Всплывающее меню',
      thin: 'Тонкий', thick: 'Толстый', segmented: 'С отметками', segments: 'Раздельные сегменты', solid: 'Сплошной контейнер',
      bar: 'Столбцы', line: 'Линия', area: 'Область', bits: 'Биты/с', bytes: 'Байты/с', balanced: 'Баланс', saving: 'Экономия', smooth: 'Максимальная плавность',
      custom: 'Пользовательский', all: 'Все', roboto: 'Roboto', mono: 'Моно', top: 'Сверху', bottom: 'Снизу', longPress: 'Долгое нажатие', ellipsis: 'Кнопка …',
      number: 'Число', bars: 'Полосы', both: 'Число и полосы', indicator: 'Полоса', fill: 'Заливка', quota: 'Квота', traffic: 'Трафик', speed: 'Скорость', session: 'Сессия', history: 'История', status: 'Статус', server: 'Сервер',
    } as Record<string, string>)[value] ?? value;
  }
  return String(value);
}
