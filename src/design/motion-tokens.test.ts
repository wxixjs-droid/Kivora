import { test } from 'node:test';
import { ok, equal, deepEqual } from 'node:assert/strict';
import { materialSpring } from './motion-tokens.ts';

test('motion speed changes time scale while preserving the M3 damping ratio', () => {
  const normal = materialSpring('fastSpatial');
  const fast = materialSpring('fastSpatial', 2);
  equal(fast.stiffness, normal.stiffness * 4);
  equal(fast.damping, normal.damping * 2);
  for (const speed of [0.5, 1, 2]) {
    const config = materialSpring('fastSpatial', speed);
    ok(Math.abs(config.damping / (2 * Math.sqrt(config.stiffness * config.mass)) - 0.6) < 1e-10);
  }
});

test('effects remain critically damped and clamp their final opacity or color', () => {
  for (const token of ['fastEffects', 'effects', 'slowEffects'] as const) {
    const config = materialSpring(token);
    equal(config.overshootClamping, true);
    ok(Math.abs(config.damping / (2 * Math.sqrt(config.stiffness)) - 1) < 1e-10);
  }
});

test('experimental characters use actual M3 physical springs and leave effects and disabled defaults unchanged', () => {
  for (const [character, ratio] of [['soft', 0.8], ['elastic', 0.6], ['steady', 1]] as const) {
    const config = materialSpring('fastSpatial', 1, character);
    ok(Math.abs(config.damping / (2 * Math.sqrt(config.stiffness)) - ratio) < 1e-10);
    equal(config.overshootClamping, character === 'steady');
    for (const effect of ['fastEffects', 'effects', 'slowEffects'] as const) deepEqual(materialSpring(effect, 1, character), materialSpring(effect));
  }
  deepEqual(materialSpring('spatial', 1, undefined), materialSpring('spatial'));
});
