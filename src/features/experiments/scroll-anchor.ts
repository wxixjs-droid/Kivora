export type ScrollAnchor = { y: number; key?: string; inner?: number };
export type RowLayout = { index: number; length: number; offset: number };

export function indexForScrollOffset(count: number, y: number, layout: (index: number) => RowLayout) {
  let low = 0; let high = Math.max(0, count - 1);
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const row = layout(middle);
    if (row.offset + row.length <= y) low = middle + 1; else high = middle;
  }
  return low;
}

export function restoreScrollAnchor<T>(data: ArrayLike<T> | null | undefined, saved: ScrollAnchor,
  keys: (item: T, index: number) => readonly string[], layout?: (index: number) => RowLayout) {
  const count = data?.length ?? 0;
  if (!count || !layout) return { y: saved.y, index: 0 };
  if (saved.key) for (let index = 0; index < count; index++) {
    if (!keys(data![index], index).includes(saved.key)) continue;
    const row = layout(index);
    return { index, y: row.offset + Math.min(Math.max(0, saved.inner ?? 0), Math.max(0, row.length - 1)) };
  }
  return { y: saved.y, index: indexForScrollOffset(count, saved.y, layout) };
}
