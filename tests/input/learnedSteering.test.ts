import { describe, it, expect } from 'vitest';
import { learnSteerAxis, learnedTiltDeg, TiltInput } from '../../src/input/InputProvider';
import { LaneSteering } from '../../src/domain/LaneSteering';

const D = Math.PI / 180, G = 9.81;
type V = [number, number, number];
/** Gravitáció egy tetszőleges tengely körüli forgatás után (Rodrigues). */
function rotate(v: V, axis: V, deg: number): V {
  const [x, y, z] = v, n = Math.hypot(...axis), [a, b, c] = axis.map(t => t / n) as V, t = deg * D;
  const cos = Math.cos(t), sin = Math.sin(t), dot = a * x + b * y + c * z;
  return [
    x * cos + (b * z - c * y) * sin + a * dot * (1 - cos),
    y * cos + (c * x - a * z) * sin + b * dot * (1 - cos),
    z * cos + (a * y - b * x) * sin + c * dot * (1 - cos),
  ];
}
// Kézben tartott tablet: kb. 50°-ban hátradöntve
const neutral = rotate([0, 0, G], [1, 0, 0], 50);

describe('learned steering', () => {
  // A „kormány” mozdulat bármelyik tengely körül lehet: a képernyő normálisa (igazi kormány),
  // a hosszanti vagy a keresztirányú tengely – a betanítás után mindre ugyanúgy kell reagálni.
  for (const [name, axis] of [['képernyő-normális (kormány)', [0, 0, 1]], ['hosszanti tengely', [0, 1, 0]], ['keresztirányú tengely', [1, 0, 0]]] as [string, V][]) {
    it(`measures rotation around the demonstrated axis: ${name}`, () => {
      const right = rotate(neutral, axis, 20);
      const u = learnSteerAxis(neutral, right)!;
      // A gravitáció a forgatásnál kisebb szöggel fordul, ha a tengely nem merőleges rá (|a × ĝ| ≤ 1).
      const plus = learnedTiltDeg(rotate(neutral, axis, 12), neutral, u);
      const minus = learnedTiltDeg(rotate(neutral, axis, -12), neutral, u);
      expect(plus).toBeGreaterThan(12 * 0.6); expect(plus).toBeLessThanOrEqual(12.01);
      expect(minus).toBeCloseTo(-plus, 0);
    });
  }

  it('ignores rotation around a different axis (e.g. forward/back tilt)', () => {
    const u = learnSteerAxis(neutral, rotate(neutral, [0, 0, 1], 20))!;
    expect(Math.abs(learnedTiltDeg(rotate(neutral, [1, 0, 0], 15), neutral, u))).toBeLessThan(2);
  });

  it('returns null when the demonstrated movement is too small', () => {
    expect(learnSteerAxis(neutral, rotate(neutral, [0, 0, 1], 2))).toBeNull();
  });

  it('TiltInput uses a learned axis: the demonstrated right turn steers right', () => {
    const t = new TiltInput(window, new LaneSteering(12));
    t.start();
    const send = (g: V) => window.dispatchEvent(Object.assign(new Event('devicemotion'), { accelerationIncludingGravity: { x: g[0], y: g[1], z: g[2] } }));
    const axis: V = [0, 1, 0]; // eltér a képernyő-x módszertől
    send(neutral); const g0 = t.gravity()!;
    send(rotate(neutral, axis, 20)); const g1 = t.gravity()!;
    t.setSteerAxis(learnSteerAxis(g0, g1));
    send(neutral); t.calibrate();
    send(rotate(neutral, axis, 20)); expect(t.poll()).toBe(1);
    for (let i = 0; i < 20; i++) { send(neutral); t.poll(); } // pihenő középen (visszalendülés-védelem)
    send(rotate(neutral, axis, -20)); expect(t.poll()).toBe(-1);
    t.stop();
  });
});

describe('learned neutral', () => {
  const send = (g: V) => window.dispatchEvent(Object.assign(new Event('devicemotion'), { accelerationIncludingGravity: { x: g[0], y: g[1], z: g[2] } }));
  const axis: V = [0, 0, 1];
  it('calibrate() at ride start does not move the neutral away from the learned one', () => {
    const t = new TiltInput(window, new LaneSteering(7)); t.start();
    const u = learnSteerAxis(neutral, rotate(neutral, axis, 20))!;
    t.setSteerAxis(u, neutral);
    send(rotate(neutral, axis, 8)); t.calibrate(); // a gyerek épp ferdén tartja, amikor indul a menet
    send(neutral); // visszaveszi a megszokott tartást
    expect(t.poll()).toBe(0);
    expect(Math.abs(t.tiltDeg()!)).toBeLessThan(1);
    t.stop();
  });
  it('slowly follows a small posture drift while not steering', () => {
    const t = new TiltInput(window, new LaneSteering(7)); t.start();
    t.setSteerAxis(learnSteerAxis(neutral, rotate(neutral, axis, 20))!, neutral);
    const drift = rotate(neutral, axis, 3);
    send(drift);
    const first = Math.abs(t.tiltDeg()!);
    for (let i = 0; i < 300; i++) { send(drift); t.poll(); } // ~5 s
    expect(first).toBeGreaterThan(1.5);
    expect(Math.abs(t.tiltDeg()!)).toBeLessThan(0.5);
    t.stop();
  });
  it('does not adapt the neutral while steering (beyond the deadzone)', () => {
    const t = new TiltInput(window, new LaneSteering(7)); t.start();
    t.setSteerAxis(learnSteerAxis(neutral, rotate(neutral, axis, 20))!, neutral);
    const held = rotate(neutral, axis, 15);
    for (let i = 0; i < 300; i++) { send(held); t.poll(); }
    expect(t.tiltDeg()!).toBeGreaterThan(8);
    t.stop();
  });
});
