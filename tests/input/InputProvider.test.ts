import { describe, it, expect } from 'vitest';
import { KeyboardInput } from '../../src/input/InputProvider';

describe('KeyboardInput', () => {
  const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key }));

  it('arrow keys steer, each press once', () => {
    const k = new KeyboardInput(window); k.start();
    press('ArrowRight'); expect(k.poll()).toBe(1); expect(k.poll()).toBe(0);
    press('ArrowLeft'); expect(k.poll()).toBe(-1);
    k.stop();
  });
  it('clear drops a pending press', () => {
    const k = new KeyboardInput(window); k.start();
    press('ArrowRight'); k.clear(); expect(k.poll()).toBe(0);
    k.stop();
  });
  it('stops listening after stop()', () => {
    const k = new KeyboardInput(window); k.start(); k.stop();
    press('ArrowRight'); expect(k.poll()).toBe(0);
  });
  it('moving the device does not steer', () => {
    const k = new KeyboardInput(window); k.start();
    window.dispatchEvent(Object.assign(new Event('devicemotion'), { accelerationIncludingGravity: { x: 8, y: 2, z: 5 } }));
    window.dispatchEvent(Object.assign(new Event('deviceorientation'), { alpha: 0, beta: 30, gamma: 40 }));
    expect(k.poll()).toBe(0);
    k.stop();
  });
});
