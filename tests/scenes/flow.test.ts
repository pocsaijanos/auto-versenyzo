import { describe, it, expect } from 'vitest';
import { createApp, type AppContext } from '../../src/scenes/AppContext';
import { StartScene } from '../../src/scenes/StartScene';
import { GarageScene, GARAGE_LAYOUT } from '../../src/scenes/GarageScene';
import { RideScene } from '../../src/scenes/RideScene';
import { ArrivalScene } from '../../src/scenes/ArrivalScene';
import { RestScene } from '../../src/scenes/RestScene';
import { SettingsScene } from '../../src/scenes/SettingsScene';
import { ProgressStore } from '../../src/services/ProgressStore';
import { SettingsStore } from '../../src/services/SettingsStore';
import { AudioService } from '../../src/services/AudioService';
import type { InputProvider } from '../../src/input/InputProvider';
import type { SteerIntent } from '../../src/domain/LaneSteering';
import { MemStorage } from '../helpers/MemStorage';
import { CONFIG } from '../../src/config/gameConfig';

function harness(initialStars = 0) {
  let now = 10_000;
  const storage = new MemStorage();
  const calls: string[] = [];
  const fakeInput: InputProvider & { next: SteerIntent } = {
    next: 0, start() {}, stop() {}, calibrate() { calls.push('calibrate'); },
    poll() { const n = this.next; this.next = 0; return n; },
  };
  const audio = new AudioService(() => null);
  const origUnlock = audio.unlock.bind(audio);
  audio.unlock = async () => { calls.push('unlock'); await origUnlock(); };
  const app: AppContext = createApp({
    now: () => now,
    progress: new ProgressStore(storage),
    settings: new SettingsStore(storage),
    audio,
    wakeLock: { acquire: async () => { calls.push('wake'); }, release: async () => {} },
    makeInput: async () => { calls.push('makeInput'); return { input: fakeInput, tiltInput: null }; },
    seed: () => 7,
  });
  if (initialStars) app.progress.save({ version: 1, totalStars: initialStars, selected: 'car', ridesCompleted: 0 });
  const advance = (ms: number) => { now += ms; };
  /** Jelenet frissítése valós lépésekben. */
  const run = (seconds: number) => {
    const n = Math.round(seconds * 30);
    for (let i = 0; i < n; i++) { now += 1000 / 30; app.scenes.current!.update(1 / 30); }
  };
  const tap = (x: number, y: number) => {
    if (!app.scenes.acceptsInput()) return;
    app.scenes.current!.onPointer?.(x, y, 'down'); app.scenes.current!.onPointer?.(x, y, 'up');
  };
  return { app, calls, fakeInput, advance, run, tap, storage };
}
const center = (b: { x: number; y: number; w: number; h: number }) => [b.x + b.w / 2, b.y + b.h / 2] as const;
const flush = () => new Promise(r => setTimeout(r, 0));

