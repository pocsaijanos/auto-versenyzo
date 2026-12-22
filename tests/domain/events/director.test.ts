import { describe, it, expect } from 'vitest';
import { eventPlan, hasJob, stopLimit, type EventAction, type RoadEvent, type RoadEventKind, type RoadEventOutcome } from '../../../src/domain/events/RoadEvent';
import { RoadEventDirector } from '../../../src/domain/events/RoadEventDirector';
import { RideSession, type RideOptions, type SpawnSource } from '../../../src/domain/RideSession';
import { Spawner } from '../../../src/domain/Spawner';
import { MissionRunner } from '../../../src/domain/missions';
import { createRng } from '../../../src/domain/rng';
import type { Entity } from '../../../src/domain/entities';
import { laneCenterX } from '../../../src/domain/PlayerCar';
import { CONFIG } from '../../../src/config/gameConfig';

class FakeEvent implements RoadEvent {
  kind: RoadEventKind = 'crossing';
  y = -220;
  done = false;
  action: EventAction | null = null;
  speedLimit = 1;
  maxScrollPx = Infinity;
  blockedLane: number | null = null;
  forcedLane: number | null = null;
  presses = 0;
  updates: { scrollPx: number; lane: number }[] = [];
  out: RoadEventOutcome[] = [];
  press(): void { this.presses++; }
  update(_dt: number, scrollPx: number, lane: number): RoadEventOutcome[] {
    this.updates.push({ scrollPx, lane });
    const o = this.out; this.out = []; return o;
  }
}
class FakeSpawner implements SpawnSource {
  stopped = false;
  hold: SpawnSource['hold'] = 'none';
  queue: Entity[] = [];
  update(): Entity[] { const q = this.queue; this.queue = []; return this.stopped ? [] : q; }
}
const DT = 1 / 60;
const run = (s: RideSession, seconds: number) => {
  const ev = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) ev.push(...s.update(DT));
  return ev;
};
/** Menet egyetlen, 0,1 s-kor esedékes hamis eseménnyel. */
function ride(opts: Partial<RideOptions> = {}, atS = 0.1) {
  const event = new FakeEvent(), spawner = new FakeSpawner();
  const events = new RoadEventDirector([{ atS, kind: 'crossing' }], () => event);
  const s = new RideSession({ durationS: 180, seed: 1, vehicle: 'car', destination: 'farm', spawner, events, ...opts });
  return { s, event, spawner, director: events };
}
const star = (id: number, lane = 1): Entity => ({ id, kind: 'star', lane, y: CONFIG.playerY - 50 });
const car = (id: number, lane: number, y: number): Entity => ({ id, kind: 'traffic', lane, y, skin: 'bus' });

describe('eventPlan', () => {
  it('két esemény a menethossz arányában, a paritás szerint váltakozva', () => {
    const plan = eventPlan(180, 0, 'car');
    expect(plan.map(e => e.kind)).toEqual(['crossing', 'fork']);
    expect(plan[0]!.atS).toBeCloseTo(54);
    expect(plan[1]!.atS).toBeCloseTo(111.6);
    expect(eventPlan(180, 1, 'car').map(e => e.kind)).toEqual(['fork', 'crossing']);
    expect(eventPlan(120, 0, 'car')).toHaveLength(2);
  });
  it('feladatos járműnél az első a feladat, a többi a paritás szerint kezd', () => {
    expect(eventPlan(180, 0, 'fire').map(e => e.kind)).toEqual(['job', 'crossing']);
    expect(eventPlan(180, 1, 'garbage').map(e => e.kind)).toEqual(['job', 'fork']);
  });
  it('5 perces menetben három esemény', () => {
    const plan = eventPlan(300, 0, 'bus');
    expect(plan.map(e => e.kind)).toEqual(['job', 'crossing', 'fork']);
    [60, 126, 192].forEach((t, i) => expect(plan[i]!.atS).toBeCloseTo(t));
    expect(eventPlan(300, 1, 'car').map(e => e.kind)).toEqual(['fork', 'crossing', 'fork']);
  });
  it('hasJob csak a tűzoltóra, buszra, kukásautóra igaz', () => {
    expect(['fire', 'bus', 'garbage'].every(v => hasJob(v as 'bus'))).toBe(true);
    expect(hasJob('car')).toBe(false);
  });
});

