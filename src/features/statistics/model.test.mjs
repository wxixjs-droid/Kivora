import assert from 'node:assert/strict';
import test from 'node:test';
import { getLocalSeries, getVisibleModules, filterHistory } from './model.ts';

const now = new Date(2026, 11, 10, 14).getTime();
const hour = 3600000;
const session = {
  id: 'one',
  sourceId: 'main',
  profile: 'Frankfurt 01',
  startedAt: now - 7 * hour,
  endedAt: now - 6 * hour,
  rxBytes: 120,
  txBytes: 30,
  reason: 'manual'
};
const local = { ...session, id: 'two', sourceId: null, rxBytes: 50, txBytes: 20 };
const other = { ...session, id: 'three', sourceId: 'reserve', rxBytes: 40, txBytes: 10, reason: 'error' };
const earlier = { ...session, id: 'four', startedAt: now - 241 * hour, endedAt: now - 240 * hour };

test('all profiles sums only local counters and keeps a separate total for each source', () => {
  const { buckets, totals, distribution } = getLocalSeries([session, local, other], 'all', '24h', now);
  assert.equal(buckets.length, 6);
  assert.deepEqual(totals, { rxBytes: 210, txBytes: 60 });
  assert.deepEqual(distribution.map(({ source, bytes }) => [source, bytes]), [
    ['subscription:main', 150],
    ['local', 70],
    ['subscription:reserve', 50]
  ]);
});

test('subscription and local series select only sessions from the requested source', () => {
  const allSessions = [session, local, other, earlier];
  assert.deepEqual(getLocalSeries(allSessions, 'subscription:main', '7d', now).totals, {
    rxBytes: 120,
    txBytes: 30
  });
  assert.deepEqual(getLocalSeries(allSessions, 'local', '30d', now).totals, {
    rxBytes: 50,
    txBytes: 20
  });
});

test('history combines source, period, reason and retention while keeping older chart aggregates', () => {
  const allSessions = [session, local, other, earlier];
  assert.deepEqual(filterHistory(allSessions, {
    source: 'subscription:reserve', period: '7d', reason: 'error'
  }, 7, now).map(({ id }) => id), ['three']);
  assert.deepEqual(filterHistory(allSessions, {
    source: 'local', period: '24h', reason: 'all'
  }, 'all', now).map(({ id }) => id), ['two']);
  assert.deepEqual(filterHistory(allSessions, {
    source: 'subscription:main', period: 'all', reason: 'all'
  }, 7, now).map(({ id }) => id), ['one']);
  assert.equal(getLocalSeries(allSessions, 'subscription:main', 'all', now).totals.rxBytes, 240);
});

test('hidden modules disappear while custom order and newly introduced modules are preserved', () => {
  assert.deepEqual(getVisibleModules(['history', 'traffic', 'history'], ['speed']), [
    'history', 'traffic', 'quota', 'session'
  ]);
});
