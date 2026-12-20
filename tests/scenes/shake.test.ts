import { describe, it, expect } from 'vitest';
import { shakeOffset } from '../../src/scenes/RideScene';

describe('shakeOffset', () => {
  it('is exactly 0 before any bump (t = Infinity)', () => { expect(shakeOffset(Infinity)).toBe(0); });
  it('is 0 after the shake is over', () => { expect(shakeOffset(0.31)).toBe(0); });
  it('stays within ±3 px during the shake', () => {
    for (let t = 0; t < 0.3; t += 0.01) expect(Math.abs(shakeOffset(t))).toBeLessThanOrEqual(3);
  });
});
