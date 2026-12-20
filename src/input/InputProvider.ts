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

export class TiltInput implements InputProvider {
  private grav: number | null = null;
  private gamma: number | null = null;
  private zero = 0;
  private sign = 1;

  constructor(private readonly win: Window, private readonly steering: LaneSteering) {}

  get hasData(): boolean { return this.grav != null || this.gamma != null; }

  setInvert(invert: boolean): void { this.sign = invert ? -1 : 1; }

  private readonly onMotion = (e: Event) => {
    const g = (e as DeviceMotionEvent).accelerationIncludingGravity as Vec3 | null;
    if (!g || g.x == null || g.y == null || g.z == null) return;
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
  }

  calibrate(): void { this.zero = this.raw() ?? 0; this.steering.reset(); }

  poll(): SteerIntent {
    const r = this.raw();
    return r == null ? 0 : this.steering.update((r - this.zero) * this.sign);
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
  const parts: InputProvider[] = [new TouchInput(canvas), new KeyboardInput(win)];
  if (tiltInput) parts.unshift(tiltInput);
  const input = new CompositeInput(parts);
  input.start();
  return { input, tilt: tiltInput != null, tiltInput };
}
