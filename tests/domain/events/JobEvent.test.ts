import { describe, it, expect } from 'vitest';
import { JobEvent } from '../../../src/domain/events/JobEvent';
import { EVENT_SPAWN_Y, type JobVehicle, type RoadEventOutcome } from '../../../src/domain/events/RoadEvent';
import { RoadEventDirector } from '../../../src/domain/events/RoadEventDirector';
import { RideSession, type SpawnSource } from '../../../src/domain/RideSession';
import { CONFIG } from '../../../src/config/gameConfig';

const DT = 1 / 60;
const STEP: RoadEventOutcome = { type: 'cue', cue: 'step' };
const GO: RoadEventOutcome = { type: 'cue', cue: 'go' };
const REWARD: RoadEventOutcome = { type: 'reward', stars: CONFIG.jobRewardStars };

/** Egy lépés úgy, ahogy a RideSession hajtja: a scroll a korlátokból adódik. */
function step(e: JobEvent, lane = 2): RoadEventOutcome[] {
  return e.update(DT, Math.min(CONFIG.scrollSpeed * e.speedLimit * DT, e.maxScrollPx), lane);
}
function run(e: JobEvent, seconds: number): RoadEventOutcome[] {
  const out: RoadEventOutcome[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) out.push(...step(e));
  return out;
}
function until(e: JobEvent, cond: () => boolean): RoadEventOutcome[] {
  const out: RoadEventOutcome[] = [];
  for (let i = 0; i < 3000 && !cond(); i++) out.push(...step(e));
  expect(cond()).toBe(true);
  return out;
}
const working = (v: JobVehicle = 'fire') => { const e = new JobEvent(v); until(e, () => e.phase === 'working'); return e; };
/** Koppintás, majd a lépésszünet kivárása. */
const tap = (e: JobEvent) => { e.press(); return run(e, CONFIG.jobPressGapS + 0.02); };

describe('JobEvent: közeledés', () => {
  it('a képernyő fölött indul, gomb és lépés nélkül', () => {
    const e = new JobEvent('bus');
    expect([e.kind, e.vehicle, e.phase, e.y, e.action, e.steps, e.stepT, e.done])
      .toEqual(['job', 'bus', 'approach', EVENT_SPAWN_Y, null, 0, Infinity, false]);
    expect([e.forcedLane, e.blockedLane]).toEqual([null, null]);
  });

  it('megállás előtt nincs gomb, a koppintás nem számít', () => {
    const e = new JobEvent('fire');
    until(e, () => e.y > 500);
    e.press();
    expect([e.phase, e.action, e.steps]).toEqual(['approach', null, 0]);
    expect(until(e, () => e.phase === 'working')).toEqual([]);
    expect(e.steps).toBe(0);
  });

  it('pontosan a helyszínnél áll meg', () => {
    const e = working();
    expect(Math.abs(e.y - CONFIG.jobStopY)).toBeLessThanOrEqual(0.5);
    expect([e.speedLimit, e.maxScrollPx]).toEqual([0, 0]);
    const far = new JobEvent('fire');
    far.update(DT, CONFIG.jobStopY - EVENT_SPAWN_Y - 3, 2);
    expect(far.maxScrollPx).toBeCloseTo(3);
  });

  it('y = 200-tól a jobb sávba kényszerít, és onnantól zárja a középsőt, hogy odaért', () => {
    const e = new JobEvent('fire');
    until(e, () => e.y > 190);
    expect([e.forcedLane, e.blockedLane]).toEqual([null, null]);
    until(e, () => e.y >= 200);
    step(e, 1);
    expect([e.forcedLane, e.blockedLane]).toEqual([2, null]);
    step(e, 2);
    expect([e.forcedLane, e.blockedLane]).toEqual([2, 1]);
  });
});

