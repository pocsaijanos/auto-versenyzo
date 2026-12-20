import { CONFIG } from '../config/gameConfig';
import type { Rng } from './rng';
import { SPAWN_Y, type Entity } from './entities';

const TRAFFIC_SKINS = ['car', 'fire', 'bus', 'tractor', 'ambulance', 'garbage', 'police', 'icecream'] as const;

export type SpawnerOptions = {
  /** Két spawn-sor közötti gördülési távolság (px). */
  rowGapPx?: number;
  /** Célzott csillagszám egy alapértelmezett hosszú (180 s) menetre. */
  starsPerRideTarget?: number;
  /** Annak esélye, hogy egy nem-csillag sorba forgalom kerül. */
  trafficChance?: number;
  /** Ez a jármű nem jelenik meg a forgalomban (a játékosé, hogy ne legyen összetéveszthető). */
  excludeSkin?: string;
};

/**
 * Sorokban hoz létre forgalmat és csillagot.
 * Invariánsok: soronként legfeljebb 1 jármű (mindig marad szabad sáv); a képen legfeljebb
 * `maxVehiclesOnScreen` jármű; csillag csak olyan sávba kerül, ahol nincs a játékos előtt
 * forgalom (nincs kényszerválasztás csillag és ütközés között).
 */
export class Spawner {
  stopped = false;
  private readonly rowGap: number;
  private readonly starRatePerPx: number;
  private readonly trafficChance: number;
  private readonly skins: readonly string[];
  private sinceRow = 0;
  private traveled = 0;
  private starsSpawned = 0;
  private nextId = 1;

  constructor(private readonly rng: Rng, opts: SpawnerOptions = {}) {
    this.rowGap = opts.rowGapPx ?? 260;
    this.starRatePerPx = (opts.starsPerRideTarget ?? 17.5) / (CONFIG.defaultRideS * CONFIG.scrollSpeed);
    this.trafficChance = opts.trafficChance ?? 0.6;
    this.skins = TRAFFIC_SKINS.filter(k => k !== opts.excludeSkin);
  }

  update(_dt: number, scrollPx: number, entities: readonly Entity[]): Entity[] {
    if (this.stopped) return [];
    this.traveled += scrollPx;
    this.sinceRow += scrollPx;
    if (this.sinceRow < this.rowGap) return [];
    this.sinceRow -= this.rowGap;
    return this.spawnRow(entities);
  }

  private spawnRow(entities: readonly Entity[]): Entity[] {
    const starDue = this.traveled * this.starRatePerPx - this.starsSpawned >= 1;
    if (starDue) {
      const free = this.lanes().filter(l => !entities.some(e => e.kind === 'traffic' && e.lane === l && e.y < CONFIG.playerY));
      if (free.length > 0) {
        this.starsSpawned++;
        return [{ id: this.nextId++, kind: 'star', lane: this.pick(free), y: SPAWN_Y }];
      }
    }
    const traffic = entities.filter(e => e.kind === 'traffic').length;
    if (traffic < CONFIG.maxVehiclesOnScreen && this.rng() < this.trafficChance) {
      return [{ id: this.nextId++, kind: 'traffic', lane: this.pick(this.lanes()), y: SPAWN_Y, skin: this.pick(this.skins) }];
    }
    return [];
  }

  private lanes(): number[] { return Array.from({ length: CONFIG.laneCount }, (_, i) => i); }

  private pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.rng() * arr.length)]!; }
}
