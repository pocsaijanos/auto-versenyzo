import { describe, it, expect } from 'vitest';
import { CONFIG } from '../../src/config/gameConfig';

describe('CONFIG', () => {
  it('unlock costs add up to 245 stars', () => {
    expect(CONFIG.unlockCosts.reduce((a, b) => a + b, 0)).toBe(245);
  });
  it('default ride duration is one of the selectable durations', () => {
    expect(CONFIG.rideDurationsS).toContain(CONFIG.defaultRideS);
  });
  it('sensitivity thresholds are 10 / 7 / 5 degrees', () => {
    expect(CONFIG.sensitivityDeg).toEqual({ low: 10, medium: 7, high: 5 });
  });
  it('road fits into the logical canvas', () => {
    expect(CONFIG.roadX + CONFIG.roadWidth).toBeLessThanOrEqual(CONFIG.logicalWidth);
  });
});

describe('star speed boost', () => {
  it('each star adds 16% speed', () => { expect(CONFIG.starSpeedStep).toBe(0.16); });
});

describe('CONFIG speed', () => {
  it('each star adds 16% speed', () => {
    expect(CONFIG.starSpeedStep).toBe(0.16);
  });
});
