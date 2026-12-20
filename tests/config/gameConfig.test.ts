import { describe, it, expect } from 'vitest';
import { CONFIG } from '../../src/config/gameConfig';

describe('CONFIG', () => {
  it('unlock costs add up to 245 stars', () => {
    expect(CONFIG.unlockCosts.reduce((a, b) => a + b, 0)).toBe(245);
  });
  it('default ride duration is one of the selectable durations', () => {
    expect(CONFIG.rideDurationsS).toContain(CONFIG.defaultRideS);
  });
  it('medium sensitivity is 12 degrees', () => {
    expect(CONFIG.sensitivityDeg.medium).toBe(12);
  });
  it('road fits into the logical canvas', () => {
    expect(CONFIG.roadX + CONFIG.roadWidth).toBeLessThanOrEqual(CONFIG.logicalWidth);
  });
});
