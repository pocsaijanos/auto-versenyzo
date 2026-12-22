import type { RoadEvent, RoadEventKind, RoadEventOutcome } from './RoadEvent';

export type SpawnHold = 'none' | 'traffic' | 'all';

/** A menetrend szerint indítja az eseményeket: előbb kiüríti a forgalmat, utána jelenik meg az esemény. */
export class RoadEventDirector {
  private next = 0;
  private event: RoadEvent | null = null;
  private hold_: SpawnHold = 'none';

  constructor(
    private readonly plan: readonly { atS: number; kind: RoadEventKind }[],
    private readonly create: (kind: RoadEventKind) => RoadEvent,
  ) {}

  get active(): RoadEvent | null { return this.event; }
  get hold(): SpawnHold { return this.hold_; }

  /** A még meg nem jelent eseményeket eldobja (lejárt a menetidő); a futó esemény végigmegy. */
  cancelPending(): void {
    this.next = this.plan.length;
    if (!this.event) this.hold_ = 'none';
  }

  update(dt: number, scrollPx: number, elapsedS: number, lane: number, trafficClear: boolean): RoadEventOutcome[] {
    if (this.event) {
      const out = this.event.update(dt, scrollPx, lane);
      if (this.event.done) {
        this.event = null;
        this.hold_ = 'none';
        this.next++;
      }
      return out;
    }
    const due = this.plan[this.next];
    if (!due || elapsedS < due.atS) return [];
    this.hold_ = 'traffic';
    if (trafficClear) {
      this.event = this.create(due.kind);
      this.hold_ = 'all';
    }
    return [];
  }
}
