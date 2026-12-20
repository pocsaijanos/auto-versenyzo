import { P } from './palette';

export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string = P.star): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r * 0.48 : r;
    c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath();
  c.fillStyle = fill; c.fill();
  c.strokeStyle = P.starEdge; c.lineWidth = Math.max(2, r / 7); c.lineJoin = 'round'; c.stroke();
}

export function circle(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
}
