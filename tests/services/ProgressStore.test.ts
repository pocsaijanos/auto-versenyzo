import { describe, it, expect } from 'vitest';
import { ProgressStore, DEFAULT_PROGRESS } from '../../src/services/ProgressStore';
import { MemStorage } from '../helpers/MemStorage';


describe('ProgressStore', () => {
  it('returns defaults when nothing is stored', () => {
    expect(new ProgressStore(new MemStorage()).load()).toEqual(DEFAULT_PROGRESS);
  });
  it.each(['{', '{"version":99}', '{"version":1,"totalStars":"x","selected":"car","ridesCompleted":0}', 'null', '[]',
    '{"version":1,"totalStars":-5,"selected":"car","ridesCompleted":0}'])('load returns defaults for corrupt JSON / unknown version: %s', raw => {
    const st = new MemStorage(); st.setItem('auto-jatek.progress', raw);
    expect(new ProgressStore(st).load()).toEqual(DEFAULT_PROGRESS);
  });
  it('load resets selected to car when it is locked', () => {
    const st = new MemStorage();
    st.setItem('auto-jatek.progress', JSON.stringify({ version: 1, totalStars: 3, selected: 'icecream', ridesCompleted: 1 }));
    expect(new ProgressStore(st).load().selected).toBe('car');
  });
  it('load resets an unknown vehicle id to car', () => {
    const st = new MemStorage();
    st.setItem('auto-jatek.progress', JSON.stringify({ version: 1, totalStars: 300, selected: 'rocket', ridesCompleted: 1 }));
    expect(new ProgressStore(st).load().selected).toBe('car');
  });
  it('roundtrips save → load', () => {
    const ps = new ProgressStore(new MemStorage());
    const p = { version: 1 as const, totalStars: 50, selected: 'bus' as const, ridesCompleted: 4, mission: { level: 3 as const, streak: 1 as const } };
    ps.save(p);
    expect(ps.load()).toEqual(p);
  });
  it.each([
    undefined, null, [], { level: 9, streak: 0 }, { level: 0, streak: 0 }, { level: 2.5, streak: 0 },
    { level: 'x' }, { level: 2 }, { level: 2, streak: 2 },
  ])('a missing or broken mission level (%j) keeps the progress', mission => {
    const st = new MemStorage();
    st.setItem('auto-jatek.progress', JSON.stringify({ version: 1, totalStars: 60, selected: 'bus', ridesCompleted: 7, mission }));
    expect(new ProgressStore(st).load())
      .toEqual({ version: 1, totalStars: 60, selected: 'bus', ridesCompleted: 7, mission: { level: 1, streak: 0 } });
  });
  it('defaults start at level 1 and are never shared mutable objects', () => {
    const ps = new ProgressStore(new MemStorage());
    expect(ps.load().mission).toEqual({ level: 1, streak: 0 });
    expect(Object.isFrozen(DEFAULT_PROGRESS.mission)).toBe(true);
    ps.load().mission.level = 4;
    expect(ps.load().mission.level).toBe(1);
  });
  it('save swallows storage errors', () => {
    const st = new MemStorage(); st.setItem = () => { throw new Error('QuotaExceeded'); };
    expect(() => new ProgressStore(st).save(DEFAULT_PROGRESS)).not.toThrow();
  });
  it('load survives a throwing getItem', () => {
    const st = new MemStorage(); st.getItem = () => { throw new Error('SecurityError'); };
    expect(new ProgressStore(st).load()).toEqual(DEFAULT_PROGRESS);
  });
  it('reset clears progress', () => {
    const ps = new ProgressStore(new MemStorage());
    ps.save({ ...DEFAULT_PROGRESS, totalStars: 99 }); ps.reset();
    expect(ps.load()).toEqual(DEFAULT_PROGRESS);
  });
});