describe('game flow', () => {
  it('Start tap unlocks audio, creates input, keeps screen awake, then shows the garage', async () => {
    const h = harness();
    h.app.nav.start();
    h.advance(500);
    h.tap(...center((h.app.scenes.current as StartScene).playButton));
    await flush();
    expect(h.calls).toEqual(expect.arrayContaining(['unlock', 'makeInput', 'wake']));
    expect(h.app.scenes.current).toBeInstanceOf(GarageScene);
  });

  it('Start reacts on pointer up (iOS only treats touchend/pointerup as a user gesture)', async () => {
    const h = harness();
    h.app.nav.start(); h.advance(500);
    const [x, y] = center((h.app.scenes.current as StartScene).playButton);
    h.app.scenes.current!.onPointer!(x, y, 'down');
    await flush();
    expect(h.calls).not.toContain('makeInput');
    h.app.scenes.current!.onPointer!(x, y, 'up');
    await flush();
    expect(h.calls).toContain('makeInput');
  });

  it('tapping a locked card does not change the selection; an unlocked one does', () => {
    const h = harness(5); // car + fire unlocked
    h.app.nav.garage(); h.advance(500);
    h.tap(...center(GARAGE_LAYOUT.cards[2]!)); // bus: locked
    expect(h.app.progress.load().selected).toBe('car');
    h.tap(...center(GARAGE_LAYOUT.cards[1]!)); // fire: unlocked
    expect(h.app.progress.load().selected).toBe('fire');
  });

  it('gear opens settings only after a 2 s hold', () => {
    const h = harness();
    h.app.nav.garage(); h.advance(500);
    const [gx, gy] = center(GARAGE_LAYOUT.gear);
    h.app.scenes.current!.onPointer!(gx, gy, 'down'); h.run(0.5); h.app.scenes.current!.onPointer!(gx, gy, 'up');
    expect(h.app.scenes.current).toBeInstanceOf(GarageScene);
    h.app.scenes.current!.onPointer!(gx, gy, 'down'); h.run(2.1);
    expect(h.app.scenes.current).toBeInstanceOf(SettingsScene);
  });

  it('a short tap on the gear does nothing', () => {
    const h = harness();
    h.app.nav.garage(); h.advance(500);
    h.tap(...center(GARAGE_LAYOUT.gear)); h.run(0.1);
    expect(h.app.scenes.current).toBeInstanceOf(GarageScene);
  });

  it('a full ride ends in Arrival and saves the stars and the ride count', () => {
    const h = harness();
    h.app.settings.save({ ...h.app.settings.load(), rideSeconds: 120 });
    h.app.input = { input: h.fakeInput, tiltInput: null };
    h.app.nav.ride();
    expect(h.calls).toContain('calibrate');
    h.run(150);
    expect(h.app.scenes.current).toBeInstanceOf(ArrivalScene);
    const p = h.app.progress.load();
    expect(p.ridesCompleted).toBe(1);
    expect(p.totalStars).toBe((h.app.scenes.current as ArrivalScene).result.stars);
  });

  it('Rest comes after the third ride of the session', () => {
    const h = harness();
    h.app.input = { input: h.fakeInput, tiltInput: null };
    for (let i = 1; i <= 3; i++) {
      h.app.nav.arrival({ stars: 3 });
      h.run(12);
      if (i < 3) expect(h.app.scenes.current).toBeInstanceOf(ArrivalScene);
    }
    expect(h.app.scenes.current).toBeInstanceOf(RestScene);
  });

  it('Arrival reports a newly unlocked vehicle', () => {
    const h = harness(3);
    h.app.nav.arrival({ stars: 4 });
    expect((h.app.scenes.current as ArrivalScene).newVehicle).toBe('fire');
  });

  it('taps within 400 ms after a scene change are ignored', () => {
    const h = harness();
    h.app.nav.garage();
    h.advance(100);
    h.tap(...center(GARAGE_LAYOUT.play));
    expect(h.app.scenes.current).toBeInstanceOf(GarageScene);
    h.advance(400);
    h.app.input = { input: h.fakeInput, tiltInput: null };
    h.tap(...center(GARAGE_LAYOUT.play));
    expect(h.app.scenes.current).toBeInstanceOf(RideScene);
  });

  it('ride pauses on onPause and resumes with the play button', () => {
    const h = harness();
    h.app.input = { input: h.fakeInput, tiltInput: null };
    h.app.nav.ride(); h.advance(500);
    const ride = h.app.scenes.current as RideScene;
    h.run(1); const t = ride.session.elapsedS;
    ride.onPause(); h.run(2);
    expect(ride.session.elapsedS).toBe(t);
    h.tap(...center(ride.resumeButton));
    h.run(1);
    expect(ride.session.elapsedS).toBeGreaterThan(t);
  });

  it('settings changes are saved', () => {
    const h = harness();
    h.app.nav.settings(); h.advance(500);
    const s = h.app.scenes.current as SettingsScene;
    h.tap(...center(s.buttons.find(b => b.id === 'sound')!.b));
    h.tap(...center(s.buttons.find(b => b.id === 'ride-120')!.b));
    h.tap(...center(s.buttons.find(b => b.id === 'sens-high')!.b));
    expect(h.app.settings.load()).toMatchObject({ sound: false, rideSeconds: 120, sensitivity: 'high' });
  });

  it('ride uses the sensitivity from settings', () => {
    const h = harness();
    h.app.settings.save({ ...h.app.settings.load(), sensitivity: 'low' });
    h.app.input = { input: h.fakeInput, tiltInput: null };
    h.app.nav.ride();
    expect(h.app.steering.update(CONFIG.sensitivityDeg.medium)).toBe(0);
    expect(h.app.steering.update(CONFIG.sensitivityDeg.low)).toBe(1);
  });
});
