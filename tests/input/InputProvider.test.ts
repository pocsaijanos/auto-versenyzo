import { describe, it, expect, beforeEach } from 'vitest';
import { TiltInput, TouchInput, KeyboardInput, CompositeInput, createInput, gravityTiltDeg, gammaTiltDeg } from '../../src/input/InputProvider';
import { LaneSteering } from '../../src/domain/LaneSteering';

const deg = Math.PI / 180, G = 9.81;
function motion(win: Window, tiltDeg: number, pitchDeg = 40) {
  const rest = G * Math.cos(tiltDeg * deg);
  const ev = Object.assign(new Event('devicemotion'), {
    accelerationIncludingGravity: { x: G * Math.sin(tiltDeg * deg), y: rest * Math.sin(pitchDeg * deg), z: rest * Math.cos(pitchDeg * deg) },
  });
  win.dispatchEvent(ev);
}
function orientation(win: Window, gamma: number, beta = 30) {
  win.dispatchEvent(Object.assign(new Event('deviceorientation'), { alpha: 0, beta, gamma }));
}

describe('tilt math', () => {
  it('gravityTiltDeg recovers the tilt in portrait, flat and upright', () => {
    for (const pitch of [5, 45, 85]) {
      const r = G * Math.cos(15 * deg);
      expect(gravityTiltDeg({ x: G * Math.sin(15 * deg), y: r * Math.sin(pitch * deg), z: r * Math.cos(pitch * deg) }, 0)).toBeCloseTo(15, 5);
    }
  });
  it('gravityTiltDeg uses the y axis in landscape', () => {
    expect(gravityTiltDeg({ x: 0, y: -G * Math.sin(20 * deg), z: G * Math.cos(20 * deg) }, 90)).toBeCloseTo(20, 5);
    expect(gravityTiltDeg({ x: 0, y: G * Math.sin(20 * deg), z: G * Math.cos(20 * deg) }, 270)).toBeCloseTo(20, 5);
  });
  it('gammaTiltDeg uses gamma in portrait and beta in landscape', () => {
    expect(gammaTiltDeg({ beta: 10, gamma: 7 }, 0)).toBe(7);
    expect(gammaTiltDeg({ beta: 10, gamma: 7 }, 90)).toBe(10);
    expect(gammaTiltDeg({ beta: 10, gamma: 7 }, 270)).toBe(-10);
  });
});

describe('TiltInput', () => {
  let t: TiltInput;
  beforeEach(() => { t = new TiltInput(window, new LaneSteering(12)); t.start(); });

  it('turns a right tilt into one lane step', () => {
    motion(window, 15);
    expect(t.poll()).toBe(1);
    expect(t.poll()).toBe(0);
    t.stop();
  });
  it('calibrates the neutral position', () => {
    motion(window, 10); t.calibrate();
    motion(window, 20); expect(t.poll()).toBe(0);
    motion(window, 23); expect(t.poll()).toBe(1);
    t.stop();
  });
  it('inverts the direction when asked', () => {
    t.setInvert(true);
    motion(window, 15); expect(t.poll()).toBe(-1);
    t.stop();
  });
  it('falls back to gamma when no motion events arrive', () => {
    orientation(window, 14); expect(t.poll()).toBe(1);
    t.stop();
  });
  it('prefers gravity once motion events arrive', () => {
    motion(window, 0); orientation(window, 30);
    expect(t.poll()).toBe(0);
    expect(t.hasData).toBe(true);
    t.stop();
  });
  it('stops listening after stop()', () => {
    t.stop(); motion(window, 30);
    expect(t.poll()).toBe(0);
  });
});

describe('TouchInput / KeyboardInput', () => {
  it('touch on the left half steers left once', () => {
    const c = document.createElement('canvas');
    Object.defineProperty(c, 'getBoundingClientRect', { value: () => ({ left: 0, top: 0, width: 400, height: 800 }) });
    const ti = new TouchInput(c); ti.start();
    c.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX: 50, clientY: 400 }));
    expect(ti.poll()).toBe(-1); expect(ti.poll()).toBe(0);
    c.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX: 350, clientY: 400 }));
    expect(ti.poll()).toBe(1);
    ti.stop();
  });
  it('calibrate clears a pending intent', () => {
    const c = document.createElement('canvas');
    Object.defineProperty(c, 'getBoundingClientRect', { value: () => ({ left: 0, top: 0, width: 400, height: 800 }) });
    const ti = new TouchInput(c); ti.start();
    c.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX: 50, clientY: 400 }));
    ti.calibrate(); expect(ti.poll()).toBe(0); ti.stop();
  });
  it('arrow keys steer', () => {
    const k = new KeyboardInput(window); k.start();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(k.poll()).toBe(1);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(k.poll()).toBe(-1);
    k.stop();
  });
  it('composite returns the first non-zero intent', () => {
    const a = { start() {}, stop() {}, calibrate() {}, poll: () => 0 as const };
    const b = { start() {}, stop() {}, calibrate() {}, poll: () => 1 as const };
    expect(new CompositeInput([a, b]).poll()).toBe(1);
  });
});

describe('createInput', () => {
  const canvas = () => document.createElement('canvas');
  it('falls back to touch when permission denied', async () => {
    const r = await createInput(window, canvas(), new LaneSteering(12), async () => 'denied');
    expect(r.tilt).toBe(false);
    expect(r.input).toBeInstanceOf(CompositeInput);
  });
  it('falls back to touch when unsupported', async () => {
    const r = await createInput(window, canvas(), new LaneSteering(12), async () => 'unsupported');
    expect(r.tilt).toBe(false);
  });
  it('with tilt, a screen tap does not steer (in the ride a tap honks instead)', async () => {
    const c = canvas();
    const r = await createInput(window, c, new LaneSteering(12), async () => 'granted');
    c.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX: 0, clientY: 0 }));
    expect(r.input.poll()).toBe(0);
    r.input.stop();
  });
  it('uses tilt plus keyboard when granted', async () => {
    const r = await createInput(window, canvas(), new LaneSteering(12), async () => 'granted');
    expect(r.tilt).toBe(true);
    motion(window, 15);
    expect(r.input.poll()).toBe(1);
    r.input.stop();
  });
});
