import type { Scene } from '../core/SceneManager';
import { P } from '../render/palette';
import { circle, star } from '../render/shapes';
import { drawButton, hit, makeButton } from '../render/ui';
import { drawVehicle } from '../render/vehicleSprites';
import { fillBg, H, W } from './common';
import type { AppContext } from './AppContext';

/** „Az autók is elfáradtak” – nyugodt, esti jelenet; a garázs gomb nagy, a „még egy” kicsi. */
export class RestScene implements Scene {
  readonly garageButton = makeButton('garage', W / 2, H - 170, 150);
  readonly againButton = makeButton('again', W - 60, H - 60, 80);
  private t = 0;

  constructor(private readonly app: AppContext) {}

  enter(): void { this.app.audio.stopMusic(); }

  update(dt: number): void { this.t += dt; }

  render(c: CanvasRenderingContext2D): void {
    fillBg(c, P.night);
    c.fillStyle = '#6b7590'; c.fillRect(0, H * 0.62, W, H);
    circle(c, W - 130, 170, 60, '#f3ead2'); circle(c, W - 105, 150, 56, P.night);
    [[80, 120], [190, 220], [300, 90], [120, 330], [420, 300]].forEach(([x, y], i) => star(c, x!, y!, 9 + (i % 2) * 4, '#f3ead2'));
    const car = this.app.progress.load().selected;
    drawVehicle(c, car, W / 2, H * 0.55, 2.2);
    c.fillStyle = 'rgba(243,234,210,.85)'; c.font = '600 34px system-ui, sans-serif';
    const bob = Math.sin(this.t) * 4;
    c.fillText('z', W / 2 + 70, H * 0.44 + bob); c.font = '600 26px system-ui, sans-serif'; c.fillText('z', W / 2 + 96, H * 0.40 + bob);
    drawButton(c, this.garageButton, P.blue);
    drawButton(c, this.againButton, '#7d8aa6');
  }

  onPointer(x: number, y: number, type: 'down' | 'up'): void {
    if (type !== 'down') return;
    if (hit(this.garageButton, x, y)) this.app.nav.garage();
    else if (hit(this.againButton, x, y)) this.app.nav.ride();
  }
}
