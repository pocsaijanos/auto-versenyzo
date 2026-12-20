import { describe, it, expect } from 'vitest';
import { PlayerCar, laneCenterX } from '../../src/domain/PlayerCar';

const step = (c: PlayerCar, seconds: number) => { const n = Math.round(seconds * 120); for (let i = 0; i < n; i++) c.update(1 / 120); c.update(1e-9); };

describe('PlayerCar', () => {
  it('starts in the middle lane at its center', () => {
    const c = new PlayerCar();
    expect(c.lane).toBe(1);
    expect(c.x).toBe(laneCenterX(1));
  });
  it('does not leave the road when steering outward from an edge lane', () => {
    const c = new PlayerCar();
    c.steer(1); c.steer(1); c.steer(1);
    expect(c.lane).toBe(2);
    c.steer(-1); c.steer(-1); c.steer(-1);
    expect(c.lane).toBe(0);
  });
  it('reaches the new lane center after 250ms', () => {
    const c = new PlayerCar();
    c.steer(1); step(c, 0.25);
    expect(c.x).toBeCloseTo(laneCenterX(2), 5);
  });
  it('is between the lanes halfway through the animation', () => {
    const c = new PlayerCar();
    c.steer(1); step(c, 0.125);
    expect(c.x).toBeGreaterThan(laneCenterX(1));
    expect(c.x).toBeLessThan(laneCenterX(2));
  });
  it('steer(0) does nothing', () => {
    const c = new PlayerCar(); c.steer(0); expect(c.lane).toBe(1);
  });
  it('bump halves the speed and grants invulnerability', () => {
    const c = new PlayerCar();
    expect(c.bump()).toBe(true);
    expect(c.speedFactor).toBe(0.5);
    expect(c.invulnerable).toBe(true);
    expect(c.bump()).toBe(false);
  });
  it('recovers full speed after 1.5s and loses invulnerability after 1s', () => {
    const c = new PlayerCar();
    c.bump(); step(c, 1.0);
    expect(c.invulnerable).toBe(false);
    expect(c.speedFactor).toBeLessThan(1);
    step(c, 0.5);
    expect(c.speedFactor).toBeCloseTo(1, 5);
  });
});
