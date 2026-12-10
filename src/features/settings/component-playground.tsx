import { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, ConfirmationDialog, Input, Sheet, Surface, Text, shared } from '../../components/ui';
import { Checkbox, ProgressBar, SegmentedControl } from '../../components/selection-controls';
import { Choice, Range, Section, Toggle } from './controls';
import { useRetainedState } from '../experiments/screen-lifecycle';

export function ComponentPlayground() {
  const [toggle, setToggle] = useRetainedState('demo/toggle', false);
  const [checked, setChecked] = useRetainedState('demo/checked', false);
  const [selected, setSelected] = useRetainedState('demo/selected', false);
  const [text, setText] = useRetainedState('demo/text', '');
  const [amount, setAmount] = useRetainedState('demo/amount', 40);
  const [step, setStep] = useRetainedState('demo/step', 2);
  const [segment, setSegment] = useRetainedState('demo/segment', 'first');
  const [choice, setChoice] = useRetainedState('demo/choice', 'one');
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [confirmations, setConfirmations] = useRetainedState('demo/confirmations', 0);
  const reset = () => {
    setToggle(false); setChecked(false); setSelected(false); setText(''); setAmount(40);
    setStep(2); setSegment('first'); setChoice('one'); setSheet(false); setDialog(false); setConfirmations(0);
  };
  return <>
    <Text variant="caption" muted>Это реальные общие компоненты. Значения здесь временные и не меняют VPN, профили или настройки приложения.</Text>
    <Button label="Сбросить демонстрацию" variant="outlined" onPress={reset} />
    <Section title="Кнопки и поверхности">
      <Surface importance="primary"><Text strong>Основная поверхность</Text><View style={shared.wrap}>
        <Button label="Выбрать" icon="checkmark" onPress={() => setSelected(true)} />
        <Button label="Тональная кнопка" variant="tonal" onPress={() => setSelected(false)} />
        <Button label="Контурная кнопка" variant="outlined" onPress={() => setSelected((value) => !value)} />
      </View></Surface>
      <Surface><Text strong>Второстепенная поверхность</Text>
        <View style={shared.wrap}><Chip title="Пример чипа" selected={selected} onPress={() => setSelected((value) => !value)} /></View>
      </Surface>
    </Section>
    <Section title="Переключатели и выбор">
      <Toggle label="Пример переключателя" value={toggle} onChange={setToggle} />
      <Toggle label="Недоступный переключатель" value disabled onChange={() => {}} />
      <Checkbox label="Пример чекбокса" value={checked} onChange={setChecked} />
      <Checkbox label="Недоступный чекбокс" value disabled onChange={() => {}} />
      <SegmentedControl label="Пример сегментов" options={[[ 'first', 'Первый' ], ['second', 'Второй'], ['third', 'Третий']]}
        value={segment} onChange={setSegment} />
      <Choice title="Пример списка выбора" options={[[ 'one', 'Первое значение' ], ['two', 'Второе значение'], ['three', 'Третье значение']]}
        value={choice} onChange={setChoice} />
    </Section>
    <Section title="Ползунки и измеримый прогресс">
      <Range label="Демонстрационное значение" minimum={0} maximum={100} step={1} value={amount} format={(value) => `${value}%`} onChange={setAmount} />
      <ProgressBar value={amount / 100} label="Демонстрационный прогресс" />
      <Range label="Фиксированные отметки" minimum={0} maximum={4} step={1} value={step} format={String} onChange={setStep} />
    </Section>
    <Section title="Текстовое поле"><Input accessibilityLabel="Пример текстового поля" placeholder="Введите текст" value={text} onChangeText={setText} /></Section>
    <Section title="Панели и подтверждения">
      <Button label="Открыть пример панели" variant="tonal" onPress={() => setSheet(true)} />
      <Button label="Открыть пример подтверждения" variant="outlined" onPress={() => setDialog(true)} />
      <Text variant="caption" muted>Демонстрационных подтверждений: {confirmations}</Text>
    </Section>
    <Sheet visible={sheet} title="Пример нижней панели" onClose={() => setSheet(false)}>
      <Text>Проверь выбранный стиль, закрытие за ручку и ввод с клавиатурой.</Text>
      <Input accessibilityLabel="Поле в демонстрационной панели" value={text} onChangeText={setText} placeholder="Текст" />
      <Checkbox label="Чекбокс в панели" value={checked} onChange={setChecked} />
      <Button label="Готово" onPress={() => setSheet(false)} />
    </Sheet>
    <ConfirmationDialog visible={dialog} title="Демонстрация подтверждения" detail="Действие увеличит только счётчик на этом экране. Данные приложения сохраняются."
      danger actionLabel="Подтвердить пример" onClose={() => setDialog(false)} onConfirm={() => setConfirmations((value) => value + 1)} />
  </>;
}
