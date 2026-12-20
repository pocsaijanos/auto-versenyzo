import type { Scene } from '../core/SceneManager';
import { RideSession } from '../domain/RideSession';
import { destinationFor } from '../domain/destinations';
import { P } from '../render/palette';
import { RideRenderer } from '../render/RideRenderer';
import { drawButton, hit, makeButton } from '../render/ui';
import { H, W } from './common';
import type { AppContext } from './AppContext';

const SHAKE_S = 0.3, SHAKE_PX = 3;

/** Ütközés utáni, lecsengő vízszintes rázkódás (px); ütközésen kívül pontosan 0. */
export function shakeOffset(sinceBumpS: number): number {
  if (!(sinceBumpS >= 0 && sinceBumpS < SHAKE_S)) return 0;
  return SHAKE_PX * (1 - sinceBumpS / SHAKE_S) * Math.sin(sinceBumpS * 40);
}

export class RideScene implements Scene {
  readonly session: RideSession;
  readonly resumeButton = makeButton('play', W / 2, H / 2, 160);
  private readonly renderer = new RideRenderer();
  private paused = false;
  private shakeT = Infinity;
  private done = false;

  constructor(private readonly app: AppContext) {
    const s = app.settings.load(), p = app.progress.load();
    this.session = new RideSession({
      durationS: s.rideSeconds, seed: app.seed(), vehicle: p.selected, destination: destinationFor(p.ridesCompleted),
    });
  }

  enter(): void {
    this.app.applySettings();
    this.app.input?.input.calibrate();
    this.app.audio.startMusic();
  }

  exit(): void { this.app.audio.stopMusic(); }

  onPause(): void { this.paused = true; }

  update(dt: number): void {
    if (this.paused || this.done) return;
    const intent = this.app.input?.input.poll() ?? 0;
    this.session.steer(intent);
    this.shakeT += dt;
    for (const e of this.session.update(dt)) {
      if (e.type === 'star') this.app.audio.play('chime');
      else if (e.type === 'bump') { this.app.audio.play('bump'); this.shakeT = 0; }
      else if (e.type === 'arrived') { this.done = true; this.app.nav.arrival({ stars: e.stars, destination: this.session.destination }); return; }
    }
  }

  render(c: CanvasRenderingContext2D): void {
    this.renderer.render(c, this.session, shakeOffset(this.shakeT));
    if (this.paused) {
      c.fillStyle = 'rgba(244,239,230,.7)'; c.fillRect(0, 0, W, H);
      drawButton(c, this.resumeButton, P.green);
    }
  }

  onPointer(x: number, y: number, type: 'down' | 'up'): void {
    if (type !== 'down' || !this.paused || !hit(this.resumeButton, x, y)) return;
    this.paused = false;
    this.app.input?.input.calibrate();
    void this.app.wakeLock.acquire();
  }
}
