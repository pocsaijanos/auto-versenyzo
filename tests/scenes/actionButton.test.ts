import { describe, it, expect } from 'vitest';
import { createApp } from '../../src/scenes/AppContext';
import { RideScene, soundsFor } from '../../src/scenes/RideScene';
import { ProgressStore } from '../../src/services/ProgressStore';
import { SettingsStore } from '../../src/services/SettingsStore';
import { AudioService } from '../../src/services/AudioService';
import type { CrossingEvent } from '../../src/domain/events/CrossingEvent';
import type { JobEvent } from '../../src/domain/events/JobEvent';
import type { VehicleId } from '../../src/domain/vehicles';
import { CONFIG } from '../../src/config/gameConfig';
import { MemStorage } from '../helpers/MemStorage';

function harness(ridesCompleted = 0, selected: VehicleId = 'car') {
  const storage = new MemStorage();
  const audio = new AudioService(() => null);
  audio.play = () => {};
  const app = createApp({
    now: () => 10_000, progress: new ProgressStore(storage), settings: new SettingsStore(storage), audio,
    wakeLock: { acquire: async () => {}, release: async () => {} },
    makeInput: () => ({ start() {}, stop() {}, clear() {}, poll: () => 0 }),
    seed: () => 7,
  });
  app.progress.save({ ...app.progress.load(), totalStars: 300, ridesCompleted, selected });
  const ride = new RideScene(app);
  const run = (s: number) => { for (let i = 0; i < Math.round(s * 30); i++) ride.update(1 / 30); };
  const until = (ok: () => boolean) => {
    for (let i = 0; i < 200 * 30 && !ok(); i++) ride.update(1 / 30);
    expect(ok()).toBe(true);
  };
  const tap = () => {
    const b = ride.actionButton;
    ride.onPointer(b.x + b.w / 2, b.y + b.h / 2, 'down');
  };
  const crossing = () => ride.session.roadEvent as CrossingEvent;
  /** A gomb eseményhez érkező koppintásait számolja (a valódi lépés is megtörténik). */
  const spyPress = () => {
    const calls = { n: 0 }, press = ride.session.pressAction.bind(ride.session);
    ride.session.pressAction = () => { calls.n++; press(); };
    return calls;
  };
  return { ride, run, until, tap, crossing, spyPress };
}

describe('soundsFor (útközbeni esemény)', () => {
  it('maps cues and rewards to sounds', () => {
    expect(soundsFor({ type: 'cue', cue: 'go' })).toEqual(['boost']);
    expect(soundsFor({ type: 'cue', cue: 'step' })).toEqual(['step']);
    expect(soundsFor({ type: 'cue', cue: 'other' })).toEqual(['tap']);
    expect(soundsFor({ type: 'reward', stars: 1 })).toEqual(['chime']);
  });
});

describe('akciógomb', () => {
  it('esemény nélkül a gomb helye sávot vált', () => {
    const h = harness();
    h.run(0.5);
    expect(h.ride.session.roadEvent).toBeNull();
    h.tap(); h.run(0.5);
    expect(h.ride.session.player.lane).toBe(2);
  });

  it('látható gombnál a koppintás az eseményé, nem vált sávot', () => {
    const h = harness();
    h.until(() => h.ride.session.action === 'brake');
    const calls = h.spyPress(), lane = h.ride.session.player.lane;
    h.tap(); h.run(0.5);
    expect(calls.n).toBe(1);
    expect(h.crossing().braked).toBe(true);
    expect(h.ride.session.player.lane).toBe(lane);
  });

  it('a gomb nem ér össze a dudával és az úttal', () => {
    const { ride } = harness(), b = ride.actionButton, horn = ride.hornButton;
    expect(b.x).toBeGreaterThanOrEqual(CONFIG.roadX + CONFIG.roadWidth + 8);
    expect(horn.x + horn.w).toBeLessThan(b.x);
    expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(100);
  });

  it('esemény alatt a gomb helye akkor sem vált sávot, ha a gomb épp nem látszik', () => {
    const h = harness();
    h.until(() => h.ride.session.action === 'brake');
    h.tap(); h.run(0.5);
    expect(h.ride.session.action).toBeNull();
    const calls = h.spyPress(), lane = h.ride.session.player.lane;
    for (let i = 0; i < 3; i++) { h.tap(); h.run(0.4); }
    expect(calls.n).toBe(0);
    expect(h.ride.session.player.lane).toBe(lane);
  });

  it('0,25 s-on belüli második koppintás nem lép még egyet', () => {
    const h = harness();
    h.until(() => h.ride.session.action === 'brake');
    let presses = 0;
    h.ride.session.pressAction = () => { presses++; }; // a teendő megmarad, mint egy többlépéses feladatnál
    h.tap(); h.run(0.1); h.tap(); h.tap();
    expect(presses).toBe(1);
    h.run(0.2); h.tap();
    expect(presses).toBe(2);
  });

  it('gyors, sokujjas koppintás egy jutalmat ad', () => {
    const h = harness();
    h.until(() => h.ride.session.action === 'brake');
    const stars = h.ride.session.starsCollected;
    for (let i = 0; i < 8; i++) h.tap();
    h.run(0.5);
    expect(h.ride.session.starsCollected).toBe(stars + CONFIG.brakeRewardStars);
  });

  it('szünetben a gomb nem működik, és a kacsák ideje is áll', () => {
    const h = harness();
    h.until(() => h.ride.session.action !== null && h.crossing().phase === 'approach');
    h.until(() => h.crossing().phase === 'waiting');
    h.run(1);
    const at = h.crossing().crossProgress;
    h.ride.onPause(); h.run(10);
    expect(h.crossing().crossProgress).toBe(at);
  });

  it('szünetben az automatikus indulás ideje is áll', () => {
    const h = harness();
    h.until(() => h.ride.session.action === 'go');
    const calls = h.spyPress();
    h.ride.onPause(); h.tap(); h.run(10);
    expect(calls.n).toBe(0);
    expect(h.crossing().phase).toBe('ready');
  });
});

