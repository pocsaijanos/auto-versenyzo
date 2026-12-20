import type { VehicleId } from '../domain/vehicles';
import { P } from './palette';
import { rr } from './shapes';

const BODY: Record<VehicleId, string> = {
  car: '#8fb8de', fire: '#e59a8c', bus: '#f2cf7e', tractor: '#9cc69b',
  ambulance: '#f3f1ec', garbage: '#a8bfa3', police: '#f3f1ec', icecream: '#f2bfd0',
};
const LONG: ReadonlySet<string> = new Set(['bus', 'fire', 'garbage']);

/** Alapméret 1-es skálán: 40 széles, 64 (hosszú járműveknél 84) magas. */
export function vehicleSize(id: string): { w: number; h: number } {
  return { w: 40, h: LONG.has(id) ? 84 : 64 };
}

function wheels(c: CanvasRenderingContext2D, w: number, h: number, big: boolean, col: string): void {
  c.fillStyle = col;
  const ww = big ? 10 : 7, wh = big ? 20 : 14;
  const pos: [number, number][] = [[-w / 2 - ww / 2 + 2, -h * 0.32], [w / 2 - ww / 2 - 2, -h * 0.32], [-w / 2 - ww / 2 + 2, h * 0.22], [w / 2 - ww / 2 - 2, h * 0.22]];
  pos.forEach(([x, y], i) => {
    const bw = big && i > 1 ? ww + 4 : ww, bh = big && i > 1 ? wh + 8 : wh;
    rr(c, x - (bw - ww) / 2, y, bw, bh, 3); c.fill();
  });
}

/** Felülnézeti jármű, középpont (x,y), felfelé néz. Ismeretlen id → kisautó. */
export function drawVehicle(c: CanvasRenderingContext2D, id: string, x: number, y: number, scale = 1, locked = false): void {
  const kind = (id in BODY ? id : 'car') as VehicleId;
  const { w, h } = vehicleSize(kind);
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.fillStyle = P.shadow; rr(c, -w / 2 + 3, -h / 2 + 5, w, h, 12); c.fill();
  wheels(c, w, h, kind === 'tractor', locked ? P.lockWheel : P.wheel);
  c.fillStyle = locked ? P.lock : BODY[kind]; rr(c, -w / 2, -h / 2, w, h, 12); c.fill();
  if (locked) { c.restore(); return; }
  c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 2; c.stroke();

  c.fillStyle = P.glass;
  switch (kind) {
    case 'car': case 'police': case 'ambulance': case 'icecream':
      rr(c, -w / 2 + 6, -h / 2 + 10, w - 12, 11, 5); c.fill();
      rr(c, -w / 2 + 7, h / 2 - 14, w - 14, 7, 4); c.fill();
      break;
    case 'fire': case 'garbage':
      rr(c, -w / 2 + 6, -h / 2 + 7, w - 12, 11, 5); c.fill(); break;
    case 'bus':
      rr(c, -w / 2 + 6, -h / 2 + 7, w - 12, 10, 4); c.fill();
      for (let i = 0; i < 5; i++) { rr(c, -w / 2 + 8, -h / 2 + 23 + i * 11, w - 16, 6, 3); c.fill(); }
      break;
    case 'tractor':
      rr(c, -w / 2 + 8, h * 0.04, w - 16, 18, 5); c.fill(); break;
  }

  // Jellegzetes részletek (~1,5× a vázlathoz képest, hogy egy 4 éves is felismerje).
  switch (kind) {
    case 'fire': {
      c.strokeStyle = '#fbf7ef'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(-10, -h / 2 + 24); c.lineTo(-10, h / 2 - 6); c.moveTo(10, -h / 2 + 24); c.lineTo(10, h / 2 - 6);
      for (let yy = -h / 2 + 28; yy < h / 2 - 6; yy += 10) { c.moveTo(-10, yy); c.lineTo(10, yy); }
      c.stroke(); break;
    }
    case 'ambulance':
      c.fillStyle = '#e59a8c'; c.fillRect(-4.5, -9, 9, 27); c.fillRect(-13.5, 0, 27, 9);
      c.fillStyle = '#a9cbe8'; rr(c, -12, -h / 2 + 1, 24, 7, 3); c.fill(); break;
    case 'police':
      c.fillStyle = '#8fb8de'; c.fillRect(-w / 2, -4, w, 14);
      c.fillStyle = '#a9cbe8'; rr(c, -14, -10, 13, 8, 3); c.fill();
      c.fillStyle = '#ecb3b3'; rr(c, 1, -10, 13, 8, 3); c.fill(); break;
    case 'garbage':
      c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 3;
      for (let yy = -h / 2 + 26; yy < h / 2 - 6; yy += 9) { c.beginPath(); c.moveTo(-w / 2 + 5, yy); c.lineTo(w / 2 - 5, yy); c.stroke(); }
      break;
    case 'tractor':
      c.fillStyle = '#7aa679'; rr(c, -w / 2 + 7, -h / 2 + 3, w - 14, 24, 6); c.fill();
      c.fillStyle = '#e8e2d4'; c.beginPath(); c.arc(10, -h / 2 + 12, 6, 0, Math.PI * 2); c.fill(); break;
    case 'icecream':
      c.fillStyle = '#f5d9a8'; c.beginPath(); c.moveTo(-9, 2); c.lineTo(9, 2); c.lineTo(0, 22); c.fill();
      c.fillStyle = '#fff3f7'; c.beginPath(); c.arc(0, -1, 10.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e59a8c'; c.beginPath(); c.arc(0, -10, 3, 0, Math.PI * 2); c.fill(); break;
    default: break;
  }
  c.restore();
}
