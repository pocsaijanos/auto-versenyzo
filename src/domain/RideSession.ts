import { CONFIG } from '../config/gameConfig';
import type { SteerIntent } from './LaneSteering';
import { PlayerCar } from './PlayerCar';
import { Spawner } from './Spawner';
import { createRng } from './rng';
import { advanceEntities, SPAWN_Y, type Entity } from './entities';
import type { VehicleId } from './vehicles';
import type { DestinationId } from './destinations';

export type RideEvent = { type: 'star' } | { type: 'bump' } | { type: 'arrived'; stars: number };
export type RidePhase = 'driving' | 'arriving' | 'arrived';

export interface SpawnSource {
  stopped: boolean;
  update(dt: number, scrollPx: number, entities: readonly Entity[]): Entity[];
}

export type RideOptions = {
  durationS: number;
  seed: number;
  vehicle: VehicleId;
  destination: DestinationId;
  spawner?: SpawnSource;
};

/** Ennyi ideig tart a célba érkezés animációja, mielőtt az `arrived` esemény jön. */
export const ARRIVAL_ANIM_S = 2;

/** Egyetlen menet tiszta, böngészőfüggetlen modellje. */
export class RideSession {
  readonly player = new PlayerCar();
  readonly vehicle: VehicleId;
  readonly destination: DestinationId;
  /** A menet vége előtt ennyivel áll le a spawner, hogy a forgalom kiürüljön. */
  readonly spawnStopLeadS: number;
  private _entities: Entity[] = [];
  private _elapsed = 0;
  private _scroll = 0;
  private _stars = 0;
  private _phase: RidePhase = 'driving';
  private arrivingFor = 0;
  private readonly spawner: SpawnSource;

  constructor(private readonly opts: RideOptions) {
    this.vehicle = opts.vehicle;
    this.destination = opts.destination;
    this.spawner = opts.spawner ?? new Spawner(createRng(opts.seed), { excludeSkin: opts.vehicle });
    const approach = CONFIG.scrollSpeed * (1 - CONFIG.trafficSpeedFactor);
    this.spawnStopLeadS = (CONFIG.playerY + CONFIG.carHeight - SPAWN_Y) / approach;
  }

  get entities(): readonly Entity[] { return this._entities; }
  get elapsedS(): number { return this._elapsed; }
  get progress(): number { return Math.min(1, this._elapsed / this.opts.durationS); }
  get scrollPx(): number { return this._scroll; }
  get starsCollected(): number { return this._stars; }
  get phase(): RidePhase { return this._phase; }
  /** 0..1 – a célba érkezés animációjának állása. */
  get arrivalProgress(): number { return Math.min(1, this.arrivingFor / ARRIVAL_ANIM_S); }

  steer(intent: SteerIntent): void {
    if (this._phase === 'driving') this.player.steer(intent);
  }

  update(dt: number): RideEvent[] {
    if (this._phase === 'arrived') return [];
    const events: RideEvent[] = [];
    this._elapsed += dt;
    this.player.update(dt);

    const scroll = CONFIG.scrollSpeed * this.player.speedFactor * dt;
    this._scroll += scroll;
    this._entities = advanceEntities(this._entities, scroll);

    if (this._elapsed >= this.opts.durationS - this.spawnStopLeadS) this.spawner.stopped = true;
    this._entities.push(...this.spawner.update(dt, scroll, this._entities));

    this.collide(events);

    if (this._phase === 'driving' && this._elapsed >= this.opts.durationS) this._phase = 'arriving';
    if (this._phase === 'arriving') {
      this.arrivingFor += dt;
      const trafficAhead = this._entities.some(e => e.kind === 'traffic' && e.y < CONFIG.playerY + CONFIG.carHeight);
      if (this.arrivingFor >= ARRIVAL_ANIM_S && !trafficAhead) {
        this._phase = 'arrived';
        events.push({ type: 'arrived', stars: this._stars });
      }
    }
    return events;
  }

  private collide(events: RideEvent[]): void {
    const lane = this.player.lane;
    for (const e of this._entities) {
      if (e.lane !== lane) continue;
      const dy = Math.abs(e.y - CONFIG.playerY);
      if (e.kind === 'star' && !e.collected && dy < CONFIG.carHeight / 2 + 20) {
        e.collected = true;
        this._stars++;
        this.player.collectStar();
        events.push({ type: 'star' });
      } else if (e.kind === 'traffic' && !e.hit && dy < CONFIG.carHeight * 0.85) {
        e.hit = true;
        if (this.player.bump()) events.push({ type: 'bump' });
      }
    }
    this._entities = this._entities.filter(e => !e.collected);
  }
}
