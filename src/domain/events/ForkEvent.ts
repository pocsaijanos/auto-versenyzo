import { CONFIG } from '../../config/gameConfig';
import { distractors, ITEMS, redGreen, type Item } from '../items';
import type { Rng } from '../rng';
import { EVENT_SPAWN_Y, type RoadEvent, type RoadEventOutcome } from './RoadEvent';

export type ForkPhase = 'show' | 'hide' | 'approach' | 'passed';
export type ForkSide = 'left' | 'right';

/** Elágazás: megjegyzett kép, majd zöld sziget a középső sávban, két oldalán egy-egy tábla. */
export class ForkEvent implements RoadEvent {
  readonly kind = 'fork';
  readonly action = null;
  readonly speedLimit = 1;
  readonly maxScrollPx = Infinity;
  readonly target: Item;
  readonly signs: { readonly left: Item; readonly right: Item };
  private _y = EVENT_SPAWN_Y;
  private _phase: ForkPhase = 'show';
  private _picked: ForkSide | null = null;
  private _forced = false;
  /** Az aktuális szakasz óta eltelt idő (s). */
  private t = 0;

  constructor(rng: Rng) {
    const pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]!;
    this.target = pick(ITEMS);
    // A másik tábla alakban ÉS színben is eltér, és sosem piros–zöld pár (színtévesztés).
    const other = pick(distractors(this.target, false)
      .filter(i => i.color !== this.target.color && !redGreen(i.color, this.target.color)));
    this.signs = rng() < 0.5 ? { left: this.target, right: other } : { left: other, right: this.target };
  }

  get y(): number { return this._y; }
  get phase(): ForkPhase { return this._phase; }
  /** A jól választott tábla (kiemeléshez); tévesztésnél és döntés előtt null. */
  get picked(): ForkSide | null { return this._picked; }
  get done(): boolean { return this._y - CONFIG.forkIslandPx > CONFIG.logicalHeight + 50; }
  get forcedLane(): number | null { return this._forced ? 0 : null; }

  get blockedLane(): number | null {
    return this._y >= CONFIG.forkForceY && this._y - CONFIG.forkIslandPx < CONFIG.forkClearY ? 1 : null;
  }

  /** 0..1 – a megjegyzendő kép láthatósága. */
  get cardAlpha(): number {
    if (this._phase !== 'show') return 0;
    return Math.max(0, Math.min(1, this.t / CONFIG.forkFadeS, (CONFIG.forkShowS - this.t) / CONFIG.forkFadeS));
  }

  press(): void {}

  update(dt: number, scrollPx: number, lane: number): RoadEventOutcome[] {
    if (this._phase === 'show' || this._phase === 'hide') {
      this.t += dt;
      const length = this._phase === 'show' ? CONFIG.forkShowS : CONFIG.forkHideS;
      if (this.t >= length) {
        this._phase = this._phase === 'show' ? 'hide' : 'approach';
        this.t = 0;
      }
      return [];
    }
    this._y += scrollPx;
    // Középen maradt: amíg a sávja 0 nem lesz, balra visszük.
    this._forced = this.blockedLane !== null && lane !== 0 && (this._forced || lane === 1);
    if (this._phase !== 'approach' || this._y < CONFIG.forkDecideY) return [];
    this._phase = 'passed';
    const side: ForkSide = lane === 2 ? 'right' : 'left';
    if (this.signs[side] !== this.target) return [{ type: 'cue', cue: 'other' }];
    this._picked = side;
    return [{ type: 'reward', stars: CONFIG.forkRewardStars }];
  }
}
