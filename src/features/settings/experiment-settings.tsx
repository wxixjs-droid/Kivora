import { Text } from '../../components/ui';
import { useExperiments } from '../experiments/experiment-context';
import { Choice, Toggle } from './controls';
import type { SettingsModel } from './use-settings';

export function ExperimentSettings({ model }: { model: SettingsModel }) {
  const p = model.preferences;
  const { signals, safeMode } = useExperiments();
  return <>
    {safeMode && <Text variant="label">Текущий запуск выполнен без экспериментов. Их сохранённые значения не изменены.</Text>}
    <Toggle label="Горизонтальный свайп по панели вкладок" value={p.swipeTabs} onChange={(value) => model.update('swipeTabs', value)} />
    <Toggle label="Восстанавливать последнюю вкладку" value={p.restoreLastTab} onChange={(value) => model.update('restoreLastTab', value)} />
    <Toggle label="Интерактивные переходы вкладок" detail="Свайп по нижней панели двигает текущий и соседний экраны вместе с пальцем. Незавершённый жест возвращается. При Reduce Motion — мгновенное переключение. Жесты содержимого остаются свободными."
      value={p.experimentInteractiveTabs} onChange={(value) => model.update('experimentInteractiveTabs', value)} />
    <Toggle label="Пружинная физика" detail="Меняет физические параметры перемещения и формы. Цвет и прозрачность не получают отскок; Reduce Motion и энергосбережение имеют приоритет."
      value={p.experimentSpringPhysics} onChange={(value) => model.update('experimentSpringPhysics', value)} />
    <Choice title="Характер пружины" options={[[ 'soft', 'Мягкая' ], ['elastic', 'Упругая'], ['steady', 'Без отскока']]}
      value={p.springCharacter} onChange={(value) => model.update('springCharacter', value)} />
    <Toggle label="Оптимизация быстрой прокрутки" detail="Временно приостанавливает необязательные анимации и таймер визуального обновления статистики. После остановки восстанавливает их; размеры строк, данные и сбор VPN не меняются."
      value={p.experimentFastScroll} onChange={(value) => model.update('experimentFastScroll', value)} />
    <Toggle label="Выгружать неактивные экраны" detail="Через 30 секунд освобождает невидимые элементы интерфейса. Контроллеры, поиск, фильтры, прокрутка и VPN сохраняются. Повторное открытие может быть медленнее; жесты, панели и переходы откладывают выгрузку."
      value={p.experimentUnloadScreens} onChange={(value) => model.update('experimentUnloadScreens', value)} />
    <Toggle label="Адаптивная оптимизация" detail={signals.available ? 'Реальные сигналы нагрева и энергосбережения ограничивают визуальные эффекты и интервал статистики; сохранённый режим восстанавливается после снятия ограничений.' : 'Требуется нативная сборка iOS.'}
      value={p.adaptive} disabled={!signals.available} onChange={(value) => model.update('adaptive', value)} />
    <Toggle label="Восстановление после незавершённых запусков" detail="После нескольких незавершённых инициализаций предложит запуск без экспериментов. Обычный уход из приложения не считается сбоем. Причина завершения не определяется."
      value={p.experimentSafeStartup} disabled={!signals.available} onChange={(value) => model.update('experimentSafeStartup', value)} />
  </>;
}
