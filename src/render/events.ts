import { CONFIG } from '../config/gameConfig';
import type { CrossingEvent } from '../domain/events/CrossingEvent';
import type { RoadEvent } from '../domain/events/RoadEvent';
import { P } from './palette';
import { circle, rr } from './shapes';

const RX = CONFIG.roadX, RW = CONFIG.roadWidth;

/** Egy útközbeni esemény helyszíne; minden része a forgalom és a játékos alatt rajzolódik. */
export function drawRoadEvent(c: CanvasRenderingContext2D, e: RoadEvent): void {
  if (e.kind === 'crossing') drawCrossing(c, e as CrossingEvent);
}

const STRIPE_W = 26, STRIPE_GAP = 17, STRIPE_H = 92;

function drawCrossing(c: CanvasRenderingContext2D, e: CrossingEvent): void {
  const y = e.y;
  // A sávjelző szaggatás a zebrán nem látszik.
  c.fillStyle = P.road; c.fillRect(RX, y - STRIPE_H / 2 - 8, RW, STRIPE_H + 16);
  c.fillStyle = P.panel;
  for (let k = 0; k < 7; k++) { rr(c, RX + 8 + k * (STRIPE_W + STRIPE_GAP), y - STRIPE_H / 2, STRIPE_W, STRIPE_H, 5); c.fill(); }
  c.fillRect(RX + 8, y + STRIPE_H / 2 + 14, RW - 16, 10); // megállási vonal a játékos felőli oldalon
  drawTrafficLight(c, RX + RW + 44, y, e.phase === 'ready' || e.phase === 'leaving');
  drawDucks(c, y, e.crossProgress);
}

const POLE = P.night;
const LAMP = { red: { on: '#e8503e', off: '#806466', glow: 'rgba(232,80,62,.35)' }, green: { on: '#47c45a', off: '#5f7568', glow: 'rgba(71,196,90,.35)' } };
const LAMP_R = 17;

/** Jelzőlámpa az útpadkán, a zebra fölött: felül piros, alul zöld – a helye is jelez, nem csak a színe. */
function drawTrafficLight(c: CanvasRenderingContext2D, x: number, y: number, green: boolean): void {
  c.fillStyle = P.shadow; rr(c, x - 20, y - 147, 48, 88, 18); c.fill();
  c.fillStyle = POLE; c.fillRect(x - 5, y - 70, 10, 22);
  rr(c, x - 24, y - 154, 48, 88, 18); c.fill();
  ([['red', y - 130, !green], ['green', y - 90, green]] as const).forEach(([col, ly, lit]) => {
    const l = LAMP[col];
    if (lit) circle(c, x, ly, LAMP_R + 9, l.glow);
    circle(c, x, ly, LAMP_R, lit ? l.on : l.off);
    if (lit) circle(c, x - 5, ly - 5, 5, 'rgba(255,255,255,.55)');
  });
}

/** A kacsamama indulási és érkezési x-e: a család mindkétszer teljesen az úton és a padkán kívül, a képernyőn belül van
 *  (különben az induló autó „rámenne” az utolsó kiskacsára). */
const DUCK_FROM = 78, DUCK_TO = 504;
/** Mama és három kiskacsa: lemaradás a mamától, függőleges eltolás, méret. */
const FAMILY = [
  { back: 0, dy: -5, size: 1.15 },
  { back: 30, dy: 14, size: 0.7 },
  { back: 44, dy: -15, size: 0.7 },
  { back: 58, dy: 12, size: 0.7 },
] as const;

/** A legtávolabbi pontok a test közepétől (1-es méretben, billegéssel és körvonallal együtt). */
const REACH_BACK = 26.5, REACH_FRONT = 30;

const motherX = (progress: number) => DUCK_FROM + (DUCK_TO - DUCK_FROM) * progress;

/** Minden kacsa bal és jobb széle (farok, ill. csőr) az adott haladásnál. */
export function duckBoxes(progress: number): { left: number; right: number }[] {
  return FAMILY.map(d => {
    const x = motherX(progress) - d.back;
    return { left: x - REACH_BACK * d.size, right: x + REACH_FRONT * d.size };
  });
}

function drawDucks(c: CanvasRenderingContext2D, y: number, progress: number): void {
  const x = motherX(progress);
  // Hátulról előre, hogy a mama legyen legfelül.
  [...FAMILY.entries()].reverse().forEach(([i, d]) => {
    // A totyogás a haladásból jön: álló kacsa (és szünet) nem mozog.
    const step = Math.sin(progress * Math.PI * 2 * 11 + i * 1.7);
    drawDuck(c, x - d.back, y + d.dy - Math.abs(step) * 3, d.size, step * 0.12, i === 0);
  });
}

/** Oldalnézeti, jobbra néző kacsa; (x,y) a teste közepe. */
function drawDuck(c: CanvasRenderingContext2D, x: number, y: number, size: number, tilt: number, mother: boolean): void {
  const body = mother ? '#bd8d62' : '#f8d558', edge = mother ? '#765238' : '#a88018';
  c.save(); c.translate(x, y); c.scale(size, size);
  c.fillStyle = P.shadow; c.beginPath(); c.ellipse(0, 17, 19, 6, 0, 0, Math.PI * 2); c.fill();
  c.rotate(tilt);
  c.fillStyle = '#e8953a'; for (const fx of [-7, 5]) { rr(c, fx, 10, 9, 8, 3); c.fill(); } // lábak
  c.fillStyle = body; c.strokeStyle = edge; c.lineWidth = 2 / size; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-13, -8); c.lineTo(-24, -12); c.lineTo(-17, 4); c.closePath(); c.fill(); c.stroke(); // farok
  c.beginPath(); c.ellipse(-1, 2, 18, 13, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(-4, 2, 9, 6, -0.3, 0, Math.PI); c.stroke(); // szárny
  c.fillStyle = '#e8953a'; c.beginPath(); c.moveTo(18, -15); c.lineTo(28, -10); c.lineTo(18, -7); c.closePath(); c.fill(); // csőr
  c.fillStyle = body; c.beginPath(); c.arc(12, -12, 10, 0, Math.PI * 2); c.fill(); c.stroke();
  circle(c, 15, -15, mother ? 2.2 : 2.8, '#33302c');
  c.restore();
}
