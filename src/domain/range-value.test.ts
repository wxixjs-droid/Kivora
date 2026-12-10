import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rangeValue } from './range-value.ts';

test('drag and accessibility adjustments stay inside slider limits', () => {
  assert.equal(rangeValue(-20, 1280, 1500, 10), 1280);
  assert.equal(rangeValue(1510, 1280, 1500, 10), 1500);
  assert.equal(rangeValue(1406, 1280, 1500, 10), 1410);
  assert.equal(rangeValue(NaN, 0, 4, 1), 0);
});
test('fractional font scales do not accumulate floating point drift', () => {
  assert.equal(rangeValue(1.11, 0.85, 1.25, 0.05), 1.1);
  assert.equal(rangeValue(1.249999, 0.85, 1.25, 0.05), 1.25);
});