describe('stopLimit', () => {
  it('a megállási ponton 0, előtte arányosan lassít, legalább 0.1', () => {
    expect(stopLimit(0.5, 100)).toBe(0);
    expect(stopLimit(-3, 100)).toBe(0);
    expect(stopLimit(1, 100)).toBe(0.1);
    expect(stopLimit(50, 100)).toBe(0.5);
    expect(stopLimit(500, 100)).toBe(1);
  });
});

describe('RoadEventDirector', () => {
  it('előbb kiürül a forgalom, csak utána jelenik meg az esemény', () => {
    const event = new FakeEvent();
    const d = new RoadEventDirector([{ atS: 10, kind: 'crossing' }], () => event);
    d.update(DT, 2, 9, 1, true);
    expect([d.hold, d.active]).toEqual(['none', null]);
    d.update(DT, 2, 10, 1, false);
    expect([d.hold, d.active]).toEqual(['traffic', null]);
    d.update(DT, 2, 11, 1, true);
    expect(d.hold).toBe('all');
    expect(d.active).toBe(event);
  });
  it('a kész esemény után hold none, majd a következő bejegyzés jön', () => {
    const made: FakeEvent[] = [];
    const d = new RoadEventDirector([{ atS: 1, kind: 'crossing' }, { atS: 2, kind: 'fork' }], kind => {
      const e = new FakeEvent(); e.kind = kind; made.push(e); return e;
    });
    d.update(DT, 0, 5, 1, true);
    made[0]!.done = true;
    made[0]!.out = [{ type: 'reward', stars: 1 }];
    expect(d.update(DT, 3, 5, 2, true)).toEqual([{ type: 'reward', stars: 1 }]);
    expect(made[0]!.updates).toEqual([{ scrollPx: 3, lane: 2 }]);
    expect([d.hold, d.active]).toEqual(['none', null]);
    d.update(DT, 0, 5, 1, true);
    expect(d.active?.kind).toBe('fork');
  });
  it('cancelPending eldobja a még meg nem jelent bejegyzéseket', () => {
    const d = new RoadEventDirector([{ atS: 1, kind: 'crossing' }], () => new FakeEvent());
    d.update(DT, 0, 2, 1, false);
    d.cancelPending();
    d.update(DT, 0, 3, 1, true);
    expect([d.hold, d.active]).toEqual(['none', null]);
  });
});

describe('Spawner hold', () => {
  const spawn = (hold: SpawnSource['hold'], rows: number, sp = new Spawner(createRng(3), { trafficChance: 1 })) => {
    sp.hold = hold;
    return Array.from({ length: rows }, () => sp.update(DT, 260, []));
  };
  it('traffic: csillag jön, autó nem', () => {
    const got = spawn('traffic', 40).flat();
    expect(got.some(e => e.kind === 'star')).toBe(true);
    expect(got.some(e => e.kind === 'traffic')).toBe(false);
  });
  it('all: semmi, és utána nincs torlódás', () => {
    const sp = new Spawner(createRng(3), { trafficChance: 1 });
    expect(spawn('all', 40, sp).flat()).toEqual([]);
    expect(spawn('none', 20, sp).every(row => row.length <= 1)).toBe(true);
  });
});

