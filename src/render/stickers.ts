import type { StickerId } from '../domain/stickers';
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

/** Matrica (kb. 100×100 logikai px, a közepe cx,cy): kerek formák, pasztell színek, szöveg nélkül. */
export function drawSticker(c: CanvasRenderingContext2D, id: StickerId, cx: number, cy: number, s = 1): void {
  c.save(); c.translate(cx, cy); c.scale(s, s);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const eye = (x: number, y: number, r = 4) => circle(c, x, y, r, P.ink);
  // vékony, halvány körvonal a fehér alakokra, hogy a fehér kártyán is látsszanak
  const edge = () => { c.strokeStyle = '#d9cfbc'; c.lineWidth = 2.5; c.stroke(); };
  const ell = (x: number, y: number, rx: number, ry: number, fill: string, rot = 0, outline = false) => {
    c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill(); if (outline) edge();
  };
  const poly = (fill: string, ...pts: number[]) => {
    c.fillStyle = fill; c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i]!, pts[i + 1]!);
    c.closePath(); c.fill(); if (fill === P.panel) edge();
  };
  const line = (w: number, col: string, ...pts: number[]) => {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i]!, pts[i + 1]!);
    c.stroke();
  };
  switch (id) {
    case 'chick':
      circle(c, 0, 10, 40, P.star); circle(c, 0, -34, 26, P.star);
      eye(-9, -38); eye(9, -38);
      poly('#f0a868', -7, -28, 7, -28, 0, -18);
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
    case 'cow': // fehér fej fekete-rózsaszín foltokkal, szarv, fül, rózsaszín orr
      ell(-44, -22, 14, 8, '#e9e0d0', -0.4, true); ell(44, -22, 14, 8, '#e9e0d0', 0.4, true);
      ell(-30, -38, 8, 14, '#f4ecdc', -0.3, true); ell(30, -38, 8, 14, '#f4ecdc', 0.3, true);
      ell(0, -4, 40, 44, P.panel, 0, true); ell(-25, -29, 12, 10, '#7d7b78');
      ell(0, 24, 28, 20, P.flower); circle(c, -10, 24, 4, '#cc8a9c'); circle(c, 10, 24, 4, '#cc8a9c');
      eye(-14, -8); eye(14, -8);
      break;
    case 'crab': // piros-korall test, két ollóval, szemszárakkal
      line(5, '#e59a8c', -26, 10, -52, 4, -50, -26); line(5, '#e59a8c', 26, 10, 52, 4, 50, -26);
      circle(c, -50, -34, 14, '#e59a8c'); circle(c, 50, -34, 14, '#e59a8c');
      poly(P.panel, -50, -52, -42, -34, -50, -34); poly(P.panel, 50, -52, 42, -34, 50, -34);
      for (const x of [-30, -18, 18, 30]) line(5, '#e59a8c', x, 22, x + (x < 0 ? -10 : 10), 40);
      ell(0, 12, 38, 26, '#e59a8c'); ell(0, 6, 28, 14, '#f0b3a6');
      line(4, '#e59a8c', -12, -6, -12, -22); line(4, '#e59a8c', 12, -6, 12, -22);
      circle(c, -12, -26, 8, '#fffaf2'); edge(); circle(c, 12, -26, 8, '#fffaf2'); edge(); eye(-12, -26, 3.5); eye(12, -26, 3.5);
      break;
    case 'ball': // játszótéri labda: kék-sárga-piros cikkek
      circle(c, 0, 0, 46, P.blue);
      c.save(); c.beginPath(); c.arc(0, 0, 46, 0, Math.PI * 2); c.clip();
      poly(P.star, -8, -50, 8, -50, 34, 50, 14, 50); poly(P.red, -50, -10, -50, 10, 50, 10, 50, -10);
      c.restore();
      circle(c, -16, -18, 8, 'rgba(255,255,255,.5)');
      break;
    case 'cat': // szürkés-narancs cica: háromszög fülek, bajusz, rózsaszín orr
      poly('#e8b98a', -38, -8, -34, -52, -8, -34); poly('#e8b98a', 38, -8, 34, -52, 8, -34);
      poly(P.flower, -32, -20, -30, -42, -16, -32); poly(P.flower, 32, -20, 30, -42, 16, -32);
      ell(0, 0, 42, 36, '#e8b98a');
      ell(0, 12, 16, 12, '#f6e4cf');
      eye(-15, -6); eye(15, -6); poly(P.flower, -5, 4, 5, 4, 0, 10);
      line(2.5, P.ink, -26, 10, -46, 6); line(2.5, P.ink, -26, 16, -46, 18); line(2.5, P.ink, 26, 10, 46, 6); line(2.5, P.ink, 26, 16, 46, 18);
      break;
    case 'owl': // barna bagoly: nagy kerek szemek, sárga csőr, tollmintás has
      poly('#b79a7e', -34, -26, -40, -54, -12, -40); poly('#b79a7e', 34, -26, 40, -54, 12, -40);
      ell(0, 0, 42, 50, '#b79a7e'); ell(0, 22, 24, 22, '#e6cfae');
      for (const [x, y] of [[-8, 14], [8, 14], [0, 28]] as const) line(3, '#b79a7e', x - 5, y, x, y + 6, x + 5, y);
      circle(c, -16, -14, 17, P.panel); circle(c, 16, -14, 17, P.panel); eye(-16, -14, 8); eye(16, -14, 8);
      circle(c, -13, -17, 3, P.panel); circle(c, 19, -17, 3, P.panel);
      poly(P.star, -7, -2, 7, -2, 0, 10);
      break;
    case 'pig': // rózsaszín malac: nagy orr, lógó fül, csavart farok
      line(5, '#e8a3b8', 40, 20, 54, 14, 50, 0, 58, -4);
      poly('#e8a3b8', -36, -22, -42, -52, -10, -38); poly('#e8a3b8', 36, -22, 42, -52, 10, -38);
      ell(0, 0, 44, 40, P.flower);
      ell(0, 10, 20, 15, '#e8a3b8'); circle(c, -7, 10, 4, '#b8738a'); circle(c, 7, 10, 4, '#b8738a');
      eye(-18, -10); eye(18, -10);
      break;
    case 'sailboat': // kék hullámokon sárga és fehér vitorla
      line(4, P.ink, 0, -50, 0, 22);
      poly(P.star, 6, -46, 6, 14, 40, 14); poly(P.panel, -6, -36, -6, 14, -34, 14);
      c.fillStyle = P.red; c.beginPath(); c.moveTo(-42, 18); c.lineTo(42, 18); c.lineTo(30, 38); c.lineTo(-30, 38); c.closePath(); c.fill();
      c.strokeStyle = P.sea; c.lineWidth = 6;
      c.beginPath(); c.moveTo(-50, 46); for (let x = -50; x < 50; x += 20) c.quadraticCurveTo(x + 5, 36, x + 10, 46), c.quadraticCurveTo(x + 15, 56, x + 20, 46); c.stroke();
      break;
    case 'kite': // sárkány: rombusz, keresztléc, masnis farok
      c.strokeStyle = P.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 36); c.bezierCurveTo(-20, 52, 20, 64, 0, 80); c.stroke();
      poly(P.blue, 0, -50, 32, -8, 0, 36, -32, -8); poly(P.flower, 0, -50, 32, -8, 0, -8);
      line(2.5, P.panel, 0, -50, 0, 36); line(2.5, P.panel, -32, -8, 32, -8);
      for (const [x, y, col] of [[-6, 50, P.red], [8, 62, P.star]] as const) { poly(col, x - 9, y - 6, x, y, x - 9, y + 6); poly(col, x + 9, y - 6, x, y, x + 9, y + 6); }
      break;
    case 'teapot': // pasztellzöld teáskanna: pocak, fül, kiöntő, gomb a fedélen
      line(10, '#8fbf9a', 36, -6, 56, -8, 56, 14, 38, 20);
      poly('#8fbf9a', -34, -2, -62, -26, -52, -34, -28, -12);
      ell(0, 6, 42, 34, '#a9d3b0'); ell(0, -26, 28, 8, '#8fbf9a'); circle(c, 0, -38, 8, '#8fbf9a');
      circle(c, -12, 0, 6, P.flower); circle(c, 8, 8, 6, P.flower); circle(c, 8, -8, 6, P.star);
      break;
    case 'squirrel': // vörös mókus nagy, felkunkorodó farokkal, makkal
      ell(34, -6, 20, 38, '#e0a06e', 0.35); ell(40, -14, 10, 24, '#f0c9a0', 0.35);
      ell(-4, 22, 28, 28, '#e0a06e'); ell(-6, 28, 15, 18, '#f6e4cf');
      poly('#e0a06e', -26, -26, -26, -52, -10, -40); poly('#e0a06e', 4, -26, 4, -52, -12, -40);
      ell(-12, -16, 26, 24, '#e0a06e'); ell(-18, -8, 12, 9, '#f6e4cf');
      eye(-22, -20, 3.5); circle(c, -30, -8, 3.5, P.ink);
      ell(-14, 34, 10, 12, '#8a6a4f'); ell(-14, 24, 12, 7, '#b59368');
      break;
  }
  c.restore();
}