describe('a menet eseményei', () => {
  it.each([[0, 'crossing'], [1, 'fork']] as const)('menet %i: elsőként %s jön', (rides, kind) => {
    const h = harness(rides);
    h.until(() => h.ride.session.roadEvent !== null);
    expect(h.ride.session.roadEvent!.kind).toBe(kind);
    expect(h.ride.session.elapsedS).toBeLessThan(CONFIG.eventSlots[1] * 180);
  });

  it.each(['fire', 'bus', 'garbage'] as const)('%s: a feladat az első, utána zebra, a saját idejében', vehicle => {
    const h = harness(0, vehicle);
    h.until(() => h.ride.session.roadEvent !== null);
    expect(h.ride.session.roadEvent!.kind).toBe('job');
    expect((h.ride.session.roadEvent as JobEvent).vehicle).toBe(vehicle);
    expect(h.ride.session.elapsedS).toBeGreaterThanOrEqual(CONFIG.eventSlots[0] * 180);
    expect(h.ride.session.elapsedS).toBeLessThan(CONFIG.eventSlots[1] * 180);
    h.until(() => h.ride.session.roadEvent === null);
    h.until(() => h.ride.session.roadEvent !== null);
    expect(h.ride.session.roadEvent!.kind).toBe('crossing');
    expect(h.ride.session.elapsedS).toBeGreaterThanOrEqual(CONFIG.eventSlots[1] * 180);
  });

  it('elágazásnál nincs gomb, ezért a gomb helye is sávot vált', () => {
    const h = harness(1);
    h.until(() => h.ride.session.roadEvent !== null);
    h.tap(); h.run(0.5);
    expect(h.ride.session.player.lane).toBe(2);
  });
});

describe('járműfeladat a jelenetben', () => {
  it.each([['fire', 'water'], ['bus', 'door'], ['garbage', 'bin']] as const)('%s: a %s gomb a lépések között sem tűnik el', (vehicle, icon) => {
    const h = harness(0, vehicle);
    h.until(() => h.ride.session.action === icon);
    h.run(0.3);
    const job = h.ride.session.roadEvent as JobEvent, lane = h.ride.session.player.lane, stars = h.ride.session.starsCollected;
    for (let i = 0; i < 10; i++) h.tap(); // sokujjas koppintás
    expect([job.steps, h.ride.actionButton.icon, h.ride.session.action]).toEqual([1, icon, icon]);
    for (let n = 2; n <= 3; n++) { h.run(0.6); h.tap(); expect(job.steps).toBe(n); }
    h.tap(); h.run(0.3); h.tap();
    expect(h.ride.session.starsCollected).toBe(stars + CONFIG.jobRewardStars);
    expect(h.ride.session.player.lane).toBe(lane);
  });

  it('szünetben a magától lépés ideje is áll', () => {
    const h = harness(0, 'bus');
    h.until(() => h.ride.session.action === 'door');
    h.ride.onPause(); h.run(10);
    expect((h.ride.session.roadEvent as JobEvent).steps).toBe(0);
  });
});
