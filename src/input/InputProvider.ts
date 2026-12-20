import { CONFIG } from '../config/gameConfig';
import type { LaneSteering, SteerIntent } from '../domain/LaneSteering';

export interface InputProvider {
  start(): void;
  stop(): void;
  /** Az utolsó lekérdezés óta keletkezett sávváltási szándék (egyszer adja vissza). */
  poll(): SteerIntent;
  /** Nullpont beállítása / függő szándék törlése (minden menet elején). */
  calibrate(): void;
}

type Vec3 = { x: number | null; y: number | null; z: number | null };
const RAD = 180 / Math.PI;

export function screenAngle(win: Window): number {
  const a = win.screen?.orientation?.angle;
  if (typeof a === 'number') return a;
  const legacy = (win as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' ? (legacy + 360) % 360 : 0;
}

/**
 * Dőlésszög a gravitáció képernyő-vízszintes összetevőjéből. Lapos és közel függőleges
 * tartásnál is stabil (szemben a gammával, ami függőleges közelében ugrál).
 */
export function gravityTiltDeg(g: { x: number; y: number; z: number }, angle: number): number {
  const n = Math.hypot(g.x, g.y, g.z) || 1;
  const a = ((angle % 360) + 360) % 360;
  const sx = a === 90 ? -g.y : a === 270 ? g.y : a === 180 ? -g.x : g.x;
  return Math.asin(Math.max(-1, Math.min(1, sx / n))) * RAD;
}

export function gammaTiltDeg(e: { beta: number; gamma: number }, angle: number): number {
  const a = ((angle % 360) + 360) % 360;
  return a === 90 ? e.beta : a === 270 ? -e.beta : a === 180 ? -e.gamma : e.gamma;
}

export type Vec = readonly [number, number, number];

const norm = (v: Vec): Vec => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Kormány betanítása: a szülő megmutatja a semleges tartást (g0) és a „jobbra kormányzást” (g1).
 * Az eredmény a gravitáció elmozdulásának iránya (a semlegesre merőlegesen, egységvektor), készülék-koordinátában.
 * Így a tengely és az előjel készüléktől, tájolástól és tartási módtól függetlenül helyes. Túl kicsi mozdulatra null.
 */
export function learnSteerAxis(g0: Vec, g1: Vec): Vec | null {
  const a = norm(g0), b = norm(g1);
  const d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const k = dot(d, a);
  const p: Vec = [d[0] - k * a[0], d[1] - k * a[1], d[2] - k * a[2]];
  return Math.hypot(...p) < Math.sin(5 * Math.PI / 180) ? null : norm(p);
}

/** A betanított irányba eső dőlés fokban (+ = jobbra), a semleges tartáshoz (g0) képest. */
export function learnedTiltDeg(g: Vec, g0: Vec, axis: Vec): number {
  const n0 = norm(g0), k = dot(axis, n0);
  const u = norm([axis[0] - k * n0[0], axis[1] - k * n0[1], axis[2] - k * n0[2]]);
  return Math.asin(Math.max(-1, Math.min(1, dot(norm(g), u)))) * RAD;
}

export class TiltInput implements InputProvider {
  private grav: number | null = null;
  private gamma: number | null = null;
  private gvec: Vec | null = null;
  private zero = 0;
  private zeroVec: Vec | null = null;
  private axis: Vec | null = null;
  private learnedNeutral: Vec | null = null;
  private sign = 1;

  constructor(private readonly win: Window, private readonly steering: LaneSteering) {}

  get hasData(): boolean { return this.grav != null || this.gamma != null; }

  setInvert(invert: boolean): void { this.sign = invert ? -1 : 1; }

  /**
   * Betanított kormánytengely és semleges tartás (null: a képernyő vízszintes tengelye alapján mér).
   * A semleges tartás lesz a viszonyítási alap, nem a menet indításának pillanata.
   */
  setSteerAxis(axis: Vec | null, neutral: Vec | null = null): void {
    this.axis = axis;
    this.learnedNeutral = neutral ? norm(neutral) : null;
    if (this.learnedNeutral) this.zeroVec = this.learnedNeutral;
  }

  /** Az utolsó gravitációs minta (készülék-koordinátában), a betanításhoz. */
  gravity(): Vec | null { return this.gvec; }

  private readonly onMotion = (e: Event) => {
    const g = (e as DeviceMotionEvent).accelerationIncludingGravity as Vec3 | null;
    if (!g || g.x == null || g.y == null || g.z == null) return;
    this.gvec = [g.x, g.y, g.z];
    this.grav = gravityTiltDeg({ x: g.x, y: g.y, z: g.z }, screenAngle(this.win));
  };

  private readonly onOrientation = (e: Event) => {
    const o = e as DeviceOrientationEvent;
    if (o.beta == null || o.gamma == null) return;
    this.gamma = gammaTiltDeg({ beta: o.beta, gamma: o.gamma }, screenAngle(this.win));
  };

  private raw(): number | null { return this.grav ?? this.gamma; }

  start(): void {
    this.win.addEventListener('devicemotion', this.onMotion);
    this.win.addEventListener('deviceorientation', this.onOrientation);
  }

  stop(): void {
    this.win.removeEventListener('devicemotion', this.onMotion);
    this.win.removeEventListener('deviceorientation', this.onOrientation);
    this.grav = this.gamma = null;
    this.gvec = null;
  }

  calibrate(): void {
    this.zero = this.raw() ?? 0;
    this.zeroVec = this.learnedNeutral ?? (this.gvec ? norm(this.gvec) : null);
    this.steering.reset();
  }

  /** Kalibrált dőlés fokban (+ = jobbra), vagy null ha még nincs adat. */
  tiltDeg(): number | null {
    if (this.axis && this.gvec) return learnedTiltDeg(this.gvec, this.zeroVec ?? this.gvec, this.axis) * this.sign;
    const r = this.raw();
    return r == null ? null : (r - this.zero) * this.sign;
  }

  poll(): SteerIntent {
    const t = this.tiltDeg();
    if (t == null) return 0;
    this.followNeutral(t);
    return this.steering.update(t);
  }

  /** Amíg nincs kormányzás (holtsávon belül), a semleges tartás lassan követi a testtartás változását. */
  private followNeutral(t: number): void {
    if (!this.axis || !this.gvec || !this.zeroVec || Math.abs(t) >= this.steering.deadzoneDeg) return;
    const g = norm(this.gvec), z = this.zeroVec, a = CONFIG.neutralFollow;
    this.zeroVec = norm([z[0] + (g[0] - z[0]) * a, z[1] + (g[1] - z[1]) * a, z[2] + (g[2] - z[2]) * a]);
  }
}

abstract class QueuedInput implements InputProvider {
  protected pending: SteerIntent = 0;
  abstract start(): void;
  abstract stop(): void;
  calibrate(): void { this.pending = 0; }
  poll(): SteerIntent { const p = this.pending; this.pending = 0; return p; }
}

/** Érintés a vászon bal/jobb felén → egy sáv balra/jobbra. */
export class TouchInput extends QueuedInput {
  constructor(private readonly el: HTMLElement) { super(); }
  private readonly onDown = (e: Event) => {
    const p = e as PointerEvent, r = this.el.getBoundingClientRect();
    this.pending = p.clientX - r.left < r.width / 2 ? -1 : 1;
  };
  start(): void { this.el.addEventListener('pointerdown', this.onDown); }
  stop(): void { this.el.removeEventListener('pointerdown', this.onDown); }
}

/** ←/→ (asztali fejlesztéshez). */
export class KeyboardInput extends QueuedInput {
  constructor(private readonly win: Window) { super(); }
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') this.pending = -1;
    else if (e.key === 'ArrowRight') this.pending = 1;
  };
  start(): void { this.win.addEventListener('keydown', this.onKey); }
  stop(): void { this.win.removeEventListener('keydown', this.onKey); }
}

