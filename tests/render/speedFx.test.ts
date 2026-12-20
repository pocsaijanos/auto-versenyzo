import { describe, it, expect } from 'vitest';
import { surgeOffset, speedStreaks, SURGE_PX } from '../../src/render/speedFx';
import { CONFIG } from '../../src/config/gameConfig';

describe('surgeOffset (the car leaps forward on a star)', () => {
  it('is 0 before any star and after the surge', () => {
    expect(surgeOffset(Infinity)).toBe(0);
    expect(surgeOffset(-1)).toBe(0);
    expect(surgeOffset(0.6)).toBe(0);
  });
  it('moves the car forward (up), at most SURGE_PX, peaking early', () => {
    let min = 0, peakT = 0;
    for (let t = 0; t < 0.6; t += 0.01) { const o = surgeOffset(t); expect(o).toBeLessThanOrEqual(0); if (o < min) { min = o; peakT = t; } }
    expect(min).toBeLessThan(-SURGE_PX * 0.9);
    expect(min).toBeGreaterThanOrEqual(-SURGE_PX);
    expect(peakT).toBeLessThan(0.25);
  });
});

describe('speedStreaks (calm speed lines along the road)', () => {
  it('none at base speed', () => { expect(speedStreaks(1, 0)).toEqual([]); });
  it('more and stronger streaks as speed grows, alpha stays gentle', () => {
    const mid = speedStreaks(1.5, 0), max = speedStreaks(CONFIG.maxSpeedFactor, 0);
    expect(mid.length).toBeGreaterThan(0);
    expect(max.length).toBeGreaterThan(mid.length);
    expect(Math.max(...max.map(s => s.alpha))).toBeGreaterThan(Math.max(...mid.map(s => s.alpha)));
    for (const s of max) expect(s.alpha).toBeLessThanOrEqual(0.4);
  });
  it('stays on the road and moves with the scroll', () => {
    const a = speedStreaks(2, 0), b = speedStreaks(2, 50);
    for (const s of a) { expect(s.x).toBeGreaterThanOrEqual(CONFIG.roadX); expect(s.x).toBeLessThanOrEqual(CONFIG.roadX + CONFIG.roadWidth); }
    expect(b[0]?.y).not.toBe(a[0]?.y);
  });
});

describe('speed easing', () => {
  it('reacts quickly so a star is felt at once', () => { expect(CONFIG.speedEaseS).toBeLessThanOrEqual(0.25); });
});
