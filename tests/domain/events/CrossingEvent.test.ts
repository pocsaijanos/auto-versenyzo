import { describe, it, expect } from 'vitest';
import { CrossingEvent } from '../../../src/domain/events/CrossingEvent';
import { EVENT_SPAWN_Y, type RoadEventOutcome } from '../../../src/domain/events/RoadEvent';
import { RoadEventDirector } from '../../../src/domain/events/RoadEventDirector';
import { RideSession, type SpawnSource } from '../../../src/domain/RideSession';
import { CONFIG } from '../../../src/config/gameConfig';

const DT = 1 / 60;

/** Egy lépés úgy, ahogy a RideSession hajtja: a scroll a korlátokból adódik. */
function step(e: CrossingEvent, dt = DT): RoadEventOutcome[] {
  const scroll = Math.min(CONFIG.scrollSpeed * e.speedLimit * dt, e.maxScrollPx);
  return e.update(dt, scroll);
}
function run(e: CrossingEvent, seconds: number): RoadEventOutcome[] {
  const out: RoadEventOutcome[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) out.push(...step(e));
  return out;
}
function until(e: CrossingEvent, cond: () => boolean): RoadEventOutcome[] {
  const out: RoadEventOutcome[] = [];
  for (let i = 0; i < 3000 && !cond(); i++) out.push(...step(e));
  expect(cond()).toBe(true);
  return out;
}
const waiting = () => { const e = new CrossingEvent(); until(e, () => e.phase === 'waiting'); return e; };
const ready = () => { const e = new CrossingEvent(); until(e, () => e.phase === 'ready'); return e; };
const GO: RoadEventOutcome = { type: 'cue', cue: 'go' };

describe('CrossingEvent: közeledés', () => {
  it('a képernyő fölött indul, sávot nem zár és nem kényszerít', () => {
    const e = new CrossingEvent();
    expect([e.kind, e.phase, e.y, e.action, e.done, e.braked, e.crossProgress])
      .toEqual(['crossing', 'approach', EVENT_SPAWN_Y, null, false, false, 0]);
    expect([e.blockedLane, e.forcedLane]).toEqual([null, null]);
  });

  it('a fék gomb csak a képernyőre érve látszik; előtte a koppintás hatástalan', () => {
    const e = new CrossingEvent();
    e.press();
    expect([e.braked, e.action]).toEqual([false, null]);
    until(e, () => e.y > 0);
    expect(e.action).toBe('brake');
    expect(step(e)).toEqual([]);
  });

  it('fék nélkül is pontosan a vonalnál áll meg, jutalom nélkül', () => {
    const e = new CrossingEvent();
    const out = until(e, () => e.phase === 'waiting');
    expect(Math.abs(e.y - CONFIG.crossingStopY)).toBeLessThanOrEqual(0.5);
    expect(out).toEqual([]);
    expect([e.speedLimit, e.maxScrollPx, e.action]).toEqual([0, 0, null]);
  });

  it('nagy lépésben sem engedi túl a vonalon', () => {
    const e = new CrossingEvent();
    e.update(DT, CONFIG.crossingStopY - EVENT_SPAWN_Y - 3);
    expect(e.maxScrollPx).toBeCloseTo(3);
  });

  it('fékezésre hamarabb lassul, és egyszer +1 csillag jár', () => {
    const e = new CrossingEvent(), free = new CrossingEvent();
    const toStop300 = CONFIG.crossingStopY - 300 - EVENT_SPAWN_Y;
    e.update(DT, toStop300);
    free.update(DT, toStop300);
    for (let i = 0; i < 5; i++) e.press();
    expect([e.braked, e.action]).toEqual([true, null]);
    expect(e.speedLimit).toBeCloseTo(0.75);
    expect(free.speedLimit).toBe(1);
    const out = until(e, () => e.phase === 'waiting');
    expect(out).toEqual([{ type: 'reward', stars: CONFIG.brakeRewardStars }]);
  });
});

