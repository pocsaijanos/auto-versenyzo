import { CONFIG } from '../config/gameConfig';
import type { Scene } from '../core/SceneManager';
import { VEHICLES, isUnlocked, progressToNext, vehicleBarFraction } from '../domain/vehicles';
import { P } from '../render/palette';
import { rr } from '../render/shapes';
import { drawButton, drawIcon, drawStarBar, hit, makeButton, type Button } from '../render/ui';
import { drawVehicle } from '../render/vehicleSprites';
import { fillBg, H, W } from './common';
import type { AppContext } from './AppContext';

const CARD_W = 220, CARD_H = 150, GAP = 22, TOP = 112;
const left = (W - 2 * CARD_W - GAP) / 2;

export const GARAGE_LAYOUT = {
  cards: VEHICLES.map((_, i): Button => ({
    x: left + (i % 2) * (CARD_W + GAP), y: TOP + Math.floor(i / 2) * (CARD_H + 16), w: CARD_W, h: CARD_H, icon: 'none',
  })),
  play: makeButton('play', W / 2, H - 92, 104, 230),
  album: makeButton('album', 60, H - 92, 88),
  gear: makeButton('gear', W - 46, H - 46, 80),
};

export class GarageScene implements Scene {
  private gearDownAt: number | null = null;

  constructor(private readonly app: AppContext) {}

  update(): void {
    if (this.gearDownAt != null && this.app.now() - this.gearDownAt >= CONFIG.longPressMs) {
      this.gearDownAt = null;
      this.app.nav.settings();
    }
  }

  render(c: CanvasRenderingContext2D): void {
    const p = this.app.progress.load();
    fillBg(c);
    const prog = progressToNext(p.totalStars);
    drawStarBar(c, prog.complete ? 'trophy' : vehicleBarFraction(prog));
    GARAGE_LAYOUT.cards.forEach((b, i) => {
      const id = VEHICLES[i]!, open = isUnlocked(id, p.totalStars), sel = id === p.selected;
      c.fillStyle = P.panel; rr(c, b.x, b.y, b.w, b.h, 24); c.fill();
      if (sel) { c.strokeStyle = P.blue; c.lineWidth = 6; c.stroke(); }
      const long = id === 'bus' || id === 'fire' || id === 'garbage';
      drawVehicle(c, id, b.x + b.w / 2, b.y + b.h / 2, long ? 1.45 : 1.75, !open);
    });
    drawButton(c, GARAGE_LAYOUT.play, P.green);
    drawButton(c, GARAGE_LAYOUT.album, P.blue);
    const g = GARAGE_LAYOUT.gear, cx = g.x + g.w / 2, cy = g.y + g.h / 2;
    drawIcon(c, 'gear', cx, cy, 34, P.muted);
    if (this.gearDownAt != null) {
      const k = Math.min(1, (this.app.now() - this.gearDownAt) / CONFIG.longPressMs);
      c.strokeStyle = P.blue; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, 30, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke();
    }
  }

  onPointer(x: number, y: number, type: 'down' | 'up'): void {
    if (type === 'up') { this.gearDownAt = null; return; }
    if (hit(GARAGE_LAYOUT.gear, x, y)) { this.gearDownAt = this.app.now(); return; }
    if (hit(GARAGE_LAYOUT.album, x, y)) { this.app.audio.play('tap'); this.app.nav.album(); return; }
    if (hit(GARAGE_LAYOUT.play, x, y)) { this.app.audio.play('tap'); this.app.nav.ride(); return; }
    const i = GARAGE_LAYOUT.cards.findIndex(b => hit(b, x, y));
    if (i < 0) return;
    const p = this.app.progress.load(), id = VEHICLES[i]!;
    if (!isUnlocked(id, p.totalStars) || id === p.selected) return;
    this.app.progress.save({ ...p, selected: id });
    this.app.audio.play('tap');
  }
}
