import { CONFIG } from '../config/gameConfig';

export type SteerIntent = -1 | 0 | 1;

/**
 * Kalibrált dőlésszögből (fok, + = jobbra) egyszeri sávváltási szándékot képez.
 * Hiszterézis: a küszöb átlépése egyszer vált, újra csak a holtsávba (küszöb/2) való
 * visszatérés után élesedik.
 */
export class LaneSteering {
  private armed = true;
  private lastDir: SteerIntent = 0;
  private restT = 0;
  private settled = true;

  constructor(private thresholdDeg: number, private readonly reboundRestS = CONFIG.reboundRestS) {}

  get deadzoneDeg(): number { return this.thresholdDeg / 2; }

  setThreshold(deg: number): void { this.thresholdDeg = deg; }

  reset(): void { this.armed = true; this.lastDir = 0; this.restT = 0; this.settled = true; }

  /**
   * Visszalendülés elleni védelem: egy váltás után az ellenkező irány csak akkor vált,
   * ha a dőlés előtte legalább `reboundRestS` ideig a holtsávban (középen) pihent.
   */
  update(tiltDeg: number, dt = 1 / 60): SteerIntent {
    const mag = Math.abs(tiltDeg);
    if (mag < this.deadzoneDeg) {
      this.armed = true;
      this.restT += dt;
      if (this.restT >= this.reboundRestS) this.settled = true;
    } else {
      this.restT = 0;
    }
    if (!this.armed || mag < this.thresholdDeg) return 0;
    this.armed = false;
    const dir: SteerIntent = tiltDeg > 0 ? 1 : -1;
    if (this.lastDir !== 0 && dir !== this.lastDir && !this.settled) return 0;
    this.lastDir = dir;
    this.settled = false;
    return dir;
  }
}
