import { CONFIG } from '../config/gameConfig';
import type { CrossingEvent } from '../domain/events/CrossingEvent';
import type { ForkEvent } from '../domain/events/ForkEvent';
import type { JobEvent } from '../domain/events/JobEvent';
import { drawJobAction, drawJobScene } from './jobs';
import type { Item } from '../domain/items';
import { laneCenterX } from '../domain/PlayerCar';
import { drawItem } from './items';
import type { RoadEvent } from '../domain/events/RoadEvent';
import { P } from './palette';
import { circle, rr } from './shapes';

const RX = CONFIG.roadX, RW = CONFIG.roadWidth;

/** Egy útközbeni esemény helyszínének talajszintje: a forgalom és a játékos alatt rajzolódik. */
export function drawRoadEvent(c: CanvasRenderingContext2D, e: RoadEvent): void {
  if (e.kind === 'crossing') drawCrossing(c, e as CrossingEvent);
  else if (e.kind === 'fork') {
    drawIsland(c, (e as ForkEvent).y);
    drawSigns(c, e as ForkEvent); // az út szélén állnak, autóval sosem fedik egymást
  } else drawJobScene(c, e as JobEvent);
}

/** Ami a játékos autója fölé kerül: az elágazás képe, ill. a feladat lépésének mozgása. */
export function drawRoadEventTop(c: CanvasRenderingContext2D, e: RoadEvent): void {
  if (e.kind === 'job') drawJobAction(c, e as JobEvent);
  if (e.kind !== 'fork') return;
  const fork = e as ForkEvent;
  if (fork.cardAlpha > 0) drawCard(c, fork.target, fork.cardAlpha);
}

/** A sziget távoli vége ennyivel beljebb rajzolódik, mint a logikai hossza: mire a középső sáv felszabadul, az autó alól is kiért. */
const ISLAND_TUCK = 30, KERB = 6;
const LANE_W = RW / CONFIG.laneCount, MID_X = laneCenterX(1);

/** A sziget rajzolt befoglalója (szegéllyel együtt). */
export function islandSpan(y: number): { left: number; right: number; top: number; bottom: number } {
  const half = LANE_W / 2 + KERB / 2;
  return { left: MID_X - half, right: MID_X + half, top: y - CONFIG.forkIslandPx + ISLAND_TUCK, bottom: y };
}

/** A díszek helye: x a középvonaltól, y a közeli végtől felfelé. */
const BUSHES = [[-16, 122, 17], [18, 250, 20], [-10, 340, 14]] as const;
const FLOWERS = [[20, 100], [-22, 178], [6, 196], [-18, 268], [22, 318]] as const;

function drawIsland(c: CanvasRenderingContext2D, y: number): void {
  const s = islandSpan(y), w = s.right - s.left, h = s.bottom - s.top;
  // A sávjelző szaggatás a sziget mellett és a két vége körül nem látszik.
  c.fillStyle = P.road; c.fillRect(s.left - 4, s.top - 14, w + 8, h + 28);
  c.fillStyle = P.roadEdge; rr(c, s.left, s.top, w, h, w / 2); c.fill();
  c.fillStyle = P.grass; rr(c, s.left + KERB, s.top + KERB, w - 2 * KERB, h - 2 * KERB, w / 2 - KERB); c.fill();
  for (const [dx, up, r] of BUSHES) {
    circle(c, MID_X + dx, y - up, r, P.tree); circle(c, MID_X + dx - r / 4, y - up - r / 4, r / 2, '#a7c79d');
  }
  for (const [dx, up] of FLOWERS) { circle(c, MID_X + dx, y - up, 8, P.flower); circle(c, MID_X + dx, y - up, 3, P.star); }
}

const BOARD = 90, BOARD_UP = 100, WOOD = '#a8926c';
/** A táblák közepe az út két oldalán, a füvön. */
const BOARD_X = [60, CONFIG.logicalWidth - 60] as const;

/** A két tábla (bal, jobb): a sziget közeli végénél, az út szélén. */
export function forkBoards(y: number): { x: number; y: number; w: number; h: number }[] {
  return BOARD_X.map(x => ({ x: x - BOARD / 2, y: y - BOARD_UP - BOARD / 2, w: BOARD, h: BOARD }));
}

/** A tábla rajzolt kiterjedése kerettel és árnyékkal. */
export function signExtent(b: { x: number; y: number; w: number; h: number }): { left: number; right: number; top: number } {
  return { left: b.x - 3, right: b.x + b.w + 4, top: b.y - 3 };
}

/** A kiemelő gyűrű két köre: [távolság a táblától, vonalvastagság, szín]. */
const RING = [[10, 10, 'rgba(245,211,122,.45)'], [6, 6, P.star]] as const;
/** Ennyire nyúlik a gyűrű a táblán kívülre. */
export const RING_REACH = Math.max(...RING.map(([grow, width]) => grow + width / 2));

/** Fakeretes, világos tábla a képpel; a bemutató kártyája és az útjelző ugyanez, más méretben. */
function drawBoard(c: CanvasRenderingContext2D, x: number, y: number, size: number, item: Item): void {
  const half = size / 2, r = size * 0.18;
  c.fillStyle = P.shadow; rr(c, x - half + 4, y - half + 7, size, size, r); c.fill();
  c.fillStyle = P.panel; rr(c, x - half, y - half, size, size, r); c.fill();
  c.strokeStyle = WOOD; c.lineWidth = 6; c.stroke();
  drawItem(c, item, x, y + (item.shape === 'apple' ? size * 0.02 : 0), size * 0.72);
}

function drawSigns(c: CanvasRenderingContext2D, e: ForkEvent): void {
  const boards = forkBoards(e.y);
  (['left', 'right'] as const).forEach((side, i) => {
    const b = boards[i]!, x = b.x + b.w / 2, y = b.y + b.h / 2, foot = y + 68;
    // Saját oszlop a fűben.
    c.fillStyle = P.shadow; c.beginPath(); c.ellipse(x + 3, foot, 16, 7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = WOOD; rr(c, x - 6, y, 12, foot - y, 5); c.fill();
    drawBoard(c, x, y, BOARD, e.signs[side]);
    if (e.picked === side) { // a jó választás lágy, álló kiemelése (nem villog)
      for (const [grow, width, color] of RING) {
        c.strokeStyle = color; c.lineWidth = width;
        rr(c, b.x - grow, b.y - grow, b.w + 2 * grow, b.h + 2 * grow, 16 + grow); c.stroke();
      }
    }
  });
}

const CARD_Y = 340, CARD = 200;

/** A megjegyzendő kép: nagy tábla kis oszlopon – ugyanolyan, mint a később érkező útjelzők. */
function drawCard(c: CanvasRenderingContext2D, item: Item, alpha: number): void {
  const x = CONFIG.logicalWidth / 2, foot = CARD_Y + CARD / 2 + 62;
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = P.grass; c.beginPath(); c.ellipse(x, foot, 46, 14, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = WOOD; rr(c, x - 10, CARD_Y + CARD / 2 - 4, 20, foot - CARD_Y - CARD / 2 + 6, 8); c.fill();
  drawBoard(c, x, CARD_Y, CARD, item);
  c.restore();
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
