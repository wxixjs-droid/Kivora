export type ScrollSample = { y: number; time: number };

export function isFastScroll(previous: ScrollSample | undefined, current: ScrollSample) {
  if (!previous || !Number.isFinite(current.y) || !Number.isFinite(current.time)) return false;
  const elapsed = current.time - previous.time;
  return elapsed > 0 && elapsed < 500 && Math.abs(current.y - previous.y) / elapsed * 1000 >= 1100;
}
