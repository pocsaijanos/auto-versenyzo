import { CONFIG } from '../config/gameConfig';
import { laneCenterX } from './PlayerCar';
import type { Item } from './items';

export type Entity = {
  id: number;
  kind: 'traffic' | 'star' | 'item';
  lane: number;
  /** Logikai px, a jármű/csillag/tárgy középpontja; lefelé nő. */
  y: number;
  skin?: string;
  /** Küldetéstárgy (`kind: 'item'`). */
  item?: Item;
  collected?: boolean;
  /** A játékos már nekiment (egy jármű csak egyszer okoz lassulást). */
  hit?: boolean;
  /** Félrehúzódás (dudálásra): ebből a sávból indult; `yieldT` a dudálás óta eltelt idő (s). */
  fromLane?: number;
  yieldT?: number;
  /** Ennyi ideig csak villog, mielőtt elindul (s). */
  signalS?: number;
};

/** 0..1 – a félrehúzódó sávváltás rajzolt állása (1 = kész vagy nincs folyamatban). */
export function yieldProgress(e: Entity): number {
  if (e.yieldT === undefined) return 1;
  const t = (e.yieldT - (e.signalS ?? 0)) / (CONFIG.yieldLaneChangeMs / 1000);
  return Math.max(0, Math.min(1, t));
}

/** Az index állapota: -1 bal, 1 jobb, 0 nem világít (villogás „ki” fázisa vagy nincs index). */
export function blinker(e: Entity): -1 | 0 | 1 {
  if (e.yieldT === undefined || e.fromLane === undefined) return 0;
  const total = (e.signalS ?? 0) + CONFIG.yieldLaneChangeMs / 1000;
  if (e.yieldT >= total) return 0;
  if (e.yieldT % CONFIG.blinkPeriodS >= CONFIG.blinkPeriodS / 2) return 0;
  return e.lane > e.fromLane ? 1 : -1;
}

const easeInOut = (t: number) => t * t * (3 - 2 * t);

/** Az entitás rajzolási x-e; félrehúzódás közben a két sáv között. */
export function entityX(e: Entity): number {
  const to = laneCenterX(e.lane);
  const p = yieldProgress(e);
  if (e.fromLane === undefined || p >= 1) return to;
  const from = laneCenterX(e.fromLane);
  return from + (to - from) * easeInOut(p);
}

export const SPAWN_Y = -120;
const DESPAWN_Y = CONFIG.logicalHeight + 120;

/**
 * Elmozdítja az entitásokat az út görgetésével (scrollPx = ennyi px-t haladt a játékos).
 * A csillag és a tárgy az úttal együtt mozog, a forgalom a saját sebessége miatt lassabban közeledik.
 * Visszaadja a képernyőn még bent lévőket.
 */
export function advanceEntities(entities: Entity[], scrollPx: number): Entity[] {
  const out: Entity[] = [];
  for (const e of entities) {
    e.y += e.kind === 'traffic' ? scrollPx * (1 - CONFIG.trafficSpeedFactor) : scrollPx;
    if (e.y <= DESPAWN_Y && !e.collected) out.push(e);
  }
  return out;
}
