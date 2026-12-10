import assert from 'node:assert/strict';
import { test } from 'node:test';
import { subscriptionProvider } from './subscription-metadata.ts';

test('provider quota uses actual header counters and converts Unix expiry seconds to milliseconds', () => {
  assert.deepEqual(subscriptionProvider('upload=1024; download=2048; total=10000; expire=1800000000'), { usedBytes: 3072, limitBytes: 10000, expiresAt: 1800000000000 });
  assert.deepEqual(subscriptionProvider('upload=0; download=0; total=0; expire=0'), { usedBytes: 0, limitBytes: 0, expiresAt: 0 });
});

test('unknown or invalid metadata never manufactures usage or fails profile import', () => {
  assert.equal(subscriptionProvider(null), undefined);
  assert.equal(subscriptionProvider('upload=-1;download=nope;total=Infinity'), undefined);
  assert.deepEqual(subscriptionProvider('download=20;total=100'), { limitBytes: 100 });
  assert.equal(subscriptionProvider('upload=999999999999999999999;download=1;expire=999999999999999'), undefined);
});