describe('RideSession eseményekkel', () => {
  it('a hold a spawnerhez jut; a forgalom kiürüléséig nincs esemény', () => {
    const { s, spawner } = ride();
    spawner.queue.push(car(1, 0, CONFIG.playerY + CONFIG.carHeight - 100));
    run(s, 0.5);
    expect(spawner.hold).toBe('traffic');
    expect(s.roadEvent).toBeNull();
    run(s, 2);
    expect(spawner.hold).toBe('all');
    expect(s.roadEvent).not.toBeNull();
  });

  it('esemény alatt legfeljebb alapsebesség, utána visszatér a gyorsulás, ugrás nélkül', () => {
    const { s, event, spawner } = ride({}, 4);
    for (let i = 0; i < 8; i++) spawner.queue.push(star(i));
    run(s, 3);
    expect(s.effectiveSpeedFactor).toBeCloseTo(2, 3);
    run(s, 1.02);
    expect(s.roadEvent).toBe(event);
    expect(s.effectiveSpeedFactor).toBeGreaterThan(1.5);
    run(s, 2);
    expect(s.effectiveSpeedFactor).toBe(1);
    event.done = true;
    run(s, DT * 2);
    expect(s.effectiveSpeedFactor).toBeLessThan(1.5);
    run(s, 2);
    expect(s.effectiveSpeedFactor).toBe(s.player.speedFactor);
    expect(s.effectiveSpeedFactor).toBeCloseTo(2, 3);
  });

  it('álláskor a scroll és az elapsedS nem nő, és nem lehet sávot váltani', () => {
    const { s, event } = ride();
    run(s, 1);
    event.speedLimit = 0;
    const [scroll, elapsed] = [s.scrollPx, s.elapsedS];
    s.steer(1);
    run(s, 2);
    expect([s.scrollPx, s.elapsedS, s.effectiveSpeedFactor, s.player.lane]).toEqual([scroll, elapsed, 0, 1]);
  });

  it('álláskor a már futó sávváltás befejeződik', () => {
    const { s, event } = ride();
    run(s, 1);
    s.steer(1);
    event.speedLimit = 0;
    run(s, 1);
    expect(s.player.x).toBe(laneCenterX(2));
  });

  it('egy lépésben sem gördül túl a megállási ponton', () => {
    const { s, event } = ride();
    run(s, 1);
    event.maxScrollPx = 3;
    const before = s.scrollPx;
    s.update(0.05);
    expect(s.scrollPx - before).toBeCloseTo(3);
    expect(event.updates.at(-1)!.scrollPx).toBe(3);
  });

  it('blockedLane sávba nem lehet váltani', () => {
    const { s, event } = ride();
    run(s, 1);
    event.blockedLane = 2;
    s.steer(1);
    expect(s.player.lane).toBe(1);
    s.steer(-1);
    expect(s.player.lane).toBe(0);
  });

  it('forcedLane odaviszi az autót', () => {
    const { s, event } = ride();
    s.steer(1);
    run(s, 1);
    event.forcedLane = 0;
    run(s, 1);
    expect(s.player.lane).toBe(0);
    expect(s.player.x).toBe(laneCenterX(0));
  });

  it('action és pressAction az aktív eseményhez tartozik', () => {
    const { s, event } = ride();
    event.action = 'brake';
    s.pressAction();
    expect([s.action, event.presses]).toEqual([null, 0]);
    run(s, 1);
    s.pressAction();
    expect([s.action, event.presses]).toEqual(['brake', 1]);
  });

  it('a reward csillagot ad gyorsítás nélkül, a cue továbbjut', () => {
    const { s, event } = ride();
    run(s, 1);
    event.out = [{ type: 'reward', stars: 2 }, { type: 'cue', cue: 'go' }];
    expect(s.update(DT)).toEqual([{ type: 'reward', stars: 2 }, { type: 'cue', cue: 'go' }]);
    expect(s.starsCollected).toBe(2);
    run(s, 1);
    expect(s.player.speedFactor).toBe(1);
  });

  it('esemény alatt nem indul új küldetés', () => {
    const missions = new MissionRunner(createRng(1), { level: 1, streak: 0 });
    const { s, event } = ride({ missions });
    run(s, 1);
    missions.collect(missions.current!.target);
    run(s, CONFIG.missionGapS + 1);
    expect(missions.current).toBeNull();
    event.done = true;
    run(s, CONFIG.missionGapS + 1);
    expect(missions.current).not.toBeNull();
  });

  it('a menetidő lejárta után is megvárja a futó eseményt, csak utána jön az érkezés', () => {
    const { s, event } = ride({ durationS: 20 });
    run(s, 30);
    expect(s.phase).toBe('driving');
    event.done = true;
    const ev = run(s, 30);
    expect(ev.filter(e => e.type === 'arrived')).toHaveLength(1);
  });

  it('a menetidő végéig meg nem jelent esemény elmarad, nem tartja fel az érkezést', () => {
    const { s, spawner, director } = ride({ durationS: 20 }, 19);
    // Messziről induló autó: a menetidő végéig nem halad el, a forgalom nem ürül ki.
    spawner.queue.push(car(1, 0, -900));
    run(s, 19.9);
    expect(spawner.hold).toBe('traffic');
    const ev = run(s, 30);
    expect([director.hold, spawner.hold, s.roadEvent]).toEqual(['none', 'none', null]);
    expect(ev.filter(e => e.type === 'arrived')).toHaveLength(1);
  });

  it('events nélkül az effectiveSpeedFactor pontosan a player.speedFactor', () => {
    const spawner = new FakeSpawner();
    const s = new RideSession({ durationS: 180, seed: 1, vehicle: 'car', destination: 'farm', spawner });
    spawner.queue.push(star(1));
    for (let i = 0; i < 90; i++) { s.update(DT); expect(s.effectiveSpeedFactor).toBe(s.player.speedFactor); }
    expect([s.roadEvent, s.action]).toEqual([null, null]);
  });
});
