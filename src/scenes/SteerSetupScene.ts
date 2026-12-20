import type { Scene } from '../core/SceneManager';
import { learnSteerAxis, type Vec } from '../input/InputProvider';
import { LaneSteering } from '../domain/LaneSteering';
import { CONFIG } from '../config/gameConfig';
import { P } from '../render/palette';
import { rr } from '../render/shapes';
import { drawButton, hit, makeButton } from '../render/ui';
import { drawVehicle } from '../render/vehicleSprites';
import { fillBg, H, W } from './common';
import type { AppContext } from './AppContext';

export type SteerStep = 'unavailable' | 'neutral' | 'right' | 'done';

/** A „jobbra” mozdulat ekkora szögű legyen, és ennyi ideig tartsa a szülő, hogy elfogadjuk. */
const LEARN_MIN_DEG = 15, LEARN_HOLD_S = 0.6;
const angleDeg = (a: Vec, b: Vec) => {
  const na = Math.hypot(...a), nb = Math.hypot(...b);
  return Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (na * nb)))) * 180 / Math.PI;
};

/**
 * Szülői lépés: a kormány betanítása. A szülő megmutatja a semleges tartást és a „jobbra kormányzást”;
 * a játék ezt a mozdulatot használja, készüléktől és tájolástól függetlenül.
 */
export class SteerSetupScene implements Scene {
  step: SteerStep;
  readonly okButton = makeButton('play', W / 2, H - 150, 96, 320);
  readonly backButton = makeButton('back', 70, 70, 88);
  readonly againButton = makeButton('reset', W / 2 - 125, H - 150, 96, 220, 'Újra');
  readonly nextButton = makeButton('play', W / 2 + 125, H - 150, 96, 220, 'Tovább');
  private g0: Vec | null = null;
  private holdT = 0;
  private lane = 1;
  private readonly trySteering = new LaneSteering(CONFIG.sensitivityDeg.medium);

  constructor(private readonly app: AppContext) {
    this.step = app.input?.tiltInput ? 'neutral' : 'unavailable';
  }

  private get tilt() { return this.app.input?.tiltInput ?? null; }

  update(dt: number): void {
    const t = this.tilt;
    if (!t) return;
    if (this.step === 'right' && this.g0) {
      const g = t.gravity();
      if (g && angleDeg(g, this.g0) >= LEARN_MIN_DEG) this.holdT += dt; else this.holdT = 0;
      if (this.holdT >= LEARN_HOLD_S && g) {
        const axis = learnSteerAxis(this.g0, g);
        if (axis) this.finish(axis, this.g0);
      }
    } else if (this.step === 'done') {
      // kipróbálás: a kis autó a betanított kormányzással vált sávot
      const d = t.tiltDeg();
      if (d != null) this.lane = Math.max(0, Math.min(2, this.lane + this.trySteering.update(d)));
    }
  }

  private finish(axis: Vec, neutral: Vec): void {
    const s = this.app.settings.load();
    this.app.settings.save({
      ...s, steerAxis: [axis[0], axis[1], axis[2]], steerNeutral: [neutral[0], neutral[1], neutral[2]], invertTilt: false,
    });
    this.app.applySettings();
    this.trySteering.setThreshold(CONFIG.sensitivityDeg[s.sensitivity]);
    this.tilt?.calibrate();
    this.trySteering.reset();
    this.step = 'done';
    this.app.audio.play('unlock');
  }

  render(c: CanvasRenderingContext2D): void {
    fillBg(c, P.page);
    c.fillStyle = P.ink; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = '600 30px system-ui, sans-serif'; c.fillText('Kormány beállítása', 130, 70);
    drawButton(c, this.backButton, P.blue);
    const text = (lines: string[], y = 200) => {
      c.font = '500 24px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = P.ink;
      lines.forEach((l, i) => c.fillText(l, W / 2, y + i * 36));
    };
    // tablet-ikon a kért mozdulattal
    const tablet = (angle: number) => {
      c.save(); c.translate(W / 2, 520); c.rotate(angle);
      c.fillStyle = P.lock; rr(c, -90, -140, 180, 280, 24); c.fill();
      c.fillStyle = P.panel; rr(c, -74, -120, 148, 240, 14); c.fill();
      drawVehicle(c, 'car', 0, 0, 1.2);
      c.restore();
    };
    switch (this.step) {
      case 'unavailable':
        text(['A mozgásérzékelő nem elérhető', '(nincs engedély vagy nincs érzékelő).', '', 'A játék a képernyő bal / jobb felének', 'érintésével irányítható.']);
        drawButton(c, this.okButton, P.green);
        break;
      case 'neutral':
        text(['Tartsd a tabletet úgy,', 'ahogy a gyerek fogja játék közben,', 'majd koppints a gombra.']);
        tablet(0);
        drawButton(c, { ...this.okButton, label: 'Így tartom', icon: 'none' }, P.green);
        break;
      case 'right': {
        text(['Most fordítsd JOBBRA,', 'ahogy egy kormányt,', 'és tartsd így egy pillanatig.']);
        tablet(0.35);
        const k = Math.min(1, this.holdT / LEARN_HOLD_S);
        c.strokeStyle = P.green; c.lineWidth = 10; c.lineCap = 'round';
        c.beginPath(); c.arc(W / 2, 520, 190, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke();
        break;
      }
      case 'done': {
        text(['Kész! Próbáld ki:', 'jobbra fordítva jobbra, balra fordítva', 'balra kell lépnie az autónak.']);
        const x0 = W / 2 - 150;
        c.fillStyle = P.road; rr(c, x0, 380, 300, 300, 20); c.fill();
        c.strokeStyle = P.lane; c.lineWidth = 4; c.setLineDash([20, 18]);
        for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(x0 + i * 100, 390); c.lineTo(x0 + i * 100, 670); c.stroke(); }
        c.setLineDash([]);
        drawVehicle(c, 'car', x0 + 50 + this.lane * 100, 530, 1.4);
        drawButton(c, this.againButton, P.lock);
        drawButton(c, this.nextButton, P.green);
        break;
      }
    }
  }

  onPointer(x: number, y: number, type: 'down' | 'up'): void {
    if (type !== 'down') return;
    if (hit(this.backButton, x, y)) { this.app.nav.garage(); return; }
    switch (this.step) {
      case 'unavailable': if (hit(this.okButton, x, y)) this.app.nav.garage(); break;
      case 'neutral':
        if (hit(this.okButton, x, y) && this.tilt?.gravity()) { this.g0 = this.tilt.gravity(); this.holdT = 0; this.step = 'right'; this.app.audio.play('tap'); }
        break;
      case 'done':
        if (hit(this.nextButton, x, y)) this.app.nav.garage();
        else if (hit(this.againButton, x, y)) { this.step = 'neutral'; this.g0 = null; }
        break;
      default: break;
    }
  }
}
