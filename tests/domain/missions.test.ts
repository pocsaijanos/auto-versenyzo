import { describe, it, expect } from 'vitest';
import { ITEM_COLORS, ITEM_SHAPES, sameItem, type Item } from '../../src/domain/items';
import { CollectMission, MissionRunner, nextSkill, type MissionLevel } from '../../src/domain/missions';
import { createRng } from '../../src/domain/rng';

const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);
const runner = (level: MissionLevel, seed = 1) => new MissionRunner(createRng(seed), { level, streak: 0 });
const stream = (r: MissionRunner, n = 100): Item[] => Array.from({ length: n }, () => r.nextItem()!);
/** Az első `n` seed küldetésének célja és a hozzá érkező csalik. */
const samples = (level: MissionLevel) => SEEDS.map(seed => {
  const r = runner(level, seed);
  const target = r.current!.target;
  const items = stream(r);
  return { target, items, wrong: items.filter(i => !sameItem(i, target)) };
});
const otherThan = (t: Item): Item => ({ shape: ITEM_SHAPES.find(s => s !== t.shape)!, color: t.color });
const finish = (r: MissionRunner) => {
  const m = r.current!;
  let last = r.collect(m.target);
  while (last !== 'complete') last = r.collect(m.target);
  return m;
};
const redGreen = (a: Item, b: Item) => [a.color, b.color].sort().join() === 'green,red';

describe('sameItem', () => {
  it('needs both shape and colour to match', () => {
    const a: Item = { shape: 'fish', color: 'red' };
    expect(sameItem(a, { shape: 'fish', color: 'red' })).toBe(true);
    expect(sameItem(a, { shape: 'fish', color: 'blue' })).toBe(false);
    expect(sameItem(a, { shape: 'apple', color: 'red' })).toBe(false);
  });
});

describe('CollectMission', () => {
  it('is done once enough items are collected', () => {
    const m = new CollectMission({ shape: 'apple', color: 'red' }, 2);
    expect([m.have, m.wrong, m.done]).toEqual([0, 0, false]);
    m.have = 2;
    expect(m.done).toBe(true);
  });
});

describe('MissionRunner', () => {
  it.each([[1, 1], [2, 3], [3, 3], [4, 4], [5, 5]] as const)('level %i needs %i items', (level, need) => {
    expect(runner(level).current!.need).toBe(need);
  });
  it.each([1, 2] as const)('level %i has no distractors', level => {
    for (const s of samples(level)) expect(s.wrong).toEqual([]);
  });
  it('level 3 distractors have a different shape', () => {
    for (const { target, wrong } of samples(3)) {
      expect(wrong.length).toBeGreaterThan(0);
      for (const d of wrong) expect(d.shape).not.toBe(target.shape);
    }
  });
  it('level 4 distractors have the same shape in another colour', () => {
    for (const { target, wrong } of samples(4)) {
      expect(wrong.length).toBeGreaterThan(0);
      for (const d of wrong) { expect(d.shape).toBe(target.shape); expect(d.color).not.toBe(target.color); }
    }
  });
  it('level 5 mixes both kinds of distractor', () => {
    const all = samples(5).flatMap(s => s.wrong.map(d => d.shape === s.target.shape));
    expect(all).toContain(true);
    expect(all).toContain(false);
  });
  it.each([4, 5] as const)('level %i never pairs red with green on the same shape', level => {
    for (const { target, wrong } of samples(level))
      for (const d of wrong) if (d.shape === target.shape) expect(redGreen(d, target)).toBe(false);
  });
  it.each([3, 4, 5] as const)('level %i sends at most 2 distractors in a row', level => {
    let longest = 0;
    for (const { target, items } of samples(level)) {
      let run = 0;
      for (const i of items) { run = sameItem(i, target) ? 0 : run + 1; longest = Math.max(longest, run); }
    }
    expect(longest).toBe(2);
  });
  it('a wrong item takes nothing away', () => {
    const r = runner(3);
    expect(r.collect(otherThan(r.current!.target))).toBe('other');
    expect(r.current!.have).toBe(0);
    expect(r.current!.wrong).toBe(1);
  });
  it('a matching item counts, the last one completes', () => {
    const r = runner(2);
    const t = r.current!.target;
    expect([r.collect(t), r.collect(t), r.collect(t)]).toEqual(['match', 'match', 'complete']);
  });
  it('after completion there is no mission for 8 s, then one with another target', () => {
    for (const seed of SEEDS) {
      const r = runner(1, seed);
      for (let n = 0; n < 5; n++) {
        const old = finish(r).target;
        expect(r.current).toBeNull();
        expect(r.nextItem()).toBeNull();
        r.update(7.9);
        expect(r.current).toBeNull();
        r.update(0.2);
        expect(sameItem(r.current!.target, old)).toBe(false);
      }
    }
  });
  it('update does not replace a running mission', () => {
    const r = runner(1);
    const m = r.current;
    r.update(100);
    expect(r.current).toBe(m);
  });
  it('an item collected between missions has no effect', () => {
    const r = runner(1);
    const t = finish(r).target;
    const skill = r.skill;
    expect(r.collect(t)).toBe('other');
    expect(r.collect(otherThan(t))).toBe('other');
    expect(r.skill).toEqual(skill);
    r.update(8.1);
    expect([r.current!.have, r.current!.wrong]).toEqual([0, 0]);
  });
  it('updates the skill at completion and uses it for the next mission', () => {
    const r = runner(1);
    finish(r);
    expect(r.skill).toEqual({ level: 1, streak: 1 });
    r.update(8.1);
    finish(r);
    expect(r.skill).toEqual({ level: 2, streak: 0 });
    r.update(8.1);
    expect(r.current!.need).toBe(3);
  });
  it('counts the wrong items of the current mission only', () => {
    const r = runner(3);
    for (let i = 0; i < 3; i++) r.collect(otherThan(r.current!.target));
    expect(r.skill).toEqual({ level: 3, streak: 0 });
    finish(r);
    expect(r.skill).toEqual({ level: 2, streak: 0 });
    r.update(8.1);
    finish(r);
    expect(r.skill).toEqual({ level: 2, streak: 1 });
  });
  it('is deterministic for a seed', () => {
    expect(stream(runner(5, 7))).toEqual(stream(runner(5, 7)));
    expect(new Set(SEEDS.map(s => JSON.stringify(runner(1, s).current!.target))).size)
      .toBeGreaterThan(ITEM_COLORS.length);
  });
});

describe('nextSkill', () => {
  it.each([
    [2, 0, 1, 2, 1], [2, 1, 0, 3, 0], [2, 1, 2, 2, 0], [3, 1, 3, 2, 0], [1, 0, 9, 1, 0], [5, 1, 0, 5, 0],
  ] as const)('level %i streak %i with %i wrong → level %i streak %i', (level, streak, wrong, toLevel, toStreak) => {
    expect(nextSkill({ level, streak }, wrong)).toEqual({ level: toLevel, streak: toStreak });
  });
});
