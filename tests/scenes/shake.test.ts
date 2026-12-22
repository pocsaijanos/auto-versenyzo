import { describe, it, expect } from 'vitest';
import { shakeOffset } from '../../src/scenes/RideScene';

describe('shakeOffset', () => {
  it('is exactly 0 before any bump (t = Infinity)', () => { expect(shakeOffset(Infinity)).toBe(0); });
  it('is 0 after the shake is over', () => { expect(shakeOffset(0.31)).toBe(0); });
  it('stays within ±3 px during the shake', () => {
    for (let t = 0; t < 0.3; t += 0.01) expect(Math.abs(shakeOffset(t))).toBeLessThanOrEqual(3);
  });
});

import { soundsFor } from '../../src/scenes/RideScene';
describe('soundsFor (ride event → sounds)', () => {
  it('a star sounds like a chime plus a rising boost', () => { expect(soundsFor({ type: 'star' })).toEqual(['chime', 'boost']); });
  it('a bump is a soft bump', () => { expect(soundsFor({ type: 'bump' })).toEqual(['bump']); });
  it('a road event reward chimes', () => { expect(soundsFor({ type: 'reward', stars: 1 })).toEqual(['chime']); });
  it('road event cues: step taps, go boosts, other taps', () => {
    expect(soundsFor({ type: 'cue', cue: 'step' })).toEqual(['step']);
    expect(soundsFor({ type: 'cue', cue: 'go' })).toEqual(['boost']);
    expect(soundsFor({ type: 'cue', cue: 'other' })).toEqual(['tap']);
  });
});
