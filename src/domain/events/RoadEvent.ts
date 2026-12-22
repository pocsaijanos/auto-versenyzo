import { CONFIG } from '../../config/gameConfig';
import type { VehicleId } from '../vehicles';

export type RoadEventKind = 'crossing' | 'fork' | 'job';
export type EventAction = 'brake' | 'go' | 'water' | 'door' | 'bin';
export type EventCue = 'step' | 'go' | 'other';
export type RoadEventOutcome = { type: 'reward'; stars: number } | { type: 'cue'; cue: EventCue };

/** Ennyiről indul a helyszín logikai y-ja. */
export const EVENT_SPAWN_Y = -220;

/** Egy útközbeni esemény állapotgépe. */
export interface RoadEvent {
  readonly kind: RoadEventKind;
  /** A helyszín logikai y-ja. */
  readonly y: number;
  readonly done: boolean;
  /** null: nincs gomb. */
  readonly action: EventAction | null;
  /** 0..1; 0 = áll. */
  readonly speedLimit: number;
  /** Ennyit gördülhet még a megállásig (különben Infinity). */
  readonly maxScrollPx: number;
  readonly blockedLane: number | null;
  readonly forcedLane: number | null;
  press(): void;
  update(dt: number, scrollPx: number, lane: number): RoadEventOutcome[];
}

/** Megállási lassulás: a ponttól `rampPx`-re kezd lassítani, a ponton (±0,5 px) áll. */
export function stopLimit(distPx: number, rampPx: number): number {
  if (distPx <= 0.5) return 0;
  return Math.min(1, Math.max(0.1, distPx / rampPx));
}

/** Lágy elindulás a megállás után: 0.2-ről 1 s alatt 1-re. */
export function softStart(sinceS: number): number {
  return Math.min(1, 0.2 + 0.8 * sinceS);
}

export type JobVehicle = 'fire' | 'bus' | 'garbage';

export function hasJob(v: VehicleId): v is JobVehicle {
  return v === 'fire' || v === 'bus' || v === 'garbage';
}

/** A menet eseményei: a feladatos jármű feladata az első, a többi helyen zebra és elágazás váltakozik. */
export function eventPlan(durationS: number, rideIndex: number, vehicle: VehicleId): { atS: number; kind: RoadEventKind }[] {
  const slots = durationS >= CONFIG.rideDurationsS[2] ? CONFIG.eventSlotsLong : CONFIG.eventSlots;
  const job = hasJob(vehicle);
  return slots.map((slot, i) => ({
    atS: slot * durationS,
    kind: job && i === 0 ? 'job' : (rideIndex + i - (job ? 1 : 0)) % 2 === 0 ? 'crossing' : 'fork',
  }));
}
