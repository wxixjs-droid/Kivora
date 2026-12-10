export function rangeValue(raw: number, minimum: number, maximum: number, step: number) {
  if (!Number.isFinite(raw)) return raw === Infinity ? maximum : minimum;
  if (step <= 0 || !Number.isFinite(step)) return Math.max(minimum, Math.min(maximum, raw));
  return Number(Math.max(minimum, Math.min(maximum, minimum + Math.round((raw - minimum) / step) * step)).toFixed(6));
}
