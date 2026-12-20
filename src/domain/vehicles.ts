import { CONFIG } from '../config/gameConfig';

export const VEHICLES = ['car', 'fire', 'bus', 'tractor', 'ambulance', 'garbage', 'police', 'icecream'] as const;
export type VehicleId = (typeof VEHICLES)[number];

/** Kumulált küszöbök: az i. jármű (i ≥ 1) ennyi összegyűjtött csillagnál nyílik. Az elsőé 0. */
const THRESHOLDS: readonly number[] = CONFIG.unlockCosts.reduce<number[]>((acc, c) => [...acc, acc[acc.length - 1]! + c], [0]);

export function isVehicleId(v: unknown): v is VehicleId {
  return typeof v === 'string' && (VEHICLES as readonly string[]).includes(v);
}

export function unlockedCount(totalStars: number): number {
  return THRESHOLDS.filter(t => totalStars >= t).length;
}

export function isUnlocked(id: VehicleId, totalStars: number): boolean {
  return totalStars >= THRESHOLDS[VEHICLES.indexOf(id)]!;
}

export type UnlockProgress = { complete: true } | { complete: false; have: number; need: number; next: VehicleId };

export function progressToNext(totalStars: number): UnlockProgress {
  const n = unlockedCount(totalStars);
  if (n >= VEHICLES.length) return { complete: true };
  const from = THRESHOLDS[n - 1]!, to = THRESHOLDS[n]!;
  return { complete: false, have: totalStars - from, need: to - from, next: VEHICLES[n]! };
}

/** 0..1 – a következő feloldásig tartó szakasz kitöltöttsége (minden feloldva: 1). */
export function vehicleBarFraction(p: UnlockProgress): number {
  return p.complete ? 1 : p.have / p.need;
}
