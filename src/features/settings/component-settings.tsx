import { ActionRow, Text } from '../../components/ui';
import { Choice } from './controls';
import type { SettingsModel } from './use-settings';
import { ComponentPlayground } from './component-playground';

export const componentPages = [
  { page: 'componentBasic', label: 'Базовое оформление', icon: 'shapes-outline', detail: 'Кнопки, чипы, поверхности, поля' },
  { page: 'componentControls', label: 'Элементы управления', icon: 'options-outline', detail: 'Переключатели, выбор, ползунки, чекбоксы, прогресс' },
  { page: 'componentPanels', label: 'Панели и диалоги', icon: 'albums-outline', detail: 'Нижние панели и подтверждения' },
  { page: 'componentDemo', label: 'Демонстрация компонентов', icon: 'hand-left-outline', detail: 'Интерактивная проверка текущего оформления' },
] as const;
export type ComponentPage = 'components' | (typeof componentPages)[number]['page'];

export function ComponentSettings({ model, page, onOpen }: {
  model: SettingsModel; page: ComponentPage; onOpen: (page: ComponentPage) => void;
}) {
  const p = model.preferences;
  if (page === 'components') return <>
    <Text muted variant="caption">Оформление общих компонентов применяется сразу и входит в пресеты.</Text>
    {componentPages.map(({page: target, ...item}) => <ActionRow key={target} {...item} decorativeIcon onPress={() => onOpen(target)} />)}
  </>;
  if (page === 'componentDemo') return <ComponentPlayground />;
  if (page === 'componentPanels') return <>
    <Choice segmented title="Нижние панели" options={[[ 'classic', 'Классические' ], ['floating', 'Плавающие'], ['expressive', 'Expressive']]}
      value={p.sheetStyle} onChange={(value) => model.update('sheetStyle', value)} />
    <Choice segmented title="Диалоги подтверждения" options={[[ 'material', 'Material 3' ], ['expressive', 'Expressive'], ['compact', 'Компактные']]}
      value={p.dialogStyle} onChange={(value) => model.update('dialogStyle', value)} />
  </>;
  if (page === 'componentControls') return <>
    <Choice segmented title="Переключатели" options={[[ 'material', 'Material 3' ], ['expressive', 'Expressive'], ['minimal', 'Minimal']]}
      value={p.switchStyle} onChange={(value) => model.update('switchStyle', value)} />
    <Choice segmented title="Простой выбор значения" options={[[ 'inline', 'Внутри экрана' ], ['sheet', 'Нижняя панель'], ['menu', 'Всплывающее меню']]}
      value={p.choicePresentation} onChange={(value) => model.update('choicePresentation', value)} />
    <Choice segmented title="Ползунки" options={[[ 'material', 'Material 3' ], ['expressive', 'Expressive'], ['segmented', 'С отметками']]}
      value={p.sliderStyle} onChange={(value) => model.update('sliderStyle', value)} />
    <Text muted variant="caption">Отметки используются только для коротких наборов фиксированных значений. Непрерывные параметры сохраняют обычную дорожку.</Text>
    <Choice segmented title="Чекбоксы" options={[[ 'square', 'Квадратные' ], ['circle', 'Круглые'], ['expressive', 'Expressive']]}
      value={p.checkboxStyle} onChange={(value) => model.update('checkboxStyle', value)} />
    <Choice segmented title="Измеримый прогресс" options={[[ 'thin', 'Тонкий' ], ['thick', 'Толстый'], ['segmented', 'Сегменты']]}
      value={p.progressStyle} onChange={(value) => model.update('progressStyle', value)} />
    <Choice segmented title="Активный сегмент" options={[[ 'filled', 'Заполненный' ], ['outlined', 'Контурный'], ['expressive', 'Expressive']]}
      value={p.segmentStyle} onChange={(value) => model.update('segmentStyle', value)} />
  </>;
  return <>
    <Choice title="Форма кнопок действий" options={[[ 'capsule', 'Капсулы' ], ['rounded', 'Прямоугольники'], ['expressive', 'Expressive']]}
      value={p.actionButtonShape} onChange={(value) => model.update('actionButtonShape', value)} />
    <Choice title="Интерактивные чипы" options={[[ 'outlined', 'Контурные' ], ['tonal', 'Тональные'], ['expressive', 'Expressive']]}
      value={p.interactiveChipStyle} onChange={(value) => model.update('interactiveChipStyle', value)} />
    <Choice title="Поверхности" options={[[ 'tonal', 'Тональные' ], ['outlined', 'Контурные'], ['mixed', 'Комбинированные']]}
      value={p.surfaceStyle} onChange={(value) => model.update('surfaceStyle', value)} />
    <Choice title="Текстовые поля" options={[[ 'filled', 'Заполненные' ], ['outlined', 'Контурные'], ['capsule', 'Капсульные']]}
      value={p.textFieldStyle} onChange={(value) => model.update('textFieldStyle', value)} />
  </>;
}
