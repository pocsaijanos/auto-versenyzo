import { describe, it, expect } from 'vitest';
import { jobProps } from '../../src/render/jobs';
import { makeButton } from '../../src/render/ui';
import { CONFIG } from '../../src/config/gameConfig';

const kerbR = CONFIG.roadX + CONFIG.roadWidth + 8;
/** A jobb szélen futó menet-jelző (x = W − 22) zászlója és autója idáig nyúlik balra. */
const TRACK_LEFT = CONFIG.logicalWidth - 30;
const Y = CONFIG.jobStopY;
const button = makeButton('water', CONFIG.logicalWidth - 56, CONFIG.logicalHeight - 110, 100);

describe.each([['fire', 1], ['bus', 5], ['garbage', 3]] as const)('%s helyszín', (vehicle, count) => {
  const boxes = jobProps(vehicle, Y);
  it('minden eleme a füvön, a sávokon és a menet-jelzőn kívül, y−100 … y+35 között, a gomb fölött', () => {
    expect(boxes.length).toBe(count);
    for (const b of boxes) {
      expect(b.x).toBeGreaterThanOrEqual(kerbR);
      expect(b.x + b.w).toBeLessThanOrEqual(TRACK_LEFT);
      expect(b.y).toBeGreaterThanOrEqual(Y - 100);
      expect(b.y + b.h).toBeLessThanOrEqual(Y + 35);
      expect(b.y + b.h).toBeLessThan(button.y);
    }
  });
  it('az elemek nem fedik egymást', () => {
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b =>
      expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)));
  });
});
