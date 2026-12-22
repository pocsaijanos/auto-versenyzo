import { CONFIG } from '../config/gameConfig';
import type { JobEvent } from '../domain/events/JobEvent';
import type { JobVehicle } from '../domain/events/RoadEvent';
import { laneCenterX } from '../domain/PlayerCar';
import { P } from './palette';
import { circle, rr } from './shapes';

export type Box = { x: number; y: number; w: number; h: number };
type Ctx = CanvasRenderingContext2D;

/** A helyszínek a jobb oldali füvön; y mindig a helyszín logikai y-jához képest. */
const FIRE = { x: 469, base: 12 };
const PASSENGER_X = [442, 469, 496] as const, PASSENGER_Y = 5, PERSON = 1.15;
/** Három kuka háromszögben; a billentés sorrendjében (az autóhoz közelebbi előbb). */
const BINS_AT = [{ x: 450, dy: -52 }, { x: 470, dy: 6 }, { x: 490, dy: -52 }] as const, BIN = 1.15;
const PEOPLE = ['#8fb8de', '#e59a8c', '#b9a7cc'] as const;
const BINS = ['#8fb8de', '#f2cf7e', '#b9a7cc'] as const;
/** Ahol az álló autó oldala van: innen indul a víz, ide száll be az utas, ide billen a kuka. */
const TRUCK = { x: laneCenterX(2) + 26, y: CONFIG.playerY - 28 };

/** A helyszín álló elemeinek befoglalói. */
export function jobProps(vehicle: JobVehicle, y: number): Box[] {
  switch (vehicle) {
    case 'fire': return [{ x: FIRE.x - 39, y: y - 92, w: 78, h: 92 + FIRE.base + 18 }];
    case 'bus': return [
      { x: 448, y: y - 100, w: 44, h: 50 }, // megállótábla oszloppal
      { x: 438, y: y - 49, w: 64, h: 24 }, // pad
      ...PASSENGER_X.map(x => ({ x: x - 12.5, y: y + PASSENGER_Y - 28, w: 25, h: 57 })),
    ];
    case 'garbage': return BINS_AT.map(b => ({ x: b.x - 19.5, y: y + b.dy - 24, w: 39, h: 50 }));
  }
}

/** 0..1 – a legutóbbi lépés animációja; lépés előtt is 1 (nincs mozgás). */
const anim = (e: JobEvent) => Math.min(1, e.stepT / CONFIG.jobPressGapS);
const smooth = (k: number) => k * k * (3 - 2 * k);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Ami az autó alatt van: a helyszín. */
export function drawJobScene(c: Ctx, e: JobEvent): void {
  if (e.vehicle === 'fire') drawCampfire(c, e);
  else if (e.vehicle === 'bus') drawStop(c, e);
  else drawBins(c, e);
}

/** Ami az autó fölé kerül: a futó lépés mozgása. */
export function drawJobAction(c: Ctx, e: JobEvent): void {
  if (e.steps === 0 || anim(e) >= 1) return;
  const k = anim(e);
  if (e.vehicle === 'fire') drawWater(c, e.y, k);
  else if (e.vehicle === 'bus') drawBoarding(c, e.y, e.steps - 1, k);
  else drawTipping(c, e.y, e.steps - 1, k);
}

// ——— tűzoltó: tábortűz ———

/** A láng mérete a megtett lépések szerint. */
const FLAME = [1, 0.68, 0.4, 0] as const;

function flame(c: Ctx, x: number, y: number, w: number, h: number, fill: string): void {
  c.fillStyle = fill; c.beginPath();
  c.moveTo(x, y - h);
  c.bezierCurveTo(x + w * 0.2, y - h * 0.65, x + w * 0.62, y - h * 0.42, x + w * 0.46, y - h * 0.16);
  c.quadraticCurveTo(x + w * 0.3, y + 4, x, y + 4);
  c.quadraticCurveTo(x - w * 0.3, y + 4, x - w * 0.46, y - h * 0.16);
  c.bezierCurveTo(x - w * 0.62, y - h * 0.42, x - w * 0.2, y - h * 0.65, x, y - h);
  c.fill();
}

