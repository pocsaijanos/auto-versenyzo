import { CONFIG } from '../config/gameConfig';
import { PlayerCar, type SteerIntent } from './PlayerCar';
import { Spawner } from './Spawner';
import { createRng } from './rng';
import { advanceEntities, yieldProgress, SPAWN_Y, type Entity } from './entities';
import type { VehicleId } from './vehicles';
import type { DestinationId } from './destinations';
import type { MissionRunner } from './missions';
import type { EventAction, RoadEvent, RoadEventOutcome } from './events/RoadEvent';
import type { RoadEventDirector, SpawnHold } from './events/RoadEventDirector';

export type RideEvent =
  | { type: 'star' }
  | { type: 'bump' }
  /** `have`: az aktuális küldetésben eddig begyűjtött darab (küldetés nélkül 0). */
  | { type: 'item'; result: 'match' | 'other'; have: number }
  | { type: 'missionDone'; stars: number }
  | { type: 'arrived'; stars: number }
  | RoadEventOutcome;
export type RidePhase = 'driving' | 'arriving' | 'arrived';

export interface SpawnSource {
  stopped: boolean;
  hold: SpawnHold;
  update(dt: number, scrollPx: number, entities: readonly Entity[]): Entity[];
}

export type RideOptions = {
  durationS: number;
  seed: number;
  vehicle: VehicleId;
  destination: DestinationId;
  spawner?: SpawnSource;
  missions?: MissionRunner;
  events?: RoadEventDirector;
};

/** Ennyi ideig tart a célba érkezés animációja, mielőtt az `arrived` esemény jön. */
export const ARRIVAL_ANIM_S = 2;

/** Egyetlen menet tiszta, böngészőfüggetlen modellje. */
export class RideSession {
  readonly player = new PlayerCar();
  readonly vehicle: VehicleId;
  readonly destination: DestinationId;
  readonly missions: MissionRunner | null;
  /** A menet vége előtt ennyivel áll le a spawner, hogy a forgalom kiürüljön. */
  readonly spawnStopLeadS: number;
  private _entities: Entity[] = [];
  private _elapsed = 0;
  private _scroll = 0;
  private _stars = 0;
  private _phase: RidePhase = 'driving';
  private arrivingFor = 0;
  /** A sebesség pillanatnyi plafonja: esemény alatt lágyan 1-re, utána vissza a maximumra. */
  private speedCap: number = CONFIG.maxSpeedFactor;
  private readonly spawner: SpawnSource;

