import { describe, it, expect } from 'vitest';
import { routePointer } from '../../src/input/pointerRouting';

function fakes(accepts = true, landscape = false) {
  const calls: string[] = [];
  const app = {
    audio: { unlock: async () => { calls.push('unlock'); } },
    scenes: { acceptsInput: () => accepts, current: { onPointer: (x: number, y: number, t: string) => calls.push(`${t}@${x},${y}`) } },
  };
  const viewport = { isLandscape: landscape, toLogical: (x: number, y: number) => ({ x: x / 2, y: y / 2 }) };
  return { app, viewport, calls };
}

describe('routePointer', () => {
  it('re-unlocks audio on every pointer up (iOS interrupts audio after backgrounding)', () => {
    const f = fakes();
    routePointer(f.app as never, f.viewport as never, 'up', 100, 200);
    expect(f.calls).toEqual(['unlock', 'up@50,100']);
  });
  it('routes down events in logical coordinates', () => {
    const f = fakes();
    routePointer(f.app as never, f.viewport as never, 'down', 10, 20);
    expect(f.calls).toEqual(['down@5,10']);
  });
  it('drops down events during the post-scene-change lock', () => {
    const f = fakes(false);
    routePointer(f.app as never, f.viewport as never, 'down', 10, 20);
    expect(f.calls).toEqual([]);
  });
  it('ignores the scene in landscape but still unlocks audio', () => {
    const f = fakes(true, true);
    routePointer(f.app as never, f.viewport as never, 'up', 10, 20);
    expect(f.calls).toEqual(['unlock']);
  });
});
