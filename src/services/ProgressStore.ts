import { START_SKILL, type MissionLevel, type MissionSkill } from '../domain/missions';
import { isUnlocked, isVehicleId, type VehicleId } from '../domain/vehicles';
import { isNonNegInt, isRecord, readJson, removeKey, writeJson } from './jsonStore';

export type Progress = { version: 1; totalStars: number; selected: VehicleId; ridesCompleted: number; mission: MissionSkill };

export const DEFAULT_PROGRESS: Progress = Object.freeze({
  version: 1, totalStars: 0, selected: 'car', ridesCompleted: 0, mission: START_SKILL,
});

const defaults = (): Progress => ({ ...DEFAULT_PROGRESS, mission: { ...START_SKILL } });

/** Hiányzó vagy sérült szint csak a szintet állítja vissza, a haladás többi része megmarad. */
function readMission(v: unknown): MissionSkill {
  if (isRecord(v) && isNonNegInt(v.level) && v.level >= 1 && v.level <= 5 && (v.streak === 0 || v.streak === 1)) {
    return { level: v.level as MissionLevel, streak: v.streak };
  }
  return { ...START_SKILL };
}

export class ProgressStore {
  constructor(private readonly storage: Storage, private readonly key = 'auto-jatek.progress') {}

  load(): Progress {
    const v = readJson(this.storage, this.key);
    if (!isRecord(v) || v.version !== 1 || !isNonNegInt(v.totalStars) || !isNonNegInt(v.ridesCompleted)) return defaults();
    const selected = isVehicleId(v.selected) && isUnlocked(v.selected, v.totalStars) ? v.selected : 'car';
    return { version: 1, totalStars: v.totalStars, selected, ridesCompleted: v.ridesCompleted, mission: readMission(v.mission) };
  }

  save(p: Progress): void { writeJson(this.storage, this.key, p); }

  reset(): void { removeKey(this.storage, this.key); }
}
