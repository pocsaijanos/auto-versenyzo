import { speedStreaks } from './speedFx';
import { CONFIG } from '../config/gameConfig';
import type { RideSession } from '../domain/RideSession';
import type { DestinationId } from '../domain/destinations';
import { laneCenterX } from '../domain/PlayerCar';
import { blinker, entityX, type Entity } from '../domain/entities';
import { P } from './palette';
import { circle, rr, star } from './shapes';
import { drawVehicle, vehicleSize } from './vehicleSprites';
import { drawStarBar } from './ui';
import { drawItem } from './items';
import { drawRoadEvent, drawRoadEventTop } from './events';

export const VEHICLE_SCALE = CONFIG.carHeight / 64;
const W = CONFIG.logicalWidth, H = CONFIG.logicalHeight;
const RX = CONFIG.roadX, RW = CONFIG.roadWidth;
/** A HUD csillagsávja ennyi csillagnál telik meg egy menet közben. */
export const RIDE_STAR_BAR_MAX = 20;

export const SCENERY: Record<DestinationId, { ground: string; edge: string }> = {
  farm: { ground: P.grass, edge: P.roadEdge },
  beach: { ground: P.sand, edge: '#f6ecd4' },
  playground: { ground: P.grass, edge: P.roadEdge },
  grandma: { ground: P.grass, edge: P.roadEdge },
  forest: { ground: P.forest, edge: P.roadEdge },
};

function sideDecor(c: CanvasRenderingContext2D, dest: DestinationId, x: number, y: number, i: number): void {
  switch (dest) {
    case 'farm':
      if (i % 3 === 0) { c.fillStyle = '#e8dcc4'; c.fillRect(x - 30, y - 3, 60, 6); c.fillRect(x - 24, y - 14, 6, 28); c.fillRect(x + 18, y - 14, 6, 28); }
      else circle(c, x, y, 16 + (i % 4) * 3, P.grassDot);
      break;
    case 'beach':
      if (i % 2 === 0) { c.fillStyle = '#f2d6c9'; c.beginPath(); c.arc(x, y, 10, Math.PI, 0); c.fill(); }
      else circle(c, x, y, 5, '#e6d3a5');
      break;
    case 'playground':
      if (i % 3 === 1) { circle(c, x, y, 11, i % 2 ? P.flower : P.blue); }
      else circle(c, x, y, 17, P.grassDot);
      break;
    case 'grandma':
      for (let k = 0; k < 3; k++) circle(c, x - 14 + k * 14, y + (k % 2) * 8, 6, [P.flower, P.star, '#ffffff'][k]!);
      break;
    case 'forest':
      circle(c, x, y, 26 + (i % 3) * 5, P.tree); circle(c, x - 6, y - 6, 12, '#a7c79d');
      break;
  }
}

export function landmark(c: CanvasRenderingContext2D, dest: DestinationId, y: number): void {
  const cx = W / 2;
  // célvonal: puha kockás sáv az úton
  for (let k = 0; k < 10; k++) { c.fillStyle = k % 2 ? P.panel : '#dcd5c8'; c.fillRect(RX + (k * RW) / 10, y + 120, RW / 10, 16); }
  switch (dest) {
    case 'farm':
      c.fillStyle = P.barn; rr(c, cx - 90, y - 40, 180, 130, 10); c.fill();
      c.fillStyle = '#c98576'; c.beginPath(); c.moveTo(cx - 105, y - 30); c.lineTo(cx, y - 100); c.lineTo(cx + 105, y - 30); c.closePath(); c.fill();
      c.fillStyle = P.panel; rr(c, cx - 30, y + 20, 60, 70, 6); c.fill();
      break;
    case 'beach':
      c.fillStyle = P.sea; c.fillRect(0, y - 140, W, 200);
      c.fillStyle = '#c4e0ea'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(40 + k * 92, y + 60, 46, Math.PI, 0); c.fill(); }
      c.strokeStyle = P.ink; c.lineWidth = 4; c.beginPath(); c.moveTo(cx + 120, y + 100); c.lineTo(cx + 120, y + 10); c.stroke();
      c.fillStyle = P.red; c.beginPath(); c.arc(cx + 120, y + 14, 50, Math.PI, 0); c.fill();
      break;
    case 'playground':
      c.strokeStyle = '#b8a98c'; c.lineWidth = 8; c.beginPath(); c.moveTo(cx - 120, y + 90); c.lineTo(cx - 80, y - 40); c.lineTo(cx - 40, y + 90); c.stroke();
      c.fillStyle = P.star; c.beginPath(); c.moveTo(cx + 20, y - 40); c.lineTo(cx + 60, y - 40); c.lineTo(cx + 150, y + 90); c.lineTo(cx + 110, y + 90); c.closePath(); c.fill();
      circle(c, cx - 80, y + 40, 12, P.red);
      break;
    case 'grandma':
      c.fillStyle = '#f3e7d3'; rr(c, cx - 85, y - 30, 170, 120, 10); c.fill();
      c.fillStyle = P.red; c.beginPath(); c.moveTo(cx - 105, y - 20); c.lineTo(cx, y - 95); c.lineTo(cx + 105, y - 20); c.closePath(); c.fill();
      c.fillStyle = P.blue; rr(c, cx - 60, y + 5, 36, 36, 6); c.fill(); rr(c, cx + 24, y + 5, 36, 36, 6); c.fill();
      for (let k = 0; k < 7; k++) circle(c, cx - 90 + k * 30, y + 96, 9, k % 2 ? P.flower : P.star);
      break;
    case 'forest':
      for (let k = 0; k < 5; k++) { circle(c, 60 + k * 105, y - 10 + (k % 2) * 30, 64, P.tree); circle(c, 50 + k * 105, y - 24 + (k % 2) * 30, 28, '#a7c79d'); }
      break;
  }
}