function drawCampfire(c: Ctx, e: JobEvent): void {
  const x = FIRE.x, y = e.y + FIRE.base, out = e.steps === CONFIG.jobSteps;
  const size = e.steps === 0 ? 1 : lerp(FLAME[e.steps - 1]!, FLAME[e.steps], smooth(anim(e)));
  c.fillStyle = '#d9cdb2'; c.beginPath(); c.ellipse(x, y, 38, 18, 0, 0, Math.PI * 2); c.fill();
  const stone = (i: number) => {
    const a = (i / 10) * Math.PI * 2;
    circle(c, x + Math.cos(a) * 31, y + Math.sin(a) * 11 + 2, 7, i % 2 ? '#aaa79f' : '#bcb8ae');
  };
  for (let i = 5; i < 10; i++) stone(i); // hátsó kövek
  for (const tilt of [-0.32, 0.32]) {
    c.save(); c.translate(x, y - 1); c.rotate(tilt);
    c.fillStyle = out ? '#6f5a48' : '#9a744f'; rr(c, -27, -6, 54, 12, 6); c.fill();
    circle(c, 22, 0, 4, out ? '#8b7a6a' : '#d8b98a');
    c.restore();
  }
  if (size > 0.01) {
    flame(c, x, y - 4, 56 * (0.4 + 0.6 * size), 92 * size, '#ef9a4a');
    flame(c, x, y - 3, 30 * (0.4 + 0.6 * size), 54 * size, '#f8d558');
  }
  for (let i = 0; i < 5; i++) stone(i); // első kövek
  if (!out) return;
  // Kialudt: lágy, álló füstpamacs és vízcseppek a nedves hasábokon.
  const k = smooth(anim(e));
  for (const [dx, up, r] of [[-4, 22, 9], [6, 40, 12], [-2, 62, 15]] as const) circle(c, x + dx, y - up * (0.5 + 0.5 * k), r, 'rgba(236,236,240,.75)');
  for (const [dx, dy] of [[-17, -2], [3, 3], [18, -6]] as const) circle(c, x + dx, y + dy, 3.5, '#8fb8de');
}

/** Vízív az autótól a tűzig: előbb kinyúlik, aztán a vége is beér. */
function drawWater(c: Ctx, y: number, k: number): void {
  const from = TRUCK, ctrl = { x: 430, y: y - 120 }, to = { x: FIRE.x, y: y - 6 };
  const head = smooth(Math.min(1, k / 0.45)), tail = smooth(Math.max(0, (k - 0.55) / 0.45));
  const at = (t: number) => ({
    x: lerp(lerp(from.x, ctrl.x, t), lerp(ctrl.x, to.x, t), t),
    y: lerp(lerp(from.y, ctrl.y, t), lerp(ctrl.y, to.y, t), t),
  });
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [width, color] of [[13, '#6c9bd6'], [5, '#d8ecf7']] as const) {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath();
    for (let i = 0; i <= 20; i++) { const p = at(lerp(tail, head, i / 20)); c.lineTo(p.x, p.y); }
    c.stroke();
  }
  if (head === 1) for (const [dx, dy] of [[-18, -8], [17, -10], [0, -20]] as const) circle(c, to.x + dx, to.y + dy, 5, '#6c9bd6');
  c.lineCap = 'butt';
}

// ——— busz: megálló ———

