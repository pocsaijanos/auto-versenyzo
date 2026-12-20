import { describe, it, expect } from 'vitest';
import { SettingsStore, DEFAULT_SETTINGS } from '../../src/services/SettingsStore';
import { MemStorage } from '../helpers/MemStorage';

describe('SettingsStore', () => {
  it('defaults: sound on, music off, 180 s, medium, not inverted', () => {
    expect(DEFAULT_SETTINGS).toEqual({ version: 1, sound: true, music: false, rideSeconds: 180, sensitivity: 'medium', invertTilt: false });
    expect(new SettingsStore(new MemStorage()).load()).toEqual(DEFAULT_SETTINGS);
  });
  it('rejects an invalid ride length', () => {
    const st = new MemStorage();
    st.setItem('auto-jatek.settings', JSON.stringify({ ...DEFAULT_SETTINGS, rideSeconds: 999 }));
    expect(new SettingsStore(st).load()).toEqual(DEFAULT_SETTINGS);
  });
  it('roundtrips', () => {
    const s = new SettingsStore(new MemStorage());
    const v = { ...DEFAULT_SETTINGS, sound: false, rideSeconds: 120 as const, sensitivity: 'high' as const, invertTilt: true };
    s.save(v); expect(s.load()).toEqual(v);
  });
  it('save swallows storage errors', () => {
    const st = new MemStorage(); st.setItem = () => { throw new Error('x'); };
    expect(() => new SettingsStore(st).save(DEFAULT_SETTINGS)).not.toThrow();
  });
});
