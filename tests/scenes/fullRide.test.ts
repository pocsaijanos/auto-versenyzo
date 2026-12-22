// Teljes menetek a valódi bekötésen (createApp → RideScene): minden menethossz, jármű és 5 seed.
// Képkockánként gyűjti a szabálysértéseket, és menetenként egyszer állít.
import { describe, it, expect } from 'vitest';
import { createApp } from '../../src/scenes/AppContext';
import { RideScene } from '../../src/scenes/RideScene';
import type { RideResult } from '../../src/scenes/ArrivalScene';
import { ProgressStore } from '../../src/services/ProgressStore';
import { SettingsStore } from '../../src/services/SettingsStore';
import { AudioService } from '../../src/services/AudioService';
import { CONFIG, type RideSeconds } from '../../src/config/gameConfig';
import { eventPlan, type RoadEvent } from '../../src/domain/events/RoadEvent';
import type { SteerIntent } from '../../src/domain/PlayerCar';
import type { MissionLevel } from '../../src/domain/missions';
import { createRng } from '../../src/domain/rng';
import { VEHICLES, type VehicleId } from '../../src/domain/vehicles';
import { islandSpan } from '../../src/render/events';
import { H, W } from '../../src/scenes/common';
import { MemStorage } from '../helpers/MemStorage';

const DT = 1 / 30;
const SEEDS = [0, 1, 2, 3, 4];
/** Ennyivel lehet legfeljebb hosszabb a menet a beállítottnál (s). */
const MAX_EXTRA_S = 90;
const RIDE_PHASES = ['driving', 'arriving', 'arrived'];
const EVENT_PHASES = {
  crossing: ['approach', 'waiting', 'ready', 'leaving'],
  fork: ['show', 'hide', 'approach', 'passed'],
  job: ['approach', 'working', 'finishing', 'leaving'],
};

