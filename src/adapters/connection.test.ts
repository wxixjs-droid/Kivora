import { equal } from 'node:assert/strict';
import { test } from 'node:test';
import { createMockConnection, sliderCommand } from './connection.ts';

test('cancellation protects the next operation even if the old callback fires', () => {
  const callbacks: (() => void)[] = [];
  const adapter = createMockConnection({
    schedule: (callback) => { callbacks.push(callback); return () => {}; }, now: () => 10,
  });
  adapter.connect('one');
  equal(adapter.getState().phase, 'connecting');
  adapter.cancel();
  adapter.connect('two');
  callbacks[0]();
  equal(adapter.getState().phase, 'connecting');
  callbacks[1]();
  equal(adapter.getState().profileId, 'two');
  equal(adapter.getState().startedAt, 10);
});

test('selection while connected requires new confirmation and disconnect invalidates in-flight work', () => {
  const callbacks: (() => void)[] = [];
  const adapter = createMockConnection({ schedule: (callback) => { callbacks.push(callback); return () => {}; } });
  adapter.connect('one');
  callbacks[0]();
  adapter.connect('two');
  equal(adapter.getState().phase, 'reconnecting');
  adapter.disconnect(true);
  callbacks[1]();
  equal(adapter.getState().phase, 'disconnected');
});

test('offline rejects a new connection and interrupts an outstanding request', () => {
  const callbacks: (() => void)[] = [];
  const adapter = createMockConnection({ schedule: (callback) => { callbacks.push(callback); return () => {}; } });
  adapter.connect('one');
  adapter.setOffline(true);
  callbacks[0]();
  equal(adapter.getState().error, 'offline');
  adapter.connect('two');
  equal(callbacks.length, 1);
});

test('an incomplete or wrong-way drag never changes the connection', () => {
  equal(sliderCommand(55, 100, false), null);
  equal(sliderCommand(-95, 100, false), null);
  equal(sliderCommand(80, 100, false), 'connect');
  equal(sliderCommand(-80, 100, true), 'disconnect');
});
