import { CONFIG } from '../config/gameConfig';
import type { Rng } from './rng';
import { SPAWN_Y, type Entity } from './entities';
import type { SpawnHold } from './events/RoadEventDirector';
import type { Item } from './items';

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
  /** Küldetéstárgyak forrása; nélküle nem jön tárgy. */
  items?: { nextItem(): Item | null };
};

/**
 * Sorokban hoz létre forgalmat, csillagot és küldetéstárgyat.
 * Invariánsok: soronként legfeljebb 1 jármű (mindig marad szabad sáv); a képen legfeljebb
 * `maxVehiclesOnScreen` jármű; csillag és tárgy csak olyan sávba kerül, ahol nincs a játékos előtt
 * forgalom (nincs kényszerválasztás gyűjtés és ütközés között).
 */
export class Spawner {
  stopped = false;
  /** Útközbeni esemény visszatartása: `traffic` csak forgalmat, `all` mindent; az útszámlálók futnak tovább. */
  hold: SpawnHold = 'none';
  private readonly rowGap: number;
  private readonly starRatePerPx: number;
  private readonly trafficChance: number;
  private readonly skins: readonly string[];
  private sinceRow = 0;
  private traveled = 0;
  private starsSpawned = 0;
  private sinceItem = 0;
  private readonly items: SpawnerOptions['items'];
  private nextId = 1;

  constructor(private readonly rng: Rng, opts: SpawnerOptions = {}) {
    this.rowGap = opts.rowGapPx ?? 260;
    this.starRatePerPx = (opts.starsPerRideTarget ?? 17.5) / (CONFIG.defaultRideS * CONFIG.scrollSpeed);
    this.trafficChance = opts.trafficChance ?? 0.6;
    this.skins = TRAFFIC_SKINS.filter(k => k !== opts.excludeSkin);
    this.items = opts.items;
  }

  update(_dt: number, scrollPx: number, entities: readonly Entity[]): Entity[] {
    if (this.stopped) return [];
    this.traveled += scrollPx;
    this.sinceRow += scrollPx;
    this.sinceItem += scrollPx;
    if (this.sinceRow < this.rowGap) return [];
    this.sinceRow -= this.rowGap;
    return this.hold === 'all' ? [] : this.spawnRow(entities);
  }

  private spawnRow(entities: readonly Entity[]): Entity[] {
    const starDue = this.traveled * this.starRatePerPx - this.starsSpawned >= 1;
    if (starDue) {
      const free = this.freeLanes(entities);
      if (free.length > 0) {
        this.starsSpawned++;
        return [{ id: this.nextId++, kind: 'star', lane: this.pick(free), y: SPAWN_Y }];
      }
    }
    if (this.items && this.sinceItem >= CONFIG.itemGapPx) {
      const free = this.freeLanes(entities);
      // Csak szabad sávnál kérünk tárgyat, hogy a foglalt sor ne „egyen meg” egy sorsolást.
      const item = free.length > 0 ? this.items.nextItem() : null;
      if (item) {
        this.sinceItem = 0;
        return [{ id: this.nextId++, kind: 'item', lane: this.pick(free), y: SPAWN_Y, item }];
      }
    }
    const traffic = entities.filter(e => e.kind === 'traffic').length;
    if (this.hold !== 'traffic' && traffic < CONFIG.maxVehiclesOnScreen && this.rng() < this.trafficChance) {
      return [{ id: this.nextId++, kind: 'traffic', lane: this.pick(this.lanes()), y: SPAWN_Y, skin: this.pick(this.skins) }];
    }
    return [];
  }

  /** Sávok, amelyekben nincs forgalom a játékos előtt. */
  private freeLanes(entities: readonly Entity[]): number[] {
    return this.lanes().filter(l => !entities.some(e => e.kind === 'traffic' && e.lane === l && e.y < CONFIG.playerY));
  }

  private lanes(): number[] { return Array.from({ length: CONFIG.laneCount }, (_, i) => i); }

  private pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.rng() * arr.length)]!; }
}