export class RideRenderer {
  render(c: CanvasRenderingContext2D, s: RideSession, shakePx = 0, surgePx = 0, sinceHornS = Infinity): void {
    const dest = s.destination, sc = SCENERY[dest], scroll = s.scrollPx;
    c.fillStyle = sc.ground; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) {
      const y = ((i * 140 + scroll) % (16 * 140)) - 100;
      const left = i % 2 === 0;
      sideDecor(c, dest, left ? 52 + (i % 3) * 8 : W - 52 - (i % 3) * 8, y, i);
    }
    c.fillStyle = sc.edge; c.fillRect(RX - 8, 0, RW + 16, H);
    c.fillStyle = P.road; c.fillRect(RX, 0, RW, H);
    c.strokeStyle = P.lane; c.lineWidth = 5; c.setLineDash([36, 36]); c.lineDashOffset = -scroll;
    for (let i = 1; i < CONFIG.laneCount; i++) {
      const x = RX + (RW / CONFIG.laneCount) * i;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
    }
    c.setLineDash([]);

    // Sebességvonalak: minél több csillag, annál több és hosszabb – halványan, villogás nélkül.
    c.lineCap = 'round'; c.lineWidth = 5;
    for (const k of speedStreaks(s.effectiveSpeedFactor, scroll)) {
      c.strokeStyle = `rgba(255,255,255,${k.alpha.toFixed(3)})`;
      c.beginPath(); c.moveTo(k.x, k.y); c.lineTo(k.x, k.y + k.len); c.stroke();
    }
    c.lineCap = 'butt';

    if (s.phase !== 'driving') landmark(c, dest, -260 + s.arrivalProgress * 380);
    if (s.roadEvent) drawRoadEvent(c, s.roadEvent); // a talajszint a forgalom és az autó alatt

    for (const e of s.entities) {
      if (e.kind === 'star') star(c, laneCenterX(e.lane), e.y, 24);
      else if (e.kind === 'item') { // világos korong, hogy minden szín elüssön az úttól
        const x = laneCenterX(e.lane);
        circle(c, x, e.y, 34, 'rgba(255,250,242,.85)');
        drawItem(c, e.item!, x, e.y, 52);
      }
      else if (e.kind === 'traffic') { drawVehicle(c, e.skin ?? 'car', entityX(e), e.y, VEHICLE_SCALE); drawBlinker(c, e); }
    }
    const boostK = Math.min(1, Math.max(0, (s.effectiveSpeedFactor - 1) / (CONFIG.maxSpeedFactor - 1)));
    if (boostK > 0) { // „szélcsík” az autó mögött – a gyorsulás a saját autón is látszik
      const px = s.player.x + shakePx, top = CONFIG.playerY + surgePx + 48, len = 20 + 50 * boostK;
      c.strokeStyle = `rgba(255,255,255,${(0.2 + 0.3 * boostK).toFixed(3)})`; c.lineWidth = 5; c.lineCap = 'round';
      for (const dx of [-16, 16]) { c.beginPath(); c.moveTo(px + dx, top); c.lineTo(px + dx, top + len); c.stroke(); }
      c.lineCap = 'butt';
    }
    drawVehicle(c, s.vehicle, s.player.x + shakePx, CONFIG.playerY + surgePx, VEHICLE_SCALE);
    if (sinceHornS >= 0 && sinceHornS < 0.5) { // dudálás: két halvány hanghullám-ív az autó előtt
      const a = 0.5 * (1 - sinceHornS / 0.5), cy = CONFIG.playerY + surgePx - 70;
      c.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`; c.lineWidth = 5; c.lineCap = 'round';
      for (const r of [18, 34]) { c.beginPath(); c.arc(s.player.x + shakePx, cy + 30, r + sinceHornS * 30, -Math.PI * 0.75, -Math.PI * 0.25); c.stroke(); }
      c.lineCap = 'butt';
    }

    if (s.roadEvent) drawRoadEventTop(c, s.roadEvent, s.player.x);

    drawStarBar(c, s.starsCollected / RIDE_STAR_BAR_MAX);
    this.progressTrack(c, s.progress);
  }

  private progressTrack(c: CanvasRenderingContext2D, p: number): void {
    const x = W - 22, top = 130, bot = H - 50;
    c.strokeStyle = P.muted; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, top); c.lineTo(x, bot); c.stroke();
    c.fillStyle = P.red; c.fillRect(x - 2, top - 30, 3, 30);
    c.beginPath(); c.moveTo(x + 1, top - 30); c.lineTo(x + 18, top - 23); c.lineTo(x + 1, top - 16); c.fill();
    c.fillStyle = P.blue; rr(c, x - 8, bot - (bot - top) * p - 11, 16, 22, 6); c.fill();
  }
}

const BLINK = '#f3a83b';

/** Index a félrehúzódó autón: borostyán pont elöl és hátul, a célsáv felőli oldalon. */
function drawBlinker(c: CanvasRenderingContext2D, e: Entity): void {
  const side = blinker(e);
  if (side === 0) return;
  const { w, h } = vehicleSize(e.skin ?? 'car');
  const x = entityX(e) + side * (w / 2 - 3) * VEHICLE_SCALE;
  for (const dy of [-1, 1]) {
    const y = e.y + dy * (h / 2 - 6) * VEHICLE_SCALE;
    circle(c, x, y, 13, 'rgba(243,168,59,.3)');
    circle(c, x, y, 7, BLINK);
  }
}
