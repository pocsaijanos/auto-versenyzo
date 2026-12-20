import { isUnlocked, isVehicleId, type VehicleId } from '../domain/vehicles';
import { isNonNegInt, isRecord, readJson, removeKey, writeJson } from './jsonStore';

export type Progress = { version: 1; totalStars: number; selected: VehicleId; ridesCompleted: number };

export const DEFAULT_PROGRESS: Progress = Object.freeze({ version: 1, totalStars: 0, selected: 'car', ridesCompleted: 0 });

export class ProgressStore {
  constructor(private readonly storage: Storage, private readonly key = 'auto-jatek.progress') {}

  load(): Progress {
    const v = readJson(this.storage, this.key);
    if (!isRecord(v) || v.version !== 1 || !isNonNegInt(v.totalStars) || !isNonNegInt(v.ridesCompleted)) return { ...DEFAULT_PROGRESS };
    const selected = isVehicleId(v.selected) && isUnlocked(v.selected, v.totalStars) ? v.selected : 'car';
    return { version: 1, totalStars: v.totalStars, selected, ridesCompleted: v.ridesCompleted };
  }

  save(p: Progress): void { writeJson(this.storage, this.key, p); }

  reset(): void { removeKey(this.storage, this.key); }
}
