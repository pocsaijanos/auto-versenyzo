import type { Scene } from '../core/SceneManager';
import { RideSession, type RideEvent } from '../domain/RideSession';
import { MissionRunner } from '../domain/missions';
import { createRng } from '../domain/rng';
import { drawMissionPanel, MissionHud } from '../render/missionPanel';
import { destinationFor } from '../domain/destinations';
import { P } from '../render/palette';
import { RideRenderer } from '../render/RideRenderer';
import { surgeOffset } from '../render/speedFx';
import { drawButton, hit, makeButton } from '../render/ui';
import { H, W } from './common';
import type { AppContext } from './AppContext';
import type { CountSound, SoundName } from '../services/AudioService';

const SHAKE_S = 0.3, SHAKE_PX = 3;
/** Két dudálás között legalább ennyi idő telik el (sok koppintás se legyen zajos). */
export const HORN_COOLDOWN_S = 0.6;

/** Ütközés utáni, lecsengő vízszintes rázkódás (px); ütközésen kívül pontosan 0. */
export function shakeOffset(sinceBumpS: number): number {
  if (!(sinceBumpS >= 0 && sinceBumpS < SHAKE_S)) return 0;
  return SHAKE_PX * (1 - sinceBumpS / SHAKE_S) * Math.sin(sinceBumpS * 40);
}

/** Menet-esemény → lejátszandó hangok. A csillag „csilingel” és egy emelkedő „suhanással” jelzi a gyorsulást. */
export function soundsFor(e: RideEvent): SoundName[] {
  switch (e.type) {
    case 'star': return ['chime', 'boost'];
    case 'bump': return ['bump'];
    case 'item': return e.result === 'match' ? [`count${e.have}` as CountSound] : ['tap'];
    case 'missionDone': return ['missionDone'];
    case 'arrived': return []; // az érkezés jelenete szólaltatja meg a saját hangját
    case 'reward': return ['chime'];
    case 'cue': return e.cue === 'go' ? ['boost'] : ['tap'];
  }
}

export class RideScene implements Scene {
  readonly session: RideSession;
  readonly resumeButton = makeButton('play', W / 2, H / 2, 160);
  /** Dudagomb a bal alsó sarokban, az úton kívül (hüvelykujjal elérhető, nem takarja a forgalmat). */
  readonly hornButton = makeButton('horn', 56, H - 110, 100);
  private readonly renderer = new RideRenderer();
  private paused = false;
  private shakeT = Infinity;
  private surgeT = Infinity;
  private hornT = Infinity;
  private done = false;
  private readonly hud: MissionHud;

  constructor(private readonly app: AppContext) {
    const s = app.settings.load(), p = app.progress.load();
    const seed = app.seed();
    this.session = new RideSession({
      durationS: s.rideSeconds, seed, vehicle: p.selected, destination: destinationFor(p.ridesCompleted),
      // Saját véletlenforrás, hogy a küldetés sorsolása ne tolja el a forgalomét.
      missions: new MissionRunner(createRng((seed ^ 0x5bd1e995) >>> 0), p.mission),
    });
    this.hud = new MissionHud(this.session.missions!.current);
  }

  enter(): void {
    this.app.applySettings();
    this.app.input?.clear();
    this.app.audio.startMusic();
  }

  exit(): void { this.app.audio.stopMusic(); }

  onPause(): void { this.paused = true; }

  update(dt: number): void {
    if (this.paused || this.done) return;
    const intent = this.app.input?.poll() ?? 0;
    this.session.steer(intent);
    this.shakeT += dt; this.surgeT += dt; this.hornT += dt;
    const events = this.session.update(dt);
    this.hud.update(dt, this.session.missions!.current);
    for (const e of events) {
      for (const n of soundsFor(e)) this.app.audio.play(n);
      if (e.type === 'star') this.surgeT = 0;
      else if (e.type === 'bump') this.shakeT = 0;
      else if (e.type === 'missionDone') this.app.progress.save({ ...this.app.progress.load(), mission: this.session.missions!.skill });
      else if (e.type === 'arrived') { this.done = true; this.app.nav.arrival({ stars: e.stars, destination: this.session.destination }); return; }
    }
  }

  render(c: CanvasRenderingContext2D): void {
    this.renderer.render(c, this.session, shakeOffset(this.shakeT), surgeOffset(this.surgeT), this.hornT);
    const { mission, introT, alpha, popT } = this.hud;
    if (mission) drawMissionPanel(c, mission, introT, alpha, popT);
    drawButton(c, this.hornButton, P.blue);
    if (this.paused) {
      c.fillStyle = 'rgba(244,239,230,.7)'; c.fillRect(0, 0, W, H);
      drawButton(c, this.resumeButton, P.green);
    }
  }

  onPointer(x: number, y: number, type: 'down' | 'up'): void {
    if (type !== 'down') return;
    if (!this.paused) {
      if (hit(this.hornButton, x, y)) {
        if (this.hornT >= HORN_COOLDOWN_S) { this.hornT = 0; this.app.audio.play('horn'); this.session.honk(); }
      } else {
        this.session.steer(x < W / 2 ? -1 : 1); // érintéses sávváltás: bal/jobb képernyőfél
      }
      return;
    }
    if (!hit(this.resumeButton, x, y)) return;
    this.paused = false;
    this.app.input?.clear();
    void this.app.wakeLock.acquire();
  }
}