function drawPassenger(c: Ctx, x: number, y: number, i: number, scale: number = PERSON): void {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.fillStyle = P.shadow; c.beginPath(); c.ellipse(2, 22, 13, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#6d6f73'; rr(c, -8, 12, 6, 12, 3); c.fill(); rr(c, 2, 12, 6, 12, 3); c.fill();
  c.fillStyle = PEOPLE[i]!; rr(c, -11, -5, 22, 23, 9); c.fill();
  circle(c, 0, -13, 11, '#f0cfae');
  c.fillStyle = '#8a6a50'; c.beginPath(); c.arc(0, -15, 10.5, Math.PI, 0); c.fill();
  circle(c, -4, -12, 1.8, '#33302c'); circle(c, 4, -12, 1.8, '#33302c');
  c.strokeStyle = '#33302c'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, -9, 4, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
  c.restore();
}

function drawStop(c: Ctx, e: JobEvent): void {
  const y = e.y;
  c.fillStyle = '#e9e4da'; rr(c, 429, y - 30, 80, 72, 12); c.fill(); // járda
  // tábla buszpiktogrammal
  c.fillStyle = '#8b8f96'; c.fillRect(467, y - 62, 6, 20);
  c.fillStyle = P.night; rr(c, 448, y - 100, 44, 42, 9); c.fill();
  c.fillStyle = '#f2cf7e'; rr(c, 454, y - 93, 32, 23, 5); c.fill();
  c.fillStyle = P.night; for (let i = 0; i < 3; i++) c.fillRect(457 + i * 9.5, y - 89, 7, 8);
  circle(c, 461, y - 69, 4, P.panel); circle(c, 479, y - 69, 4, P.panel);
  // pad
  c.fillStyle = '#8b7355'; c.fillRect(443, y - 37, 6, 14); c.fillRect(491, y - 37, 6, 14);
  c.fillStyle = '#c3a67c'; rr(c, 438, y - 49, 64, 9, 4); c.fill(); rr(c, 438, y - 37, 64, 7, 3); c.fill();
  // A várakozók: balról (a busz felől) szállnak be sorban.
  for (let i: number = e.steps; i < PASSENGER_X.length; i++) drawPassenger(c, PASSENGER_X[i]!, y + PASSENGER_Y, i);
}

/** Az i. utas a busz ajtajához sétál, és ott eltűnik. */
function drawBoarding(c: Ctx, y: number, i: number, k: number): void {
  const walk = smooth(Math.min(1, k / 0.85)), inside = Math.max(0, (k - 0.7) / 0.3);
  const bob = Math.abs(Math.sin(walk * Math.PI * 3)) * 5;
  c.save(); c.globalAlpha = 1 - inside;
  drawPassenger(c, lerp(PASSENGER_X[i as 0 | 1 | 2], TRUCK.x - 6, walk), lerp(y + PASSENGER_Y, TRUCK.y, walk) - bob, i, PERSON * (1 - 0.3 * inside));
  c.restore();
}

// ——— kukásautó: kukák ———

/** Álló helyzetben (0,0) a kuka közepe; lid: a fedél nyílása 0..1. */
function drawBin(c: Ctx, fill: string, lid: number): void {
  const body = () => { c.beginPath(); c.moveTo(-14, -10); c.lineTo(14, -10); c.lineTo(11, 17); c.lineTo(-11, 17); c.closePath(); };
  c.fillStyle = fill; body(); c.fill();
  c.strokeStyle = 'rgba(60,60,60,.45)'; c.lineWidth = 2; c.lineJoin = 'round'; body(); c.stroke();
  for (const x of [-6, 0, 6]) { c.beginPath(); c.moveTo(x, -4); c.lineTo(x, 11); c.stroke(); }
  circle(c, -9, 18, 3.5, P.wheel); circle(c, 9, 18, 3.5, P.wheel);
  c.save(); c.translate(17, -11); c.rotate(lid * 0.9); // a billenéskor felülre kerülő szélén nyílik
  c.fillStyle = fill; rr(c, -34, -6, 34, 7, 3); c.fill(); c.stroke();
  rr(c, -22, -10, 10, 4, 2); c.fill(); c.stroke();
  c.restore();
}

function check(c: Ctx, x: number, y: number, size: number): void {
  c.save(); c.translate(x, y); c.scale(size, size);
  circle(c, 0, 0, 13, P.panel); circle(c, 0, 0, 11, '#5c9450');
  c.strokeStyle = P.panel; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-5.5, 0); c.lineTo(-1.5, 4.5); c.lineTo(6, -4); c.stroke();
  c.restore();
}

function drawBins(c: Ctx, e: JobEvent): void {
  BINS_AT.forEach((b, i) => {
    const y = e.y + b.dy, moving = i === e.steps - 1 && anim(e) < 1;
    c.fillStyle = P.shadow; c.beginPath(); c.ellipse(b.x + 2, y + 22, 20, 6, 0, 0, Math.PI * 2); c.fill();
    if (moving) return; // a billenő kukát a felső réteg rajzolja
    c.save(); c.translate(b.x, y); c.scale(BIN, BIN); drawBin(c, BINS[i]!, 0); c.restore();
    if (i < e.steps) check(c, b.x, y + 4, 1.1);
  });
}

/** Az i. kuka az autóhoz emelkedik, kiborul, majd visszaáll. */
function drawTipping(c: Ctx, y: number, i: number, k: number): void {
  const home = BINS_AT[i as 0 | 1 | 2];
  const s = smooth(Math.min(1, Math.sin(Math.PI * k) * 1.25));
  const x = lerp(home.x, TRUCK.x + 16, s), by = lerp(y + home.dy, TRUCK.y - 12, s);
  c.save(); c.translate(x, by); c.rotate(-1.9 * s); c.scale(BIN, BIN); drawBin(c, BINS[i]!, s); c.restore();
  if (s > 0.9) for (const [dx, dy, color] of [[-6, -2, '#b88f6a'], [-16, 10, '#93b98a'], [-2, 14, '#d99a8c']] as const) circle(c, TRUCK.x + dx, by + dy, 5, color);
}