describe('JobEvent: a feladat', () => {
  it.each([['fire', 'water'], ['bus', 'door'], ['garbage', 'bin']] as const)('%s: a gomb %s', (vehicle, action) => {
    expect(working(vehicle).action).toBe(action);
  });

  it('három koppintás megoldja, +2 csillag egyszer', () => {
    const e = working();
    expect(tap(e)).toEqual([STEP]);
    expect([e.steps, e.action]).toEqual([1, 'water']);
    expect(tap(e)).toEqual([STEP]);
    e.press();
    expect(step(e)).toEqual([STEP, REWARD]);
    expect([e.steps, e.action, e.phase]).toEqual([3, null, 'finishing']);
    e.press();
    expect(run(e, 1)).toEqual([]);
    expect(e.steps).toBe(3);
  });

  it('10 koppintás 0,1 s alatt egy lépés, és a korai koppintás nem áll sorba', () => {
    const e = working();
    const out: RoadEventOutcome[] = [];
    for (let i = 0; i < 10; i++) { e.press(); out.push(...e.update(0.01, 0, 2)); }
    out.push(...run(e, 2));
    expect([e.steps, out]).toEqual([1, [STEP]]);
  });

  it('a lépés után a gomb a szünetben is látszik, a stepT az utolsó lépés óta mér', () => {
    const e = working();
    e.press();
    expect([e.stepT, e.action]).toEqual([0, 'water']);
    run(e, 0.3);
    expect(e.stepT).toBeCloseTo(0.3);
    e.press();
    expect([e.steps, e.action]).toEqual([1, 'water']);
  });

  it('4 s tétlenség után egy lépés magától megtörténik', () => {
    const e = working();
    expect(run(e, CONFIG.jobAutoStepS - 0.1)).toEqual([]);
    expect(run(e, 0.2)).toEqual([STEP]);
    expect(e.steps).toBe(1);
    const out = run(e, 8);
    expect([e.steps, out.slice(0, 3)]).toEqual([3, [STEP, STEP, REWARD]]);
  });

  it('a magától lépés ideje minden lépésnél újraindul', () => {
    const e = working();
    run(e, 3);
    e.press();
    step(e);
    expect(run(e, CONFIG.jobAutoStepS - 0.2)).toEqual([]);
    expect(e.steps).toBe(1);
  });
});

describe('JobEvent: befejezés', () => {
  const finished = () => { const e = working(); tap(e); tap(e); e.press(); return e; };

  it('a lépés animációja és még 0,8 s után indul tovább', () => {
    const e = finished();
    run(e, CONFIG.jobPressGapS + CONFIG.jobEnjoyS - 0.05);
    expect([e.phase, e.speedLimit, e.maxScrollPx, e.forcedLane, e.blockedLane]).toEqual(['finishing', 0, 0, 2, 1]);
    expect(run(e, 0.1)).toEqual([GO]);
    expect([e.phase, e.forcedLane, e.blockedLane, e.action]).toEqual(['leaving', null, null, null]);
  });

  it('a feladat után lágyan továbbindul és done lesz', () => {
    const e = finished();
    until(e, () => e.phase === 'leaving');
    expect([e.speedLimit, e.maxScrollPx]).toEqual([0.2, Infinity]);
    run(e, 0.5);
    expect(e.speedLimit).toBeCloseTo(0.6, 1);
    until(e, () => e.y > CONFIG.logicalHeight);
    expect(e.done).toBe(false);
    until(e, () => e.done);
    expect(e.y).toBeGreaterThan(CONFIG.logicalHeight + 150);
  });
});

describe('JobEvent valódi menetben', () => {
  const spawner: SpawnSource = { stopped: false, hold: 'none', update: () => [] };
  const ride = (event: JobEvent) => new RideSession({
    durationS: 60, seed: 1, vehicle: 'fire', destination: 'farm', spawner,
    events: new RoadEventDirector([{ atS: 1, kind: 'job' }], () => event),
  });

  it.each([0, 1, 2].flatMap(lane => [[lane, DT], [lane, 0.1]]))('%i. sávból (dt=%f) a jobb sávban áll meg, és koppintás nélkül megérkezik', (lane, dt) => {
    const event = new JobEvent('fire'), s = ride(event);
    s.steer(Math.sign(lane - 1) as -1 | 0 | 1);
    const got: string[] = [];
    let checked = false;
    for (let i = 0; i < 200 / dt && s.phase !== 'arrived'; i++) {
      got.push(...s.update(dt).map(o => o.type));
      if (event.phase === 'working') {
        checked = true;
        expect([s.player.lane, s.player.x]).toEqual([2, expect.closeTo(370)]);
      }
      // Közben balra koppintgat: a kényszer alatt sosem marad a középső sávban megálláskor.
      if (s.roadEvent && i % 7 === 0) s.steer(-1);
    }
    expect(checked).toBe(true);
    expect(got).toEqual(['cue', 'cue', 'cue', 'reward', 'cue', 'arrived']);
    expect(s.starsCollected).toBe(CONFIG.jobRewardStars);
  });
});
