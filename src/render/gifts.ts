import type { GiftId } from '../domain/gifts';
import { P } from './palette';
import { circle, rr } from './shapes';

/** Ajándékdoboz; lid ∈ [0,1]: a fedél felemelkedése. */
export function drawGiftBox(c: CanvasRenderingContext2D, cx: number, cy: number, lid: number): void {
  c.fillStyle = P.shadow; c.beginPath(); c.ellipse(cx, cy + 62, 80, 12, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = P.blue; rr(c, cx - 70, cy - 20, 140, 80, 10); c.fill();
  c.fillStyle = P.star; c.fillRect(cx - 12, cy - 20, 24, 80);
  const ly = cy - 40 - lid * 30, tilt = lid * 0.6;
  c.save(); c.translate(cx + lid * 50, ly + 12); c.rotate(tilt);
  c.fillStyle = P.blue; rr(c, -80, -12, 160, 28, 8); c.fill();
  c.fillStyle = P.star; c.fillRect(-12, -12, 24, 28);
  circle(c, -18, -20, 14, P.star); circle(c, 18, -20, 14, P.star);
  c.restore();
}

/** A meglepetés figurája (egyszerű, kerek formák, pasztell színek). */
export function drawGift(c: CanvasRenderingContext2D, g: GiftId, cx: number, cy: number, s = 1): void {
  c.save(); c.translate(cx, cy); c.scale(s, s);
  const eye = (x: number, y: number) => circle(c, x, y, 4, P.ink);
  switch (g) {
    case 'chick':
      circle(c, 0, 10, 40, P.star); circle(c, 0, -34, 26, P.star);
      eye(-9, -38); eye(9, -38);
      c.fillStyle = '#f0a868'; c.beginPath(); c.moveTo(-7, -28); c.lineTo(7, -28); c.lineTo(0, -18); c.closePath(); c.fill();
      break;
    case 'shell':
      c.fillStyle = P.flower; c.beginPath(); c.moveTo(0, 40); c.arc(0, 0, 50, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill();
      c.strokeStyle = '#e3a5ba'; c.lineWidth = 4;
      for (const a of [-0.75, -0.5, -0.25, 0]) { c.beginPath(); c.moveTo(0, 40); c.lineTo(Math.sin(a * 1.6) * 46, -Math.cos(a * 1.6) * 46); c.stroke(); c.beginPath(); c.moveTo(0, 40); c.lineTo(-Math.sin(a * 1.6) * 46, -Math.cos(a * 1.6) * 46); c.stroke(); }
      break;
    case 'balloon':
      c.strokeStyle = P.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 20); c.quadraticCurveTo(10, 50, 0, 80); c.stroke();
      c.fillStyle = P.red; c.beginPath(); c.ellipse(0, -20, 38, 46, 0, 0, Math.PI * 2); c.fill();
      circle(c, -12, -36, 8, 'rgba(255,255,255,.5)');
      break;
    case 'cookie':
      circle(c, 0, 0, 46, '#e0b77f');
      for (const [x, y] of [[-18, -14], [14, -20], [0, 8], [-20, 18], [20, 14]] as const) circle(c, x, y, 6, '#8a6a4f');
      break;
    case 'hedgehog':
      c.fillStyle = '#a58b70'; c.beginPath();
      for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI, r = i % 2 ? 54 : 42; c.lineTo(Math.cos(a) * r, Math.sin(a) * r + 20); }
      c.closePath(); c.fill();
      c.fillStyle = '#e6cfae'; c.beginPath(); c.ellipse(38, 12, 24, 16, 0, 0, Math.PI * 2); c.fill();
      eye(42, 6); circle(c, 60, 12, 5, P.ink);
      break;
  }
  c.restore();
}
