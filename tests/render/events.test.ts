import { describe, it, expect } from 'vitest';
import { duckBoxes } from '../../src/render/events';
import { CONFIG } from '../../src/config/gameConfig';

const kerbL = CONFIG.roadX - 6, kerbR = CONFIG.roadX + CONFIG.roadWidth + 6;

describe('duckBoxes (a kacsacsalád vízszintes kiterjedése)', () => {
  it('induláskor az egész család az úton és a padkán kívül, a képernyőn belül van', () => {
    const boxes = duckBoxes(0);
    expect(boxes).toHaveLength(4);
    for (const b of boxes) {
      expect(b.right).toBeLessThan(kerbL);
      expect(b.left).toBeGreaterThanOrEqual(0);
    }
  });
  it('átérve az utolsó kiskacsa is elhagyta az utat, és senki nem lóg ki a képernyőről', () => {
    for (const b of duckBoxes(1)) {
      expect(b.left).toBeGreaterThan(kerbR);
      expect(b.right).toBeLessThanOrEqual(CONFIG.logicalWidth);
    }
  });
});
