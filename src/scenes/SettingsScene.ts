import { CONFIG } from '../config/gameConfig';
import type { Scene } from '../core/SceneManager';
import { P } from '../render/palette';
import { drawButton, hit, makeButton, type Button } from '../render/ui';
import type { Settings } from '../services/SettingsStore';
import { fillBg, W } from './common';
import type { AppContext } from './AppContext';

type Item = { id: string; b: Button; active: (s: Settings) => boolean; apply: (s: Settings) => Settings; go?: () => void };

/** Három egyforma oszlop középpontja (150 széles gombok, 20 px térköz). */
const col = (i: number) => W / 2 + (i - 1) * 170;

/** Szülői beállítások (csak 2 mp-es nyomással érhető el; itt lehet szöveg). */
export class SettingsScene implements Scene {
  readonly buttons: Item[];
  readonly back = makeButton('back', 70, 70, 88);
  private readonly resetButton = makeButton('reset', W / 2, 840, 88, 300, 'Haladás törlése');
  private resetDownAt: number | null = null;
  private resetDone = false;

  constructor(private readonly app: AppContext) {
    const row = (y: number) => y;
    this.buttons = [
      { id: 'sound', b: makeButton('sound', W / 2, row(200), 84, 300, 'Hangok'), active: s => s.sound, apply: s => ({ ...s, sound: !s.sound }) },
      { id: 'music', b: makeButton('music', W / 2, row(300), 84, 300, 'Zene'), active: s => s.music, apply: s => ({ ...s, music: !s.music }) },
      ...CONFIG.rideDurationsS.map((sec, i): Item => ({
        id: `ride-${sec}`, b: makeButton('none', col(i), row(440), 84, 150, `${sec / 60} perc`),
        active: s => s.rideSeconds === sec, apply: s => ({ ...s, rideSeconds: sec }),
      })),
      ...(['low', 'medium', 'high'] as const).map((k, i): Item => ({
        id: `sens-${k}`, b: makeButton('none', col(i), row(580), 84, 150, { low: 'Kevés', medium: 'Közepes', high: 'Érzékeny' }[k]),
        active: s => s.sensitivity === k, apply: s => ({ ...s, sensitivity: k }),
      })),
      { id: 'steer', b: makeButton('swap', W / 2, row(700), 84, 360, 'Kormány beállítása'), active: s => s.steerAxis != null, apply: s => s, go: () => this.app.nav.steerSetup() },
    ];
  }

  update(): void {
    if (this.resetDownAt != null && this.app.now() - this.resetDownAt >= CONFIG.longPressMs) {
      this.resetDownAt = null; this.resetDone = true;
      this.app.progress.reset();
      this.app.audio.play('tap');
    }
  }

  render(c: CanvasRenderingContext2D): void {
    const s = this.app.settings.load();
    fillBg(c, P.page);
    c.fillStyle = P.ink; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = '600 30px system-ui, sans-serif'; c.fillText('Szülői beállítások', 130, 70);
    c.font = '500 20px system-ui, sans-serif';
    c.fillText('Menet hossza', 40, 382); c.fillText('Döntés érzékenysége', 40, 522);
    for (const it of this.buttons) drawButton(c, it.b, it.active(s) ? P.green : P.lock);
    drawButton(c, this.back, P.blue);
    drawButton(c, this.resetButton, this.resetDone ? P.lock : P.red);
    if (this.resetDownAt != null) {
      const k = Math.min(1, (this.app.now() - this.resetDownAt) / CONFIG.longPressMs);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(this.resetButton.x, this.resetButton.y, this.resetButton.w * k, this.resetButton.h);
    }
    c.font = '400 16px system-ui, sans-serif'; c.fillStyle = P.ink; c.textAlign = 'center';
    c.fillText('A törléshez tartsd nyomva 2 másodpercig.', W / 2, 905);
  }

  onPointer(x: number, y: number, type: 'down' | 'up'): void {
    if (type === 'up') { this.resetDownAt = null; return; }
    if (hit(this.back, x, y)) { this.app.nav.garage(); return; }
    if (hit(this.resetButton, x, y)) { this.resetDownAt = this.app.now(); return; }
    const it = this.buttons.find(i => hit(i.b, x, y));
    if (!it) return;
    if (it.go) { it.go(); return; }
    this.app.settings.save(it.apply(this.app.settings.load()));
    this.app.applySettings();
    this.app.audio.play('tap');
  }
}
