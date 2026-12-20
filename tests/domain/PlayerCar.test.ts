import { describe, it, expect } from 'vitest';
import { PlayerCar, laneCenterX } from '../../src/domain/PlayerCar';
import { CONFIG } from '../../src/config/gameConfig';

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
  it('starts at base speed', () => {
    expect(new PlayerCar().speedFactor).toBe(1);
  });
  it('each star raises the target speed and the boosts accumulate', () => {
    const c = new PlayerCar();
    c.collectStar(); step(c, 3);
    expect(c.speedFactor).toBeCloseTo(1 + CONFIG.starSpeedStep, 3);
    c.collectStar(); c.collectStar(); step(c, 3);
    expect(c.speedFactor).toBeCloseTo(1 + 3 * CONFIG.starSpeedStep, 3);
  });
  it('speeds up smoothly, not in a jump', () => {
    const c = new PlayerCar();
    c.collectStar(); c.update(1 / 60);
    expect(c.speedFactor).toBeGreaterThan(1);
    expect(c.speedFactor).toBeLessThan(1 + CONFIG.starSpeedStep / 2);
  });
  it('never exceeds the maximum speed', () => {
    const c = new PlayerCar();
    for (let i = 0; i < 100; i++) c.collectStar();
    step(c, 5);
    expect(c.speedFactor).toBeCloseTo(CONFIG.maxSpeedFactor, 3);
  });
  it('a bump returns to base speed (never below) and grants invulnerability', () => {
    const c = new PlayerCar();
    for (let i = 0; i < 5; i++) c.collectStar();
    step(c, 3);
    expect(c.bump()).toBe(true);
    expect(c.invulnerable).toBe(true);
    expect(c.bump()).toBe(false);
    let min = Infinity;
    for (let i = 0; i < 180; i++) { c.update(1 / 60); min = Math.min(min, c.speedFactor); }
    expect(c.speedFactor).toBeCloseTo(1, 3);
    expect(min).toBeGreaterThanOrEqual(1);
  });
  it('after a bump new stars build up again from base speed', () => {
    const c = new PlayerCar();
    for (let i = 0; i < 5; i++) c.collectStar();
    step(c, 3); c.bump(); step(c, 3);
    c.collectStar(); step(c, 3);
    expect(c.speedFactor).toBeCloseTo(1 + CONFIG.starSpeedStep, 3);
  });
  it('loses invulnerability after 1s', () => {
    const c = new PlayerCar();
    c.bump(); step(c, 1.0);
    expect(c.invulnerable).toBe(false);
  });
});
