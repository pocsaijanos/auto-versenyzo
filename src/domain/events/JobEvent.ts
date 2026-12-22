import { CONFIG } from '../../config/gameConfig';
import { EVENT_SPAWN_Y, softStart, stopLimit, type EventAction, type JobVehicle, type RoadEvent, type RoadEventOutcome } from './RoadEvent';

export type JobPhase = 'approach' | 'working' | 'finishing' | 'leaving';

const ACTIONS: Record<JobVehicle, EventAction> = { fire: 'water', bus: 'door', garbage: 'bin' };
/** Ettől az y-tól húzódik az autó a helyszín felőli (jobb) sávba. */
const PULL_OVER_Y = 200;

/** Járműfeladat: megállás az út jobb szélén, három lépés (koppintásra vagy magától), majd tovább. */
export class JobEvent implements RoadEvent {
  readonly kind = 'job';
  private _y = EVENT_SPAWN_Y;
  private _phase: JobPhase = 'approach';
  private _steps: 0 | 1 | 2 | 3 = 0;
  private _stepT = Infinity;
  private lane = 1;
  /** Az aktuális szakasz, ill. munka közben az utolsó lépés óta eltelt idő (s). */
  private t = 0;
  private pending: RoadEventOutcome[] = [];

  constructor(readonly vehicle: JobVehicle) {}

  get y(): number { return this._y; }
  get phase(): JobPhase { return this._phase; }
  get steps(): 0 | 1 | 2 | 3 { return this._steps; }
  /** Az utolsó lépés óta eltelt idő (s); az első előtt Infinity. */
  get stepT(): number { return this._stepT; }
  get done(): boolean { return this._phase === 'leaving' && this._y > CONFIG.logicalHeight + 150; }
  get action(): EventAction | null { return this._phase === 'working' ? ACTIONS[this.vehicle] : null; }

  get speedLimit(): number {
    switch (this._phase) {
      case 'approach': return stopLimit(this.distToStop, CONFIG.rampPx);
      case 'leaving': return softStart(this.t);
      default: return 0;
    }
  }

  get maxScrollPx(): number {
    if (this._phase === 'leaving') return Infinity;
    return this._phase === 'approach' ? Math.max(0, this.distToStop) : 0;
  }

  get forcedLane(): number | null { return this._phase !== 'leaving' && this._y >= PULL_OVER_Y ? 2 : null; }
  /** Ha már a jobb sávban van, vissza sem lehet húzódni középre. */
  get blockedLane(): number | null { return this.forcedLane !== null && this.lane === 2 ? 1 : null; }

  private get distToStop(): number { return CONFIG.jobStopY - this._y; }

  /** A korai koppintás elvész, nem áll sorba. */
  press(): void {
    if (this._phase === 'working' && this._stepT >= CONFIG.jobPressGapS) this.step();
  }

  update(dt: number, scrollPx: number, lane: number): RoadEventOutcome[] {
    this._y += scrollPx;
    this.lane = lane;
    this.t += dt;
    this._stepT += dt;
    if (this._phase === 'approach' && this.distToStop <= 0.5) this.enter('working');
    else if (this._phase === 'working' && this.t >= CONFIG.jobAutoStepS) this.step();
    else if (this._phase === 'finishing' && this.t >= CONFIG.jobPressGapS + CONFIG.jobEnjoyS) {
      this.enter('leaving');
      this.pending.push({ type: 'cue', cue: 'go' });
    }
    return this.pending.splice(0);
  }

  private step(): void {
    this._steps = (this._steps + 1) as 1 | 2 | 3;
    this._stepT = 0;
    this.t = 0;
    this.pending.push({ type: 'cue', cue: 'step' });
    if (this._steps === CONFIG.jobSteps) {
      this.enter('finishing');
      this.pending.push({ type: 'reward', stars: CONFIG.jobRewardStars });
    }
  }

  private enter(phase: JobPhase): void {
    this._phase = phase;
    this.t = 0;
  }
}
