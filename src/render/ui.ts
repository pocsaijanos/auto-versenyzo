import { CONFIG } from '../config/gameConfig';
import { P } from './palette';
import { circle, rr, star } from './shapes';

export type Icon = 'play' | 'garage' | 'again' | 'gear' | 'back' | 'sound' | 'music' | 'reset' | 'horn' | 'album' | 'brake' | 'go' | 'water' | 'door' | 'bin' | 'none';
export type Button = { x: number; y: number; w: number; h: number; icon: Icon; label?: string };

/** Középpont köré épített gomb; sosem kisebb, mint a minimális érintési cél. */
export function makeButton(icon: Icon, cx: number, cy: number, size = 96, width?: number, label?: string): Button {
  const h = Math.max(size, CONFIG.minTouchTarget), w = Math.max(width ?? size, CONFIG.minTouchTarget);
  return { x: cx - w / 2, y: cy - h / 2, w, h, icon, ...(label ? { label } : {}) };
}

export function hit(b: Pick<Button, 'x' | 'y' | 'w' | 'h'>, x: number, y: number): boolean {
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

export function drawIcon(c: CanvasRenderingContext2D, icon: Icon, cx: number, cy: number, s: number, color: string = P.panel): void {
  c.save(); c.translate(cx, cy);
  c.fillStyle = color; c.strokeStyle = color; c.lineWidth = s * 0.12; c.lineCap = 'round'; c.lineJoin = 'round';
  switch (icon) {
    case 'play': c.beginPath(); c.moveTo(-s * 0.28, -s * 0.36); c.lineTo(s * 0.4, 0); c.lineTo(-s * 0.28, s * 0.36); c.closePath(); c.fill(); break;
    case 'garage':
      c.beginPath(); c.moveTo(-s * 0.42, -s * 0.02); c.lineTo(0, -s * 0.4); c.lineTo(s * 0.42, -s * 0.02); c.closePath(); c.fill();
      c.fillRect(-s * 0.3, -s * 0.04, s * 0.6, s * 0.4); break;
    case 'again':
      c.beginPath(); c.arc(0, 0, s * 0.3, -Math.PI * 0.2, Math.PI * 1.45); c.stroke();
      c.beginPath(); c.moveTo(s * 0.34, -s * 0.36); c.lineTo(s * 0.3, -s * 0.08); c.lineTo(s * 0.04, -s * 0.18); c.closePath(); c.fill(); break;
    case 'back':
      c.beginPath(); c.moveTo(s * 0.3, 0); c.lineTo(-s * 0.3, 0); c.moveTo(-s * 0.06, -s * 0.26); c.lineTo(-s * 0.32, 0); c.lineTo(-s * 0.06, s * 0.26); c.stroke(); break;
    case 'gear':
      for (let i = 0; i < 8; i++) { c.save(); c.rotate((i * Math.PI) / 4); c.fillRect(-s * 0.07, -s * 0.42, s * 0.14, s * 0.2); c.restore(); }
      circle(c, 0, 0, s * 0.27, color); circle(c, 0, 0, s * 0.11, 'rgba(255,255,255,.8)'); break;
    case 'sound':
      c.beginPath(); c.moveTo(-s * 0.36, -s * 0.12); c.lineTo(-s * 0.18, -s * 0.12); c.lineTo(s * 0.02, -s * 0.3); c.lineTo(s * 0.02, s * 0.3); c.lineTo(-s * 0.18, s * 0.12); c.lineTo(-s * 0.36, s * 0.12); c.closePath(); c.fill();
      c.beginPath(); c.arc(s * 0.08, 0, s * 0.2, -0.8, 0.8); c.stroke(); break;
    case 'music':
      circle(c, -s * 0.18, s * 0.24, s * 0.12, color); circle(c, s * 0.2, s * 0.16, s * 0.12, color);
      c.beginPath(); c.moveTo(-s * 0.08, s * 0.24); c.lineTo(-s * 0.08, -s * 0.3); c.lineTo(s * 0.3, -s * 0.38); c.lineTo(s * 0.3, s * 0.16); c.stroke(); break;
    case 'reset':
      c.beginPath(); c.arc(0, 0, s * 0.3, Math.PI * 0.3, Math.PI * 1.9); c.stroke();
      c.beginPath(); c.moveTo(s * 0.34, -s * 0.34); c.lineTo(s * 0.32, -s * 0.04); c.lineTo(s * 0.04, -s * 0.12); c.closePath(); c.fill(); break;
    case 'horn': // gumilabdás duda: labda, cső, tölcsér + két hanghullám
      circle(c, -s * 0.3, 0, s * 0.15, color);
      c.fillRect(-s * 0.2, -s * 0.05, s * 0.22, s * 0.1);
      c.beginPath(); c.moveTo(0, -s * 0.06); c.lineTo(s * 0.2, -s * 0.22); c.lineTo(s * 0.2, s * 0.22); c.lineTo(0, s * 0.06); c.closePath(); c.fill();
      c.lineWidth = s * 0.07;
      for (const r of [0.12, 0.24]) { c.beginPath(); c.arc(s * 0.22, 0, s * r, -0.7, 0.7); c.stroke(); }
      break;
    case 'album': // nyitott könyv: két lap, közepén gerinc
      for (const d of [-1, 1]) {
        c.beginPath(); c.moveTo(0, -s * 0.28); c.quadraticCurveTo(d * s * 0.2, -s * 0.4, d * s * 0.42, -s * 0.3);
        c.lineTo(d * s * 0.42, s * 0.3); c.quadraticCurveTo(d * s * 0.2, s * 0.2, 0, s * 0.34); c.closePath(); c.fill();
      }
      c.strokeStyle = P.blue; c.lineWidth = s * 0.05; c.beginPath(); c.moveTo(0, -s * 0.26); c.lineTo(0, s * 0.32); c.stroke(); break;
    case 'brake': // nyitott tenyér: négy ujj, hüvelykujj, tenyér
      c.lineWidth = s * 0.125;
      [-0.3, -0.39, -0.35, -0.22].forEach((top, i) => {
        const x = s * (-0.15 + i * 0.16);
        c.beginPath(); c.moveTo(x, s * 0.08); c.lineTo(x, s * top); c.stroke();
      });
      c.beginPath(); c.moveTo(-s * 0.14, s * 0.27); c.lineTo(-s * 0.37, s * 0.03); c.stroke();
      rr(c, -s * 0.213, s * 0.02, s * 0.606, s * 0.4, s * 0.16); c.fill();
      break;
    case 'go': // vastag nyíl felfelé
      c.beginPath(); c.moveTo(0, -s * 0.42); c.lineTo(s * 0.36, -s * 0.04); c.lineTo(s * 0.14, -s * 0.04); c.lineTo(s * 0.14, s * 0.38);
      c.lineTo(-s * 0.14, s * 0.38); c.lineTo(-s * 0.14, -s * 0.04); c.lineTo(-s * 0.36, -s * 0.04); c.closePath(); c.fill(); c.stroke();
      break;
    case 'water': // nagy vízcsepp fényfolttal
      c.beginPath(); c.moveTo(0, -s * 0.46);
      c.bezierCurveTo(s * 0.14, -s * 0.22, s * 0.32, -s * 0.04, s * 0.32, s * 0.13);
      c.arc(0, s * 0.13, s * 0.32, 0, Math.PI);
      c.bezierCurveTo(-s * 0.32, -s * 0.04, -s * 0.14, -s * 0.22, 0, -s * 0.46); c.fill();
      c.strokeStyle = 'rgba(60,90,130,.35)'; c.lineWidth = s * 0.08;
      c.beginPath(); c.arc(0, s * 0.13, s * 0.19, Math.PI * 0.55, Math.PI * 0.95); c.stroke(); break;
    case 'door': // ajtókeret sötét nyílással, befelé mutató vastag nyíl
      c.fillStyle = 'rgba(60,60,60,.3)'; c.fillRect(s * 0.02, -s * 0.38, s * 0.38, s * 0.76);
      c.lineWidth = s * 0.1; c.strokeRect(s * 0.02, -s * 0.38, s * 0.38, s * 0.76);
      c.lineWidth = s * 0.13; c.beginPath(); c.moveTo(-s * 0.46, 0); c.lineTo(s * 0.12, 0);
      c.moveTo(-s * 0.1, -s * 0.22); c.lineTo(s * 0.14, 0); c.lineTo(-s * 0.1, s * 0.22); c.stroke(); break;
    case 'bin': // kuka: fogantyús fedél, lefelé szűkülő test, bordák
      rr(c, -s * 0.38, -s * 0.3, s * 0.76, s * 0.13, s * 0.06); c.fill();
      c.lineWidth = s * 0.08; c.beginPath(); c.moveTo(-s * 0.12, -s * 0.33); c.lineTo(-s * 0.12, -s * 0.42);
      c.lineTo(s * 0.12, -s * 0.42); c.lineTo(s * 0.12, -s * 0.33); c.stroke();
      c.beginPath(); c.moveTo(-s * 0.31, -s * 0.11); c.lineTo(s * 0.31, -s * 0.11); c.lineTo(s * 0.24, s * 0.42); c.lineTo(-s * 0.24, s * 0.42); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(60,60,60,.3)'; c.lineWidth = s * 0.07;
      for (const x of [-0.13, 0, 0.13]) { c.beginPath(); c.moveTo(s * x, -s * 0.01); c.lineTo(s * x, s * 0.31); c.stroke(); }
      break;
    case 'none': break;
  }
  c.restore();
}

export function drawButton(c: CanvasRenderingContext2D, b: Button, fill: string = P.green, active = true): void {
  c.save();
  c.globalAlpha *= active ? 1 : 0.45; // a hívó halványítása megmarad
  c.fillStyle = 'rgba(60,60,60,.10)'; rr(c, b.x, b.y + 5, b.w, b.h, Math.min(b.w, b.h) / 2); c.fill();
  c.fillStyle = fill; rr(c, b.x, b.y, b.w, b.h, Math.min(b.w, b.h) / 2); c.fill();
  const s = Math.min(b.w, b.h) * 0.62;
  if (b.label && b.icon === 'none') {
    c.fillStyle = P.panel; c.font = '600 22px system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center';
    c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
  } else if (b.label) {
    drawIcon(c, b.icon, b.x + b.h / 2, b.y + b.h / 2, s * 0.8);
    c.fillStyle = P.panel; c.font = '600 22px system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
    c.fillText(b.label, b.x + b.h * 0.9, b.y + b.h / 2);
  } else {
    drawIcon(c, b.icon, b.x + b.w / 2, b.y + b.h / 2, s);
  }
  c.restore();
}

/** Felső csillagsáv. fraction: 0..1, vagy 'trophy' ha minden jármű feloldva. */
export function drawStarBar(c: CanvasRenderingContext2D, fraction: number | 'trophy', y = 22): void {
  const x = 22, w = 540 - 44, h = 56;
  c.fillStyle = 'rgba(255,250,242,.94)'; rr(c, x, y, w, h, h / 2); c.fill();
  star(c, x + 34, y + h / 2, 17);
  const bx = x + 62, bw = w - 84;
  c.fillStyle = P.track; rr(c, bx, y + 18, bw, 20, 10); c.fill();
  const f = fraction === 'trophy' ? 1 : Math.max(0, Math.min(1, fraction));
  if (f > 0) { c.fillStyle = P.star; rr(c, bx, y + 18, Math.max(20, bw * f), 20, 10); c.fill(); }
  if (fraction === 'trophy') {
    c.fillStyle = P.starEdge; const tx = bx + bw - 14, ty = y + 28;
    rr(c, tx - 9, ty - 12, 18, 14, 4); c.fill(); c.fillRect(tx - 2, ty, 4, 7); c.fillRect(tx - 7, ty + 6, 14, 4);
  }
}
