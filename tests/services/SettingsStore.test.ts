import { describe, it, expect } from 'vitest';
import { SettingsStore, DEFAULT_SETTINGS } from '../../src/services/SettingsStore';
import { MemStorage } from '../helpers/MemStorage';

describe('SettingsStore', () => {
  it('defaults: sound on, music off, 180 s, medium, not inverted', () => {
    expect(DEFAULT_SETTINGS).toEqual({ version: 1, sound: true, music: false, rideSeconds: 180, sensitivity: 'medium', invertTilt: false, steerAxis: null, steerNeutral: null });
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

describe('SettingsStore steerAxis', () => {
  it('defaults to null', () => {
    expect(new SettingsStore(new MemStorage()).load().steerAxis).toBeNull();
  });
  it('roundtrips a learned axis', () => {
    const s = new SettingsStore(new MemStorage());
    s.save({ ...DEFAULT_SETTINGS, steerAxis: [0.1, -0.9, 0.2], steerNeutral: [0, -7.5, 6.3] });
    expect(s.load().steerAxis).toEqual([0.1, -0.9, 0.2]);
    expect(s.load().steerNeutral).toEqual([0, -7.5, 6.3]);
  });
  it('keeps the other settings when an older save has no steerAxis', () => {
    const st = new MemStorage();
    st.setItem('auto-jatek.settings', JSON.stringify({ version: 1, sound: false, music: true, rideSeconds: 300, sensitivity: 'low', invertTilt: true }));
    expect(new SettingsStore(st).load()).toEqual({ version: 1, sound: false, music: true, rideSeconds: 300, sensitivity: 'low', invertTilt: true, steerAxis: null, steerNeutral: null });
  });
  it('drops an invalid axis but keeps the rest', () => {
    const st = new MemStorage();
    st.setItem('auto-jatek.settings', JSON.stringify({ ...DEFAULT_SETTINGS, sound: false, steerAxis: [1, 'x'] }));
    const v = new SettingsStore(st).load();
    expect(v.steerAxis).toBeNull(); expect(v.sound).toBe(false);
  });
});
