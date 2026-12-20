import type { Scene } from '../core/SceneManager';
import { P } from '../render/palette';
import { drawButton, hit, makeButton } from '../render/ui';
import { drawVehicle } from '../render/vehicleSprites';
import { star } from '../render/shapes';
import { fillBg, H, W } from './common';
import type { AppContext } from './AppContext';

/** Indító képernyő: az első koppintás (felhasználói gesztus) oldja fel a hangot és kéri az engedélyt. */
export class StartScene implements Scene {
  readonly playButton = makeButton('play', W / 2, H * 0.72, 150);
  private busy = false;
  private t = 0;

  constructor(private readonly app: AppContext) {}

  update(dt: number): void { this.t += dt; }

  render(c: CanvasRenderingContext2D): void {
    fillBg(c, P.grass);
    c.fillStyle = P.road; c.fillRect(W / 2 - 110, 0, 220, H);
    drawVehicle(c, 'car', W / 2, H * 0.42 + Math.sin(this.t * 1.5) * 4, 2.4);
    star(c, W / 2 - 150, H * 0.25, 26); star(c, W / 2 + 150, H * 0.3, 22);
    drawButton(c, this.playButton, P.green, !this.busy);
  }

  onPointer(x: number, y: number, type: 'down' | 'up'): void {
    // 'up': iOS Safari érintésnél csak a pointerup/touchend számít felhasználói gesztusnak (engedély, hang).
    if (type !== 'up' || this.busy || !hit(this.playButton, x, y)) return;
    this.busy = true;
    void this.begin();
  }

  private async begin(): Promise<void> {
    const app = this.app;
    // Mindhárom hívás ugyanabból a gesztusból indul (iOS csak így engedi).
    const [, bundle] = await Promise.all([app.audio.unlock(), app.input ? Promise.resolve(app.input) : app.makeInput(), app.wakeLock.acquire()]);
    app.input = bundle;
    app.applySettings();
    app.audio.play('tap');
    // Első indításkor (van döntés, de nincs betanított kormány) a szülő beállítja a kormányt.
    if (bundle.tiltInput && !app.settings.load().steerAxis) app.nav.steerSetup();
    else app.nav.garage();
  }
}
