import { describe, it, expect } from 'vitest';
import { ForkEvent } from '../../../src/domain/events/ForkEvent';
import { EVENT_SPAWN_Y, type RoadEventOutcome } from '../../../src/domain/events/RoadEvent';
import { sameItem } from '../../../src/domain/items';
import { createRng } from '../../../src/domain/rng';
import { CONFIG } from '../../../src/config/gameConfig';

const DT = 1 / 60;
const make = (seed = 1) => new ForkEvent(createRng(seed));
const step = (e: ForkEvent, lane = 1, dt = DT) => e.update(dt, Math.min(CONFIG.scrollSpeed * e.speedLimit * dt, e.maxScrollPx), lane);
function run(e: ForkEvent, seconds: number, lane = 1): RoadEventOutcome[] {
  const out: RoadEventOutcome[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) out.push(...step(e, lane));
  return out;
}
function until(e: ForkEvent, cond: () => boolean, lane = 1): RoadEventOutcome[] {
  const out: RoadEventOutcome[] = [];
  for (let i = 0; i < 3000 && !cond(); i++) out.push(...step(e, lane));
  expect(cond()).toBe(true);
  return out;
}
const goodLane = (e: ForkEvent) => (sameItem(e.signs.left, e.target) ? 0 : 2);

describe('ForkEvent: táblák', () => {
  it('pontosan az egyik tábla a látott tárgy, a másik más alakú és más színű, sosem piros–zöld; mindkét oldal előfordul', () => {
    const sides = new Set<string>(), targets = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const e = make(seed), { left, right } = e.signs;
      const l = sameItem(left, e.target), r = sameItem(right, e.target);
      expect(l !== r).toBe(true);
      const other = l ? right : left;
      expect(other.shape).not.toBe(e.target.shape);
      expect(other.color).not.toBe(e.target.color);
      expect([e.target.color, other.color].sort()).not.toEqual(['green', 'red']);
      sides.add(l ? 'left' : 'right'); targets.add(`${e.target.shape}-${e.target.color}`);
    }
    expect([...sides].sort()).toEqual(['left', 'right']);
    expect(targets.size).toBe(16);
  });
});

describe('ForkEvent: szakaszok', () => {
  it('2,5 s-ig látszik, majd 2 s-ig semmi, utána jönnek a táblák', () => {
    const e = make();
    expect(e.phase).toBe('show');
    run(e, CONFIG.forkShowS - 0.05);
    expect(e.phase).toBe('show');
    run(e, 0.1);
    expect(e.phase).toBe('hide');
    run(e, CONFIG.forkHideS - 0.1);
    expect(e.phase).toBe('hide');
    run(e, 0.1);
    expect(e.phase).toBe('approach');
  });

  it('show és hide alatt y nem mozdul, sebesség, gomb és sávzár nincs korlátozva', () => {
    const e = make();
    run(e, CONFIG.forkShowS + CONFIG.forkHideS - 0.05);
    expect([e.kind, e.y, e.speedLimit, e.maxScrollPx, e.action, e.blockedLane, e.forcedLane, e.done])
      .toEqual(['fork', EVENT_SPAWN_Y, 1, Infinity, null, null, null, false]);
    run(e, 1);
    expect(e.y).toBeGreaterThan(EVENT_SPAWN_Y);
  });

  it('a kártya lágyan jön és megy a bemutatón belül', () => {
    const e = make();
    expect(e.cardAlpha).toBe(0);
    run(e, 0.15);
    expect(e.cardAlpha).toBeCloseTo(0.5, 1);
    run(e, 1);
    expect(e.cardAlpha).toBe(1);
    run(e, CONFIG.forkShowS - 1.3);
    expect(e.cardAlpha).toBeCloseTo(0.5, 1);
    run(e, 0.3);
    expect(e.cardAlpha).toBe(0);
  });

  it('a press semmit sem csinál', () => {
    const e = make();
    e.press();
    expect([e.action, e.phase]).toEqual([null, 'show']);
  });
});

describe('ForkEvent: döntés', () => {
  it('a jó oldal +2 csillag, pontosan egyszer, y ≥ 800-nál', () => {
    for (const seed of [1, 2, 3, 4]) {
      const e = make(seed), lane = goodLane(e);
      const out: RoadEventOutcome[] = [];
      while (e.y < 800) { expect(out).toEqual([]); out.push(...step(e, lane)); }
      expect(out).toEqual([{ type: 'reward', stars: CONFIG.forkRewardStars }]);
      expect([e.phase, e.picked]).toEqual(['passed', lane === 0 ? 'left' : 'right']);
      expect(run(e, 8, lane === 0 ? 2 : 0)).toEqual([]);
    }
  });

  it('a rossz oldal is továbbvisz: other cue, jutalom és kiemelés nincs, done lesz', () => {
    for (const seed of [1, 2, 3, 4]) {
      const e = make(seed), lane = 2 - goodLane(e);
      const out = until(e, () => e.done, lane);
      expect(out).toEqual([{ type: 'cue', cue: 'other' }]);
      expect(e.picked).toBeNull();
    }
  });

  it('done akkor lesz, amikor a sziget vége elhagyta a képernyőt', () => {
    const e = make();
    until(e, () => e.done, 0);
    expect(e.y - CONFIG.forkIslandPx).toBeGreaterThan(CONFIG.logicalHeight + 50);
    expect(e.y - CONFIG.forkIslandPx).toBeLessThan(CONFIG.logicalHeight + 53);
  });
});

describe('ForkEvent: a középső sáv', () => {
  it('középen maradva forcedLane = 0, mielőtt a sziget odaér, amíg a sáv 0 nem lesz', () => {
    const e = make();
    until(e, () => e.y >= 640);
    expect([e.forcedLane, e.blockedLane]).toEqual([null, null]);
    until(e, () => e.y >= 650);
    expect(e.forcedLane).toBe(0);
    step(e, 1);
    expect(e.forcedLane).toBe(0);
    step(e, 0);
    expect(e.forcedLane).toBeNull();
  });

  it('szélső sávban haladó autót nem kényszerít', () => {
    for (const lane of [0, 2]) {
      const e = make();
      until(e, () => e.y >= 700, lane);
      expect(e.forcedLane).toBeNull();
    }
  });

  it('a sziget mellett a középső sáv zárt, utána szabad', () => {
    const e = make();
    while (!e.done) {
      step(e, 0);
      expect(e.blockedLane).toBe(e.y >= 650 && e.y - CONFIG.forkIslandPx < 845 ? 1 : null);
    }
    expect(e.blockedLane).toBeNull();
  });
});
