// Material 3 Expressive, AndroidX ExpressiveMotionTokens (Apache-2.0).
// https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ExpressiveMotionTokens.kt
const springs = {
  fastSpatial: { ratio: 0.6, stiffness: 800 },
  spatial: { ratio: 0.8, stiffness: 380 },
  slowSpatial: { ratio: 0.8, stiffness: 200 },
  fastEffects: { ratio: 1, stiffness: 3800 },
  effects: { ratio: 1, stiffness: 1600 },
  slowEffects: { ratio: 1, stiffness: 800 },
} as const;

export type MotionToken = keyof typeof springs;
export type SpringCharacter = 'soft' | 'elastic' | 'steady';

export function materialSpring(token: MotionToken, speed = 1, character?: SpringCharacter) {
  'worklet';
  const spatial = token.endsWith('Spatial') || token === 'spatial';
  const chosen = spatial && character ? character === 'soft' ? 'slowSpatial' : character === 'elastic' ? 'fastSpatial' : 'slowEffects' : token;
  const { ratio, stiffness } = springs[chosen];
  const rate = Math.max(0.5, Math.min(2, speed));
  // Compose's damping token is a ratio. Reanimated's physics API takes c,
  // where c = 2 * zeta * sqrt(k * mass). Scaling k and c preserves zeta.
  return {
    mass: 1,
    stiffness: stiffness * rate * rate,
    damping: 2 * ratio * Math.sqrt(stiffness) * rate,
    overshootClamping: token.endsWith('Effects') || token === 'effects' || (spatial && character === 'steady'),
  };
}