export class CompositeInput implements InputProvider {
  constructor(readonly parts: readonly InputProvider[]) {}
  start(): void { this.parts.forEach(p => p.start()); }
  stop(): void { this.parts.forEach(p => p.stop()); }
  calibrate(): void { this.parts.forEach(p => p.calibrate()); }
  poll(): SteerIntent {
    let out: SteerIntent = 0;
    for (const p of this.parts) { const i = p.poll(); if (out === 0) out = i; } // mindet lekérdezzük, hogy ne maradjon függő szándék
    return out;
  }
}

export type TiltPermission = 'granted' | 'denied' | 'unsupported';

type PermissionCapable = { requestPermission?: () => Promise<PermissionState | 'granted' | 'denied'> };

/** Felhasználói gesztusból (gombnyomás) kell hívni: iOS csak így kérdezi meg az engedélyt. */
export async function requestTiltPermission(win: Window): Promise<TiltPermission> {
  const w = win as unknown as { DeviceMotionEvent?: PermissionCapable; DeviceOrientationEvent?: PermissionCapable };
  if (!w.DeviceMotionEvent && !w.DeviceOrientationEvent) return 'unsupported';
  try {
    const results = await Promise.all([w.DeviceMotionEvent, w.DeviceOrientationEvent]
      .filter((c): c is PermissionCapable => !!c && typeof c.requestPermission === 'function')
      .map(c => c.requestPermission!()));
    return results.some(r => r === 'granted') || results.length === 0 ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}


/**
 * Összerakja a bemenetet. Érintés és billentyűzet mindig működik; döntés csak engedéllyel.
 * Ha az engedélyt megtagadják vagy nincs szenzor, a játék érintéssel ugyanúgy játszható.
 */
export async function createInput(
  win: Window, canvas: HTMLElement, steering: LaneSteering,
  askPermission: (w: Window) => Promise<TiltPermission> = requestTiltPermission,
): Promise<{ input: CompositeInput; tilt: boolean; tiltInput: TiltInput | null }> {
  const perm = await askPermission(win);
  const tiltInput = perm === 'granted' ? new TiltInput(win, steering) : null;
  // Döntéses irányításnál az érintés nem kormányoz: menet közben a koppintás dudál.
  const parts: InputProvider[] = tiltInput ? [tiltInput, new KeyboardInput(win)] : [new TouchInput(canvas), new KeyboardInput(win)];
  const input = new CompositeInput(parts);
  input.start();
  return { input, tilt: tiltInput != null, tiltInput };
}
