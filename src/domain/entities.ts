import { CONFIG } from '../config/gameConfig';

export type Entity = {
  id: number;
  kind: 'traffic' | 'star';
  lane: number;
  /** Logikai px, a jármű/csillag középpontja; lefelé nő. */
  y: number;
  skin?: string;
  collected?: boolean;
  /** A játékos már nekiment (egy jármű csak egyszer okoz lassulást). */
  hit?: boolean;
};

export const SPAWN_Y = -120;
const DESPAWN_Y = CONFIG.logicalHeight + 120;

/**
 * Elmozdítja az entitásokat az út görgetésével (scrollPx = ennyi px-t haladt a játékos).
 * A csillag az úttal együtt mozog, a forgalom a saját sebessége miatt lassabban közeledik.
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
