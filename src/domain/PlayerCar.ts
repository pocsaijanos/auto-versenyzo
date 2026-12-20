import { CONFIG } from '../config/gameConfig';
import type { SteerIntent } from './LaneSteering';

export function laneCenterX(lane: number): number {
  const w = CONFIG.roadWidth / CONFIG.laneCount;
  return CONFIG.roadX + w * (lane + 0.5);
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

export class PlayerCar {
  lane = 1;
  private fromX = laneCenterX(1);
  private animT = 1; // 0..1, 1 = kész
  private _x = laneCenterX(1);
  private bumpT = Infinity; // bump óta eltelt idő

  get x(): number { return this._x; }

  get speedFactor(): number {
    if (this.bumpT >= CONFIG.bumpRecoverS) return 1;
    const k = this.bumpT / CONFIG.bumpRecoverS;
    return CONFIG.bumpSpeedFactor + (1 - CONFIG.bumpSpeedFactor) * k;
  }

  get invulnerable(): boolean { return this.bumpT < CONFIG.invulnerableS; }

  steer(intent: SteerIntent): void {
    if (intent === 0) return;
    const next = Math.max(0, Math.min(CONFIG.laneCount - 1, this.lane + intent));
    if (next === this.lane) return;
    this.lane = next;
    this.fromX = this._x;
    this.animT = 0;
  }

  bump(): boolean {
    if (this.invulnerable) return false;
    this.bumpT = 0;
    return true;
  }

  update(dt: number): void {
    this.bumpT += dt;
    if (this.animT < 1) {
      this.animT = Math.min(1, this.animT + (dt * 1000) / CONFIG.laneChangeMs);
      const target = laneCenterX(this.lane);
      this._x = this.fromX + (target - this.fromX) * easeOutCubic(this.animT);
    }
  }
}
