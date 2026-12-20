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
    const p = { version: 1 as const, totalStars: 50, selected: 'bus' as const, ridesCompleted: 4 };
    ps.save(p);
    expect(ps.load()).toEqual(p);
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
