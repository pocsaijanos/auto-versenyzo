import { CONFIG } from '../config/gameConfig';
import { P } from '../render/palette';
import { circle, rr } from '../render/shapes';
import { drawVehicle } from '../render/vehicleSprites';

export const W = CONFIG.logicalWidth, H = CONFIG.logicalHeight;

export function fillBg(c: CanvasRenderingContext2D, color: string = P.bg): void {
  c.fillStyle = color; c.fillRect(0, 0, W, H);
}

/** Fekvő tájolásnál: „fordítsd el” jelzés (szöveg nélkül). */
export function drawRotateHint(c: CanvasRenderingContext2D): void {
  fillBg(c, P.page);
  c.save(); c.translate(W / 2, H / 2 - 40);
  c.fillStyle = P.lock; rr(c, -70, -120, 140, 240, 24); c.fill();
  c.fillStyle = P.panel; rr(c, -56, -100, 112, 200, 14); c.fill();
  drawVehicle(c, 'car', 0, 0, 1.2);
  c.strokeStyle = P.green; c.lineWidth = 10; c.lineCap = 'round';
  c.beginPath(); c.arc(0, 0, 170, -Math.PI * 0.15, Math.PI * 0.25); c.stroke();
  c.restore();
  circle(c, W / 2 + 150, H / 2 + 50, 10, P.green);
}
