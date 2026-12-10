import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trafficBars } from './bar-layout.ts';

test('bar layouts preserve RX/TX magnitudes, separate directions and never invent missing samples', () => {
  const buckets = [{ from: 0, to: 1, rxBytes: 80, txBytes: 20, samples: 1 }, { from: 1, to: 2, rxBytes: 0, txBytes: 0, samples: 0 }];
  const original = JSON.stringify(buckets);
  for (const style of ['stacked', 'paired', 'mirrored'] as const) {
    const [rx, tx] = trafficBars(buckets, 300, 130, style);
    assert.equal(trafficBars(buckets, 300, 130, style).length, 2);
    assert.equal(rx.extent / tx.extent, 4);
    assert.equal(rx.upload, false);
    assert.equal(tx.upload, true);
    assert.ok(rx.top >= 0 && tx.top >= 0 && rx.top + rx.extent <= 130 && tx.top + tx.extent <= 130);
    if (style === 'stacked') assert.equal(tx.top + tx.extent, rx.top);
    if (style === 'paired') assert.ok(rx.x + rx.width < tx.x);
    if (style === 'mirrored') assert.ok(rx.top < 65 && tx.top === 65 && tx.down);
  }
  assert.equal(JSON.stringify(buckets), original);
});
