import { CONFIG } from '../../config/gameConfig';
import { EVENT_SPAWN_Y, stopLimit, type EventAction, type RoadEvent, type RoadEventOutcome } from './RoadEvent';

export type CrossingPhase = 'approach' | 'waiting' | 'ready' | 'leaving';

/** Zebra lámpával: megállás a vonalnál, a kacsacsalád átmegy, zöldnél indulás. */
export class CrossingEvent implements RoadEvent {
  readonly kind = 'crossing';
  readonly blockedLane = null;
  readonly forcedLane = null;
  private _y = EVENT_SPAWN_Y;
  private _phase: CrossingPhase = 'approach';
  private _braked = false;
  /** Az aktuális szakasz óta eltelt idő (s). */
  private t = 0;
  private pending: RoadEventOutcome[] = [];

  get y(): number { return this._y; }
  get phase(): CrossingPhase { return this._phase; }
  get braked(): boolean { return this._braked; }
  get done(): boolean { return this._phase === 'leaving' && this._y > CONFIG.logicalHeight + 150; }

  /** 0..1 – a kacsák útja. */
  get crossProgress(): number {
    if (this._phase === 'approach') return 0;
    return this._phase === 'waiting' ? Math.min(1, this.t / CONFIG.crossingWaitS) : 1;
  }

  get action(): EventAction | null {
    if (this._phase === 'approach') return this._y > 0 && !this._braked ? 'brake' : null;
    return this._phase === 'ready' ? 'go' : null;
  }

  get speedLimit(): number {
    switch (this._phase) {
      case 'approach': return stopLimit(this.distToStop, this._braked ? CONFIG.brakeRampPx : CONFIG.rampPx);
      case 'leaving': return Math.min(1, 0.2 + 0.8 * this.t);
      default: return 0;
    }
  }

  get maxScrollPx(): number {
    if (this._phase === 'leaving') return Infinity;
    return this._phase === 'approach' ? Math.max(0, this.distToStop) : 0;
  }

  private get distToStop(): number { return CONFIG.crossingStopY - this._y; }

  press(): void {
    if (this.action === 'brake') {
      this._braked = true;
      this.pending.push({ type: 'reward', stars: CONFIG.brakeRewardStars });
    } else if (this.action === 'go') {
      this.go();
    }
  }

  update(dt: number, scrollPx: number): RoadEventOutcome[] {
    this._y += scrollPx;
    this.t += dt;
    if (this._phase === 'approach' && this.distToStop <= 0.5) this.enter('waiting');
    else if (this._phase === 'waiting' && this.crossProgress >= 1) this.enter('ready');
    else if (this._phase === 'ready' && this.t >= CONFIG.eventAutoGoS) this.go();
    return this.pending.splice(0);
  }

  private enter(phase: CrossingPhase): void {
    this._phase = phase;
    this.t = 0;
  }

  private go(): void {
    this.enter('leaving');
    this.pending.push({ type: 'cue', cue: 'go' });
  }
}
