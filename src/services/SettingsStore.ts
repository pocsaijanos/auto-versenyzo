import { CONFIG, type RideSeconds } from '../config/gameConfig';
import { isRecord, readJson, writeJson } from './jsonStore';

export type Settings = {
  version: 1;
  sound: boolean;
  music: boolean;
  rideSeconds: RideSeconds;
};

export const DEFAULT_SETTINGS: Settings = Object.freeze({
  version: 1, sound: true, music: false, rideSeconds: 180,
});

const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isRideSeconds = (v: unknown): v is RideSeconds => (CONFIG.rideDurationsS as readonly unknown[]).includes(v);

export class SettingsStore {
  constructor(private readonly storage: Storage, private readonly key = 'auto-jatek.settings') {}

  load(): Settings {
    const v = readJson(this.storage, this.key);
    if (!isRecord(v) || v.version !== 1) return { ...DEFAULT_SETTINGS };
    // A régi mentések döntés-mezőit (érzékenység, tengely) figyelmen kívül hagyjuk; a többi beállítás megmarad.
    if (!isBool(v.sound) || !isBool(v.music) || !isRideSeconds(v.rideSeconds)) return { ...DEFAULT_SETTINGS };
    return { version: 1, sound: v.sound, music: v.music, rideSeconds: v.rideSeconds };
  }

  save(s: Settings): void { writeJson(this.storage, this.key, s); }
}
