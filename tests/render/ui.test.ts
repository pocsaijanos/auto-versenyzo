import { describe, it, expect } from 'vitest';
import { makeButton, hit } from '../../src/render/ui';
import { CONFIG } from '../../src/config/gameConfig';

describe('buttons', () => {
  it('are at least the minimum touch target', () => {
    const b = makeButton('play', 100, 100, 40);
    expect(b.w).toBeGreaterThanOrEqual(CONFIG.minTouchTarget);
    expect(b.h).toBeGreaterThanOrEqual(CONFIG.minTouchTarget);
  });
  it('are centered on the given point', () => {
    const b = makeButton('garage', 200, 300, 100);
    expect(b).toMatchObject({ x: 150, y: 250, w: 100, h: 100, icon: 'garage' });
  });
  it('hit includes edges and excludes outside points', () => {
    const b = makeButton('again', 200, 300, 100);
    expect(hit(b, 150, 250)).toBe(true);
    expect(hit(b, 250, 350)).toBe(true);
    expect(hit(b, 149.9, 300)).toBe(false);
    expect(hit(b, 200, 350.1)).toBe(false);
  });
  it('supports a wide button', () => {
    const b = makeButton('play', 270, 880, 96, 200);
    expect(b.w).toBe(200); expect(hit(b, 175, 880)).toBe(true);
  });
});