  constructor(private readonly opts: RideOptions) {
    this.vehicle = opts.vehicle;
    this.destination = opts.destination;
    this.missions = opts.missions ?? null;
    this.spawner = opts.spawner ?? new Spawner(createRng(opts.seed), { excludeSkin: opts.vehicle, items: opts.missions });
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
  /** A futó útközbeni esemény, ha van. */
  get roadEvent(): RoadEvent | null { return this.opts.events?.active ?? null; }
  /** Az akciógomb teendője; null: nincs gomb. */
  get action(): EventAction | null { return this.roadEvent?.action ?? null; }
  /** A ténylegesen érvényes sebességszorzó (a futó esemény korlátaival). */
  get effectiveSpeedFactor(): number {
    return Math.min(this.player.speedFactor, this.speedCap) * (this.roadEvent?.speedLimit ?? 1);
  }

  pressAction(): void {
    if (this._phase === 'driving') this.roadEvent?.press();
  }

  steer(intent: SteerIntent): void {
    if (this._phase !== 'driving') return;
    const e = this.roadEvent;
    // Álló autó nem csúszik oldalra, lezárt sávba pedig nem lehet átmenni.
    if (e && (e.speedLimit === 0 || e.blockedLane === this.player.lane + intent)) return;
    this.player.steer(intent);
  }

  /**
   * Dudálás: a játékos sávjában, előtte `honkYieldRangePx`-en belül lévő legközelebbi autó
   * átsorol egy szabad szomszéd sávba. Igaz, ha valaki félrehúzódott.
   * A sáv logikailag azonnal vált (ütközés már nem lehet), a rajz simán követi.
   */
  honk(): boolean {
    if (this._phase !== 'driving') return false;
    const lane = this.player.lane;
    const front = this._entities
      .filter(e => e.kind === 'traffic' && !e.hit && e.lane === lane && yieldProgress(e) >= 1)
      .filter(e => e.y < CONFIG.playerY && CONFIG.playerY - e.y <= CONFIG.honkYieldRangePx)
      .sort((a, b) => b.y - a.y)[0];
    if (!front) return false;
    const target = this.yieldLane(front);
    if (target === undefined) return false;
    front.fromLane = front.lane;
    front.lane = target;
    front.yieldT = 0;
    front.signalS = CONFIG.playerY - front.y >= CONFIG.yieldSignalMinDistPx ? CONFIG.yieldSignalS : 0;
    return true;
  }

  /** Szabad szomszéd sáv: nincs mellette autó, és fölötte sincs csillag vagy tárgy (az „átmenne” rajta). */
  private yieldLane(car: Entity): number | undefined {
    const gap = (l: number) => Math.min(Infinity, ...this._entities
      .filter(o => o !== car && o.kind === 'traffic' && (o.lane === l || o.fromLane === l && yieldProgress(o) < 1))
      .map(o => Math.abs(o.y - car.y)));
    const free = [car.lane - 1, car.lane + 1]
      .filter(l => l >= 0 && l < CONFIG.laneCount)
      .filter(l => gap(l) >= CONFIG.carHeight * 1.6)
      .filter(l => !this._entities.some(o => o.kind !== 'traffic' && o.lane === l && o.y < car.y + CONFIG.carHeight));
    return free.sort((a, b) => gap(b) - gap(a))[0];
  }

  update(dt: number): RideEvent[] {
    if (this._phase === 'arrived') return [];
    const events: RideEvent[] = [];
    const active = this.roadEvent;
    if (active?.speedLimit !== 0) this._elapsed += dt;
    const forced = active?.forcedLane ?? null;
    if (forced !== null) this.player.steer(Math.sign(forced - this.player.lane) as SteerIntent);
    this.player.update(dt);
    this.easeSpeedCap(dt, active ? 1 : CONFIG.maxSpeedFactor);

    const scroll = Math.min(CONFIG.scrollSpeed * this.effectiveSpeedFactor * dt, active?.maxScrollPx ?? Infinity);
    this._scroll += scroll;
    this._entities = advanceEntities(this._entities, scroll);
    for (const e of this._entities) {
      if (e.yieldT !== undefined) e.yieldT += dt;
    }

    if (this._elapsed >= this.opts.durationS - this.spawnStopLeadS) this.spawner.stopped = true;
    this.updateEvents(dt, scroll, events);
    // Esemény közben nem indul új küldetés.
    if (this._phase === 'driving' && !this.roadEvent) this.missions?.update(dt);
    this._entities.push(...this.spawner.update(dt, scroll, this._entities));

    this.collide(events);

    if (this._phase === 'driving' && this._elapsed >= this.opts.durationS && !this.roadEvent) this._phase = 'arriving';
    if (this._phase === 'arriving') {
      this.arrivingFor += dt;
      if (this.arrivingFor >= ARRIVAL_ANIM_S && !this.trafficAhead()) {
        this._phase = 'arrived';
        events.push({ type: 'arrived', stars: this._stars });
      }
    }
    return events;
  }

  private trafficAhead(): boolean {
    return this._entities.some(e => e.kind === 'traffic' && e.y < CONFIG.playerY + CONFIG.carHeight);
  }

  private easeSpeedCap(dt: number, target: number): void {
    this.speedCap += (target - this.speedCap) * (1 - Math.exp(-dt / CONFIG.speedEaseS));
    if (Math.abs(target - this.speedCap) < 0.001) this.speedCap = target;
  }

  private updateEvents(dt: number, scroll: number, events: RideEvent[]): void {
    const director = this.opts.events;
    if (!director) return;
    if (this._elapsed >= this.opts.durationS) director.cancelPending();
    for (const o of director.update(dt, scroll, this._elapsed, this.player.lane, !this.trafficAhead())) {
      if (o.type === 'reward') this._stars += o.stars;
      events.push(o);
    }
    this.spawner.hold = director.hold;
  }

  private collide(events: RideEvent[]): void {
    const lane = this.player.lane;
    for (const e of this._entities) {
      if (e.lane !== lane) continue;
      const dy = Math.abs(e.y - CONFIG.playerY);
      const reached = dy < CONFIG.carHeight / 2 + 20;
      if (e.kind === 'star' && !e.collected && reached) {
        e.collected = true;
        this._stars++;
        this.player.collectStar();
        events.push({ type: 'star' });
      } else if (e.kind === 'item' && !e.collected && reached) {
        e.collected = true;
        this.collectItem(e, events);
      } else if (e.kind === 'traffic' && !e.hit && dy < CONFIG.carHeight * 0.85) {
        e.hit = true;
        if (this.player.bump()) events.push({ type: 'bump' });
      }
    }
    this._entities = this._entities.filter(e => !e.collected);
  }

  private collectItem(e: Entity, events: RideEvent[]): void {
    // A küldetést még a `collect` előtt megfogjuk: a kész küldetést a futtató eldobja.
    const mission = this.missions?.current;
    const result = this.missions?.collect(e.item!) ?? 'other';
    events.push({ type: 'item', result: result === 'other' ? 'other' : 'match', have: mission?.have ?? 0 });
    if (result === 'complete') {
      this._stars += CONFIG.missionRewardStars;
      events.push({ type: 'missionDone', stars: CONFIG.missionRewardStars });
    }
  }
}
