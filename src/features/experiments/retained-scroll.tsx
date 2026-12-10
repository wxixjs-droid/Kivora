import { useCallback, useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { FlatList, ScrollView, type FlatListProps, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewProps } from 'react-native';
import { useExperiments } from './experiment-context';
import { useScreenLifecycle } from './screen-lifecycle';
import { indexForScrollOffset, restoreScrollAnchor } from './scroll-anchor';

type ScrollSnapshot = { y: number; key?: string; inner?: number };
const snapshot = (value: unknown): ScrollSnapshot => {
  const row = value as Partial<ScrollSnapshot> | undefined;
  return { y: typeof row?.y === 'number' && Number.isFinite(row.y) ? Math.max(0, row.y) : 0,
    key: typeof row?.key === 'string' ? row.key : undefined, inner: typeof row?.inner === 'number' ? row.inner : 0 };
};

function useScrollCapture(key: string) {
  const { cache, active } = useScreenLifecycle();
  const { retainUi } = useExperiments();
  const [initial] = useState(() => snapshot(cache?.get(`scroll/${key}`)));
  const latest = useRef(initial);
  const record = useCallback((next: ScrollSnapshot) => { if (!active) return; latest.current = next; if (retainUi) cache?.set(`scroll/${key}`, next); }, [active, cache, key, retainUi]);
  useEffect(() => {
    if (retainUi) cache?.set(`scroll/${key}`, latest.current);
    else cache?.delete(`scroll/${key}`);
    return () => { if (retainUi) cache?.set(`scroll/${key}`, latest.current); };
  }, [cache, key, retainUi]);
  return { initial, record };
}

export function RetainedScrollView({ retentionKey, ref, onScroll, ...props }: ScrollViewProps & { retentionKey: string; ref?: Ref<ComponentRef<typeof ScrollView>> }) {
  const { initial, record } = useScrollCapture(retentionKey);
  const internal = useRef<ComponentRef<typeof ScrollView>>(null);
  const applied = useRef(initial.y === 0);
  const attach = useCallback((node: ComponentRef<typeof ScrollView> | null) => {
    internal.current = node;
    if (typeof ref === 'function') ref(node); else if (ref) ref.current = node;
  }, [ref]);
  return <ScrollView {...props} ref={attach} contentOffset={{ x: 0, y: initial.y }} onContentSizeChange={(width, height) => {
    if (!applied.current && height > 0 && internal.current) {
      internal.current.scrollTo({ x: 0, y: initial.y, animated: false }); applied.current = true;
    }
    props.onContentSizeChange?.(width, height);
  }} onScroll={(event) => {
    record({ y: Math.max(0, event.nativeEvent.contentOffset.y) }); onScroll?.(event);
  }} />;
}

export function RetainedFlatList<T>({ retentionKey, anchorKeys, ref, onScroll, ...props }: FlatListProps<T> & {
  retentionKey: string; anchorKeys: (item: T, index: number) => string[]; ref?: Ref<FlatList<T>>;
}) {
  const { initial, record } = useScrollCapture(retentionKey);
  const [restored] = useState(() => restoreScrollAnchor(props.data, initial, anchorKeys,
    props.getItemLayout ? (index) => props.getItemLayout!(props.data, index) : undefined));
  const internal = useRef<FlatList<T>>(null);
  const applied = useRef(restored.y === 0);
  const attach = useCallback((node: FlatList<T> | null) => {
    internal.current = node;
    if (typeof ref === 'function') ref(node); else if (ref) ref.current = node;
  }, [ref]);
  function indexForOffset(y: number) {
    if (!props.getItemLayout) return 0;
    return indexForScrollOffset(props.data?.length ?? 0, y, (index) => props.getItemLayout!(props.data, index));
  }
  const capture = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = Math.max(0, event.nativeEvent.contentOffset.y);
    const index = indexForOffset(y);
    const item = props.data?.[index];
    const layout = item === undefined ? undefined : props.getItemLayout?.(props.data, index);
    record({ y, key: item === undefined ? undefined : anchorKeys(item, index)[0], inner: layout ? Math.max(0, y - layout.offset) : 0 });
    onScroll?.(event);
  };
  return <FlatList<T> {...props} ref={attach} contentOffset={{ x: 0, y: restored.y }} initialScrollIndex={restored.index > 0 ? restored.index : undefined}
    onContentSizeChange={(width, height) => {
      if (!applied.current && height > 0 && internal.current) {
        internal.current.scrollToOffset({ offset: restored.y, animated: false }); applied.current = true;
      }
      props.onContentSizeChange?.(width, height);
    }} onScroll={capture} />;
}
