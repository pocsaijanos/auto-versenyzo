export type SteerIntent = -1 | 0 | 1;

/**
 * Kalibrált dőlésszögből (fok, + = jobbra) egyszeri sávváltási szándékot képez.
 * Hiszterézis: a küszöb átlépése egyszer vált, újra csak a holtsávba (küszöb/2) való
 * visszatérés után élesedik.
 */
export class LaneSteering {
  private armed = true;

  constructor(private thresholdDeg: number) {}

  setThreshold(deg: number): void { this.thresholdDeg = deg; }

  reset(): void { this.armed = true; }

  update(tiltDeg: number): SteerIntent {
    const mag = Math.abs(tiltDeg);
    if (this.armed) {
      if (mag >= this.thresholdDeg) { this.armed = false; return tiltDeg > 0 ? 1 : -1; }
    } else if (mag < this.thresholdDeg / 2) {
      this.armed = true;
    }
    return 0;
  }
}
