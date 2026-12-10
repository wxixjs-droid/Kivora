import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isFastScroll } from './scroll-policy.ts';

test('scroll simplification recognizes fast movement in either direction and ignores stale or invalid intervals', () => {
  const start = { y: 100, time: 1000 };
  assert.equal(isFastScroll(undefined, start), false);
  assert.equal(isFastScroll(start, { y: 110, time: 1100 }), false);
  assert.equal(isFastScroll(start, { y: 300, time: 1100 }), true);
  assert.equal(isFastScroll(start, { y: -100, time: 1100 }), true);
  assert.equal(isFastScroll(start, { y: 500, time: 1000 }), false);
  assert.equal(isFastScroll(start, { y: 500, time: 2000 }), false);
  assert.equal(isFastScroll(start, { y: Number.NaN, time: 1100 }), false);
  assert.deepEqual(start, { y: 100, time: 1000 });
});