function fullRide(rideSeconds: RideSeconds, vehicle: VehicleId, seed: number, tapping: boolean) {
  const storage = new MemStorage();
  const audio = new AudioService(() => null);
  audio.play = () => {};
  const app = createApp({
    now: () => 10_000, progress: new ProgressStore(storage), settings: new SettingsStore(storage), audio,
    wakeLock: { acquire: async () => {}, release: async () => {} },
    makeInput: () => ({ start() {}, stop() {}, clear() {}, poll: () => 0 }),
    seed: () => seed,
  });
  let key: SteerIntent = 0;
  app.input = { start() {}, stop() {}, clear() { key = 0; }, poll() { const k = key; key = 0; return k; } };
  app.settings.save({ ...app.settings.load(), rideSeconds });
  // A seed adja a megtett menetek számát is, így mindkét paritás (zebra, ill. elágazás elöl) előfordul.
  app.progress.save({
    ...app.progress.load(), totalStars: 300, selected: vehicle, ridesCompleted: seed,
    mission: { level: (seed + 1) as MissionLevel, streak: 0 },
  });
  const arrivals: RideResult[] = [];
  app.nav.arrival = r => { arrivals.push(r); };

  const ride = new RideScene(app);
  const s = ride.session;
  const violations = new Map<string, string>(); // szabály → az első megsértése
  let frame = 0, pausedFrames = 0;
  const check = (ok: boolean, rule: string) => {
    if (!ok && !violations.has(rule)) violations.set(rule, `${rule} (t=${((frame - pausedFrames) * DT).toFixed(2)} s)`);
  };

  const rng = createRng(seed * 1000 + rideSeconds + VEHICLES.indexOf(vehicle));
  const tapAt = (x: number, y: number) => ride.onPointer(x, y, 'down');
  const tapButton = (b: { x: number; y: number; w: number; h: number }) => tapAt(b.x + b.w / 2, b.y + b.h / 2);
  const stats = { steers: 0, honks: 0, presses: 0, pauses: 0 };
  /** Átlagosan kb. 3 koppintás/s, néha billentyű vagy szünet. */
  const mash = () => {
    const roll = rng();
    if (roll < 0.04) { tapAt(rng() * W, rng() * H); stats.steers++; }
    else if (roll < 0.06) { tapButton(ride.hornButton); stats.honks++; }
    else if (roll < 0.10) { tapButton(ride.actionButton); stats.presses++; }
    else if (roll < 0.11) key = rng() < 0.5 ? -1 : 1;
    else if (roll < 0.112) {
      stats.pauses++;
      const before = [s.elapsedS, s.scrollPx, s.player.x, s.starsCollected].join();
      ride.onPause();
      for (let i = 0; i < 20; i++) { ride.update(DT); frame++; pausedFrames++; }
      check([s.elapsedS, s.scrollPx, s.player.x, s.starsCollected].join() === before, 'szünetben semmi nem változik');
      tapButton(ride.resumeButton);
    }
  };

  const seen: RoadEvent[] = [];
  let stars = 0, scroll = 0, phase = 0, eventPhase = 0;
  const maxFrames = (rideSeconds + 3 * MAX_EXTRA_S) / DT;
  while (arrivals.length === 0 && frame - pausedFrames < maxFrames) {
    if (tapping) mash();
    ride.update(DT);
    frame++;

    check(s.starsCollected >= stars, 'a csillagszám nem csökken');
    check(s.scrollPx >= scroll, 'a görgetés nem megy visszafelé');
    const p = RIDE_PHASES.indexOf(s.phase);
    check(p >= phase, 'a menet fázisa csak előre lép');
    stars = s.starsCollected; scroll = s.scrollPx; phase = p;

    const { x } = s.player, half = CONFIG.carWidth / 2;
    check([x, s.scrollPx, s.elapsedS, s.starsCollected, s.effectiveSpeedFactor, ...s.entities.map(e => e.y)].every(Number.isFinite), 'nincs NaN');
    check(x - half >= CONFIG.roadX && x + half <= CONFIG.roadX + CONFIG.roadWidth, 'az autó az úton marad');

    const e = s.roadEvent;
    if (!e) continue;
    if (e !== seen.at(-1)) { seen.push(e); eventPhase = 0; }
    const ep = EVENT_PHASES[e.kind].indexOf((e as RoadEvent & { phase: string }).phase);
    check(ep >= eventPhase, 'az esemény fázisa csak előre lép');
    eventPhase = ep;
    check(!s.entities.some(o => o.kind === 'traffic' && o.y < CONFIG.playerY + CONFIG.carHeight), 'esemény alatt nincs forgalom az autó előtt');
    if (e.kind === 'fork') {
      const i = islandSpan(e.y), halfH = CONFIG.carHeight / 2;
      const onIsland = x + half > i.left && x - half < i.right && CONFIG.playerY + halfH > i.top && CONFIG.playerY - halfH < i.bottom;
      check(!onIsland, 'az autó nem kerül a szigetre');
    }
  }
  // Az érkezés után a jelenet már nem szólhat még egyszer.
  for (let i = 0; i < 90; i++) ride.update(DT);

  const planned = eventPlan(rideSeconds, seed, vehicle).map(x => x.kind);
  const realS = (frame - pausedFrames) * DT;
  check(arrivals.length === 1, 'pontosan egyszer érkezik meg');
  check(arrivals[0]?.stars === s.starsCollected, 'az érkezés a gyűjtött csillagokat adja át');
  check(realS <= rideSeconds + MAX_EXTRA_S, `legfeljebb ${MAX_EXTRA_S} s-mal hosszabb`);
  check(seen.map(x => x.kind).join() === planned.join(), `a menetrend eseményei futnak le (${planned} ≠ ${seen.map(x => x.kind)})`);
  check(s.roadEvent === null, 'érkezéskor nincs futó esemény');
  return { violations: [...violations.values()], stats };
}

const RIDES = CONFIG.rideDurationsS.flatMap(len => VEHICLES.map(v => [len, v] as const));

describe.each([['senki nem nyúl hozzá', false], ['véletlen koppintgatás', true]] as const)('teljes menet: %s', (_, tapping) => {
  it.each(RIDES)('%i s, %s', (rideSeconds, vehicle) => {
    for (const seed of SEEDS) {
      const { violations, stats } = fullRide(rideSeconds, vehicle, seed, tapping);
      expect(violations, `seed ${seed}`).toEqual([]);
      // A koppintgatás tényleg megtörtént, különben a teszt üresen menne át.
      if (tapping) expect(Math.min(...Object.values(stats)), `seed ${seed}`).toBeGreaterThan(0);
    }
  });
});
