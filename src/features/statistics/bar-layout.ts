import type { Bucket } from './model.ts';

export type BarLayout = 'stacked' | 'paired' | 'mirrored';
export type BarRect = { x: number; top: number; width: number; extent: number; baseline: number; down: boolean; upload: boolean; bucket: number };

export function trafficBars(buckets: readonly Bucket[], width: number, height: number, layout: BarLayout): BarRect[] {
  if (!buckets.length || width <= 0) return [];
  const maximum = Math.max(1, ...buckets.map(({ rxBytes, txBytes }) => layout === 'stacked' ? rxBytes + txBytes : Math.max(rxBytes, txBytes)));
  const column = width / buckets.length;
  const base = layout === 'mirrored' ? height / 2 : height - 4;
  const available = layout === 'mirrored' ? height / 2 - 8 : height - 16;
  const result: BarRect[] = [];
  buckets.forEach(({ rxBytes, txBytes, samples }, bucket) => {
    if (!samples) return;
    const barWidth = Math.min(24, column * 0.54);
    const center = column * (bucket + 0.5);
    const rx = Math.max(0, rxBytes) / maximum * available;
    const tx = Math.max(0, txBytes) / maximum * available;
    if (layout === 'paired') {
      const gap = 2;
      const half = Math.max(1, (barWidth - gap) / 2);
      result.push({ x: center - barWidth / 2, top: base - rx, width: half, extent: rx, baseline: base, down: false, upload: false, bucket });
      result.push({ x: center + gap / 2, top: base - tx, width: half, extent: tx, baseline: base, down: false, upload: true, bucket });
    } else {
      result.push({ x: center - barWidth / 2, top: base - rx, width: barWidth, extent: rx, baseline: base, down: false, upload: false, bucket });
      result.push({ x: center - barWidth / 2, top: layout === 'mirrored' ? base : base - rx - tx, width: barWidth, extent: tx,
        baseline: layout === 'mirrored' ? base : base - rx, down: layout === 'mirrored', upload: true, bucket });
    }
  });
  return result;
}
