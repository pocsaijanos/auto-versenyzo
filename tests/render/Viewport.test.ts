import { describe, it, expect } from 'vitest';
import { Viewport } from '../../src/render/Viewport';

const fakeWin = (w: number, h: number, dpr: number) => ({ innerWidth: w, innerHeight: h, devicePixelRatio: dpr }) as unknown as Window;
const canvas = () => {
  const c = document.createElement('canvas');
  Object.defineProperty(c, 'getBoundingClientRect', { value: () => ({ left: 0, top: 0 }) });
  return c;
};

describe('Viewport', () => {
  it('maps the screen center to the logical center on a 9:16 screen', () => {
    const c = canvas(); const v = new Viewport(c, fakeWin(1080, 1920, 2));
    expect(v.toLogical(540, 960)).toEqual({ x: 270, y: 480 });
    expect(c.width).toBe(2160); expect(c.height).toBe(3840);
  });
  it('letterboxes a square screen', () => {
    const v = new Viewport(canvas(), fakeWin(1000, 1000, 1));
    const s = 1000 / 960, off = (1000 - 540 * s) / 2;
    const p = v.toLogical(off, 0);
    expect(p.x).toBeCloseTo(0); expect(p.y).toBeCloseTo(0);
    const q = v.toLogical(off + 540 * s, 1000);
    expect(q.x).toBeCloseTo(540); expect(q.y).toBeCloseTo(960);
  });
  it('reports landscape', () => {
    expect(new Viewport(canvas(), fakeWin(1200, 800, 1)).isLandscape).toBe(true);
    expect(new Viewport(canvas(), fakeWin(800, 1200, 1)).isLandscape).toBe(false);
  });
});
