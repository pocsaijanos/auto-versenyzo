import { describe, it, expect } from 'vitest';
import { LaneSteering } from '../../src/domain/LaneSteering';

describe('LaneSteering', () => {
  it('returns 1 once when tilt crosses +threshold', () => {
    const s = new LaneSteering(12);
    expect(s.update(13)).toBe(1);
    expect(s.update(14)).toBe(0);
  });
  it('returns -1 for left tilt', () => {
    expect(new LaneSteering(12).update(-12)).toBe(-1);
  });
  it('does not re-trigger while tilt oscillates between deadzone and threshold', () => {
    const s = new LaneSteering(12);
    expect(s.update(13)).toBe(1);
    for (const t of [7, 11, 8, 13]) expect(s.update(t)).toBe(0);
  });
  it('re-arms after returning into deadzone', () => {
    const s = new LaneSteering(12);
    expect(s.update(13)).toBe(1);
    expect(s.update(5)).toBe(0);
    expect(s.update(13)).toBe(1);
  });
  it('ignores small tilts', () => {
    expect(new LaneSteering(12).update(11.9)).toBe(0);
  });
  it('respects a changed threshold', () => {
    const s = new LaneSteering(12);
    s.setThreshold(16);
    expect(s.update(13)).toBe(0);
  });
  it('reset re-arms', () => {
    const s = new LaneSteering(12);
    s.update(13); s.reset();
    expect(s.update(13)).toBe(1);
  });
});

describe('LaneSteering rebound guard', () => {
  it('does not fire the opposite direction on the return swing', () => {
    const s = new LaneSteering(7);
    expect(s.update(9, 1 / 60)).toBe(1);
    // gyors visszahozás középre, kis túllendüléssel balra
    for (const t of [5, 2, 0, -3, -6, -8, -5, -2, 0]) expect(s.update(t, 1 / 60)).toBe(0);
  });
  it('allows the opposite direction after resting in the deadzone', () => {
    const s = new LaneSteering(7);
    expect(s.update(9, 1 / 60)).toBe(1);
    for (let i = 0; i < 20; i++) s.update(0, 1 / 60); // ~0,33 s középen
    expect(s.update(-8, 1 / 60)).toBe(-1);
  });
  it('the same direction re-arms as before (deadzone only)', () => {
    const s = new LaneSteering(7);
    expect(s.update(9, 1 / 60)).toBe(1);
    expect(s.update(1, 1 / 60)).toBe(0);
    expect(s.update(9, 1 / 60)).toBe(1);
  });
});
