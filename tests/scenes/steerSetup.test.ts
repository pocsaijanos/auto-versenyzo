import { describe, it, expect } from 'vitest';
import { createApp } from '../../src/scenes/AppContext';
import { SteerSetupScene } from '../../src/scenes/SteerSetupScene';
import { GarageScene } from '../../src/scenes/GarageScene';
import { StartScene } from '../../src/scenes/StartScene';
import { SettingsScene } from '../../src/scenes/SettingsScene';
import { ProgressStore } from '../../src/services/ProgressStore';
import { SettingsStore } from '../../src/services/SettingsStore';
import { AudioService } from '../../src/services/AudioService';
import { CompositeInput, TiltInput } from '../../src/input/InputProvider';
import { MemStorage } from '../helpers/MemStorage';

const D = Math.PI / 180, G = 9.81;
type V = [number, number, number];
const tilted = (rollDeg: number, pitch = 50): V => {
  // forgatás a képernyő normálisa (z) körül egy hátradöntött tableten – „kormány”
  const n: V = [0, -G * Math.sin(pitch * D), G * Math.cos(pitch * D)];
  const c = Math.cos(rollDeg * D), s = Math.sin(rollDeg * D);
  return [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]];
};
const send = (g: V) => window.dispatchEvent(Object.assign(new Event('devicemotion'), { accelerationIncludingGravity: { x: g[0], y: g[1], z: g[2] } }));

function harness(withTilt: boolean) {
  let now = 10_000;
  const storage = new MemStorage();
  const app = createApp({
    now: () => now, progress: new ProgressStore(storage), settings: new SettingsStore(storage), audio: new AudioService(() => null),
    wakeLock: { acquire: async () => {}, release: async () => {} },
    makeInput: async () => {
      const tilt = withTilt ? new TiltInput(window, app.steering) : null;
      const input = new CompositeInput(tilt ? [tilt] : []); input.start();
      return { input, tiltInput: tilt };
    },
    seed: () => 1,
  });
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) { now += 1000 / 30; app.scenes.current!.update(1 / 30); } };
  const tap = (b: { x: number; y: number; w: number; h: number }) => {
    now += 500;
    app.scenes.current!.onPointer!(b.x + b.w / 2, b.y + b.h / 2, 'down'); app.scenes.current!.onPointer!(b.x + b.w / 2, b.y + b.h / 2, 'up');
  };
  return { app, run, tap, advance: (ms: number) => { now += ms; } };
}
const flush = () => new Promise(r => setTimeout(r, 0));

describe('steer setup', () => {
  it('after Start, goes to steer setup when tilt is available and no axis is learned yet', async () => {
    const h = harness(true);
    h.app.nav.start(); h.tap((h.app.scenes.current as StartScene).playButton); await flush();
    expect(h.app.scenes.current).toBeInstanceOf(SteerSetupScene);
    h.app.input?.input.stop();
  });

  it('after Start, goes straight to the garage once an axis is learned', async () => {
    const h = harness(true);
    h.app.settings.save({ ...h.app.settings.load(), steerAxis: [1, 0, 0] });
    h.app.nav.start(); h.tap((h.app.scenes.current as StartScene).playButton); await flush();
    expect(h.app.scenes.current).toBeInstanceOf(GarageScene);
    h.app.input?.input.stop();
  });

  it('learns the demonstrated right turn and saves it; afterwards that turn steers right', async () => {
    const h = harness(true);
    h.app.input = await h.app['makeInput']();
    h.app.nav.steerSetup();
    const sc = h.app.scenes.current as SteerSetupScene;
    expect(sc.step).toBe('neutral');
    send(tilted(0)); h.tap(sc.okButton);
    expect(sc.step).toBe('right');
    send(tilted(20)); h.run(0.3);
    expect(sc.step).toBe('right'); // még tartani kell
    h.run(0.6);
    expect(sc.step).toBe('done');
    expect(h.app.settings.load().steerAxis).not.toBeNull();
    expect(h.app.settings.load().steerNeutral).toHaveLength(3);
    send(tilted(0)); h.app.input!.input.calibrate();
    send(tilted(20)); expect(h.app.input!.input.poll()).toBe(1);
    for (let i = 0; i < 20; i++) { send(tilted(0)); h.app.input!.input.poll(); } // pihenő középen
    send(tilted(-20)); expect(h.app.input!.input.poll()).toBe(-1);
    h.app.input!.input.stop();
  });

  it('learns whatever clear movement the parent demonstrates (even a forward/back tilt)', async () => {
    const h = harness(true);
    h.app.input = await h.app['makeInput']();
    h.app.nav.steerSetup();
    const sc = h.app.scenes.current as SteerSetupScene;
    send(tilted(0)); h.tap(sc.okButton);
    send(tilted(0, 75)); h.run(1.5); // a szülő mutatja meg, mi számít „jobbra”
    expect(sc.step).toBe('done');
    h.app.input!.input.stop();
  });

  it('without tilt shows the unavailable step and continues to the garage', () => {
    const h = harness(false);
    h.app.nav.steerSetup();
    const sc = h.app.scenes.current as SteerSetupScene;
    expect(sc.step).toBe('unavailable');
    h.tap(sc.okButton);
    expect(h.app.scenes.current).toBeInstanceOf(GarageScene);
  });

  it('settings has a steer setup button', () => {
    const h = harness(false);
    h.app.nav.settings(); h.advance(500);
    const s = h.app.scenes.current as SettingsScene;
    h.tap(s.buttons.find(b => b.id === 'steer')!.b);
    expect(h.app.scenes.current).toBeInstanceOf(SteerSetupScene);
  });
});
