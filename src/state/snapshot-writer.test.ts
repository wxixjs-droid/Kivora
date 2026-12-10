import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { createSnapshotWriter } from './snapshot-writer.ts';

test('a large burst retains the newest state without building a queue of intermediate snapshots', async () => {
  const saved: string[] = [];
  let release = () => {};
  const firstWrite = new Promise<void>((resolve) => { release = resolve; });
  const writer = createSnapshotWriter(async (snapshot) => {
    saved.push(snapshot);
    if (saved.length === 1) await firstWrite;
  }, () => {});
  const done = writer.schedule('first');
  for (let index = 0; index < 616; index++) void writer.schedule('snapshot-' + index);
  release();
  await done;
  deepEqual(saved, ['first', 'snapshot-615']);
});

test('a failed save reports failure and still writes the newest pending snapshot', async () => {
  let failures = 0;
  const saved: string[] = [];
  const writer = createSnapshotWriter(async (snapshot) => {
    if (snapshot === 'first') throw new Error('Storage unavailable');
    saved.push(snapshot);
  }, () => { failures += 1; });
  const done = writer.schedule('first');
  void writer.schedule('latest');
  await done;
  equal(failures, 1);
  deepEqual(saved, ['latest']);
});
