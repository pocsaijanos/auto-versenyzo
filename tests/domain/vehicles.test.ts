import { describe, it, expect } from 'vitest';
import { VEHICLES, unlockedCount, isUnlocked, progressToNext } from '../../src/domain/vehicles';
import { destinationFor } from '../../src/domain/destinations';

describe('vehicles', () => {
  it('has 8 vehicles in the agreed order', () => {
    expect(VEHICLES).toEqual(['car', 'fire', 'bus', 'tractor', 'ambulance', 'garbage', 'police', 'icecream']);
  });
  it.each([[0, 1], [4, 1], [5, 2], [19, 2], [20, 3], [244, 7], [245, 8], [9999, 8]])('unlockedCount(%i) = %i', (s, n) => {
    expect(unlockedCount(s)).toBe(n);
  });
  it('isUnlocked follows the cumulative thresholds', () => {
    expect(isUnlocked('car', 0)).toBe(true);
    expect(isUnlocked('fire', 4)).toBe(false);
    expect(isUnlocked('fire', 5)).toBe(true);
    expect(isUnlocked('icecream', 244)).toBe(false);
  });
  it('progressToNext reports the current segment', () => {
    expect(progressToNext(7)).toEqual({ complete: false, have: 2, need: 15, next: 'bus' });
    expect(progressToNext(0)).toEqual({ complete: false, have: 0, need: 5, next: 'fire' });
  });
  it('progressToNext returns complete when all unlocked', () => {
    expect(progressToNext(245)).toEqual({ complete: true });
    expect(progressToNext(10000)).toEqual({ complete: true });
  });
});

describe('destinations', () => {
  it('cycles through the five destinations', () => {
    expect(destinationFor(0)).toBe('farm');
    expect(destinationFor(5)).toBe('farm');
    expect(destinationFor(7)).toBe('playground');
    expect(destinationFor(4)).toBe('forest');
  });
});
