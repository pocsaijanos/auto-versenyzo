import type { Item, ItemShape } from '../domain/items';
import { ITEM_PAINT, P } from './palette';
import { circle } from './shapes';

/** Körvonalak 100×100-as dobozban, a középpont (0,0); a négy alak szín nélkül is különbözik. */
const OUTLINE: Record<ItemShape, (c: CanvasRenderingContext2D) => void> = {
  apple(c) { // széles, felül bemélyedő test
    c.moveTo(0, -20);
    c.bezierCurveTo(16, -38, 46, -28, 46, 4);
    c.bezierCurveTo(46, 32, 24, 52, 0, 42);
    c.bezierCurveTo(-24, 52, -46, 32, -46, 4);
    c.bezierCurveTo(-46, -28, -16, -38, 0, -20);
  },
  balloon(c) { // keskeny, magas ovális, alul csomó
    c.moveTo(0, 22);
    c.bezierCurveTo(-18, 14, -32, -4, -32, -20);
    c.bezierCurveTo(-32, -61, 32, -61, 32, -20);
    c.bezierCurveTo(32, -4, 18, 14, 0, 22);
    c.lineTo(9, 32); c.lineTo(-9, 32); c.lineTo(0, 22);
  },
  flower(c) { // öt kerek szirom
    const at = (i: number, r: number) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      return [Math.cos(a) * r, Math.sin(a) * r] as const;
    };
    c.moveTo(...at(-0.5, 22));
    for (let i = 0; i < 5; i++) c.bezierCurveTo(...at(i - 0.55, 61), ...at(i + 0.55, 61), ...at(i + 0.5, 22));
  },
  fish(c) { // fekvő test, háromszög farok
    c.moveTo(-48, 0);
    c.bezierCurveTo(-34, -34, 6, -34, 24, -8);
    c.lineTo(48, -28); c.lineTo(48, 28); c.lineTo(24, 8);
    c.bezierCurveTo(6, 34, -34, 34, -48, 0);
  },
};

/** `s`: a befoglaló méret px-ben. `ghost` 0..1: 1-nél ugyanaz a kép halványan, felismerhető színnel – még hiányzik. */
export function drawItem(c: CanvasRenderingContext2D, item: Item, cx: number, cy: number, s = 52, ghost = 0): void {
  const { fill, edge } = ITEM_PAINT[item.color];
  c.save();
  c.translate(cx, cy); c.scale(s / 100, s / 100);
  c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round';
  const base = c.globalAlpha;
  const path = () => { c.beginPath(); OUTLINE[item.shape](c); c.closePath(); };
  path(); c.fillStyle = fill; c.globalAlpha = base * (1 - 0.6 * ghost); c.fill();
  c.globalAlpha = base * (1 - 0.4 * ghost); c.strokeStyle = edge; c.stroke();
  if (item.shape === 'apple') { // szár és levél
    c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(0, -38, 8, -46); c.stroke();
    c.beginPath(); c.moveTo(4, -36); c.quadraticCurveTo(20, -54, 34, -42); c.quadraticCurveTo(20, -28, 4, -36); c.stroke();
  } else if (item.shape === 'balloon') { // zsinór
    c.beginPath(); c.moveTo(0, 32); c.bezierCurveTo(-12, 38, 12, 44, 0, 50); c.lineWidth = 4; c.stroke();
  }
  if (ghost < 1) { // a csillanás és a szem csak a teli képen; összehúzódáskor elhalványul
    c.globalAlpha = base * (1 - ghost);
    if (item.shape === 'flower') circle(c, 0, 0, 13, P.panel);
    else if (item.shape === 'fish') { circle(c, -28, -7, 7, P.panel); circle(c, -29, -7, 4, P.ink); }
    else circle(c, item.shape === 'apple' ? -22 : -13, item.shape === 'apple' ? -4 : -30, 8, 'rgba(255,255,255,.5)');
  }
  c.restore();
}