describe('CrossingEvent: kacsák és zöld', () => {
  it('amíg a kacsák mennek, a koppintás hatástalan, és nem is jegyzi meg', () => {
    const e = waiting();
    run(e, 2);
    e.press();
    expect([e.phase, e.action, e.braked]).toEqual(['waiting', null, false]);
    expect(e.crossProgress).toBeCloseTo(2 / CONFIG.crossingWaitS, 2);
    expect(run(e, 2.6)).toEqual([]);
    expect(e.phase).toBe('ready');
  });

  it('4,5 s után zöld, a gomb: go', () => {
    const e = waiting();
    run(e, CONFIG.crossingWaitS - 0.1);
    expect(e.phase).toBe('waiting');
    run(e, 0.2);
    expect([e.phase, e.action, e.crossProgress, e.speedLimit, e.maxScrollPx]).toEqual(['ready', 'go', 1, 0, 0]);
  });

  it('go-ra indul, egyetlen go jelzéssel', () => {
    const e = ready();
    e.press();
    e.press();
    expect([e.phase, e.action]).toEqual(['leaving', null]);
    expect(run(e, 1)).toEqual([GO]);
    expect(e.crossProgress).toBe(1);
  });

  it('4 s után magától is elindul', () => {
    const e = ready();
    expect(run(e, CONFIG.eventAutoGoS - 0.1)).toEqual([]);
    expect(e.phase).toBe('ready');
    expect(run(e, 0.2)).toEqual([GO]);
    expect(e.phase).toBe('leaving');
  });
});

describe('CrossingEvent: elindulás', () => {
  it('lágyan indul: 0.2-ről 1 s alatt 1-re', () => {
    const e = ready();
    e.press();
    expect([e.speedLimit, e.maxScrollPx]).toEqual([0.2, Infinity]);
    run(e, 0.5);
    expect(e.speedLimit).toBeCloseTo(0.6, 2);
    run(e, 0.6);
    expect(e.speedLimit).toBe(1);
  });

  it('done, ha a zebra elhagyta a képernyőt', () => {
    const e = ready();
    e.press();
    until(e, () => e.y > CONFIG.logicalHeight);
    expect(e.done).toBe(false);
    until(e, () => e.done);
    expect(e.y).toBeGreaterThan(CONFIG.logicalHeight + 150);
  });
});

describe('CrossingEvent valódi menetben', () => {
  const spawner: SpawnSource = { stopped: false, hold: 'none', update: () => [] };

  it.each([DT, 0.1])('koppintás nélkül megáll, vár, elindul, és a menet megérkezik (dt=%s)', dt => {
    const event = new CrossingEvent();
    const events = new RoadEventDirector([{ atS: 1, kind: 'crossing' }], () => event);
    const s = new RideSession({ durationS: 60, seed: 1, vehicle: 'car', destination: 'farm', spawner, events });
    const got: string[] = [];
    const phases: string[] = [];
    let maxStoppedY = -Infinity;
    for (let i = 0; i < 150 / dt && s.phase !== 'arrived'; i++) {
      got.push(...s.update(dt).map(o => o.type));
      if (s.roadEvent) {
        if (phases.at(-1) !== event.phase) phases.push(event.phase);
        if (event.phase !== 'leaving') maxStoppedY = Math.max(maxStoppedY, event.y);
      }
    }
    expect(phases).toEqual(['approach', 'waiting', 'ready', 'leaving']);
    expect(maxStoppedY).toBeLessThanOrEqual(CONFIG.crossingStopY + 1e-9);
    expect(maxStoppedY).toBeGreaterThanOrEqual(CONFIG.crossingStopY - 0.5);
    expect(got).toEqual(['cue', 'arrived']);
    expect([s.roadEvent, s.phase, event.done]).toEqual([null, 'arrived', true]);
  });
});
