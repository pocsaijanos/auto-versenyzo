import { CONFIG, type RideSeconds, type Sensitivity } from '../config/gameConfig';
import { isRecord, readJson, writeJson } from './jsonStore';

export type Settings = {
  version: 1;
  sound: boolean;
  music: boolean;
  rideSeconds: RideSeconds;
  sensitivity: Sensitivity;
  /** A döntés irányának megfordítása (platformonként eltérő előjel esetére). */
  invertTilt: boolean;
};

export const DEFAULT_SETTINGS: Settings = Object.freeze({
  version: 1, sound: true, music: false, rideSeconds: 180, sensitivity: 'medium', invertTilt: false,
});

const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

export class SettingsStore {
  constructor(private readonly storage: Storage, private readonly key = 'auto-jatek.settings') {}

  load(): Settings {
    const v = readJson(this.storage, this.key);
    if (!isRecord(v) || v.version !== 1) return { ...DEFAULT_SETTINGS };
    const ok = isBool(v.sound) && isBool(v.music) && isBool(v.invertTilt)
      && (CONFIG.rideDurationsS as readonly unknown[]).includes(v.rideSeconds)
      && typeof v.sensitivity === 'string' && v.sensitivity in CONFIG.sensitivityDeg;
    return ok ? {
      version: 1, sound: v.sound as boolean, music: v.music as boolean, invertTilt: v.invertTilt as boolean,
      rideSeconds: v.rideSeconds as RideSeconds, sensitivity: v.sensitivity as Sensitivity,
    } : { ...DEFAULT_SETTINGS };
  }

  save(s: Settings): void { writeJson(this.storage, this.key, s); }
}
