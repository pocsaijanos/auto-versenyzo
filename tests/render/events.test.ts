import { describe, it, expect } from 'vitest';
import { duckBoxes, forkBoards, islandSpan, RING_REACH, signExtent } from '../../src/render/events';
import { ForkEvent } from '../../src/domain/events/ForkEvent';
import { RoadEventDirector } from '../../src/domain/events/RoadEventDirector';
import { RideSession } from '../../src/domain/RideSession';
import { laneCenterX } from '../../src/domain/PlayerCar';
import { makeButton } from '../../src/render/ui';
import { createRng } from '../../src/domain/rng';
import { VEHICLES } from '../../src/domain/vehicles';
import { SURGE_PX } from '../../src/render/speedFx';
import { vehicleSize } from '../../src/render/vehicleSprites';
import { CONFIG } from '../../src/config/gameConfig';

const kerbL = CONFIG.roadX - 6, kerbR = CONFIG.roadX + CONFIG.roadWidth + 6;

describe('duckBoxes (a kacsacsalád vízszintes kiterjedése)', () => {
  it('induláskor az egész család az úton és a padkán kívül, a képernyőn belül van', () => {
    const boxes = duckBoxes(0);
    expect(boxes).toHaveLength(4);
    for (const b of boxes) {
      expect(b.right).toBeLessThan(kerbL);
      expect(b.left).toBeGreaterThanOrEqual(0);
    }
  });
  it('átérve az utolsó kiskacsa is elhagyta az utat, és senki nem lóg ki a képernyőről', () => {
    for (const b of duckBoxes(1)) {
      expect(b.left).toBeGreaterThan(kerbR);
      expect(b.right).toBeLessThanOrEqual(CONFIG.logicalWidth);
    }
  });
});

/** A legnagyobb jármű rajzolt kiterjedése: kerekekkel, árnyékkal, csillag utáni előrelendüléssel. */
const SCALE = CONFIG.carHeight / 64, HALF_W = 36;
const HALF_H = Math.max(...VEHICLES.map(v => vehicleSize(v).h)) / 2 * SCALE;
const CAR_FRONT = CONFIG.playerY - HALF_H - SURGE_PX, CAR_REAR = CONFIG.playerY + HALF_H + 7;
const MID = laneCenterX(1);

function forkRide() {
  const events = new RoadEventDirector([{ atS: 0.1, kind: 'fork' }], () => new ForkEvent(createRng(5)));
  const spawner = { stopped: false, hold: 'none' as const, update: () => [] };
  return new RideSession({ durationS: 180, seed: 1, vehicle: 'bus', destination: 'farm', spawner, events });
}
const onIsland = (s: RideSession) => {
  const i = islandSpan(s.roadEvent!.y);
  return s.player.x + HALF_W > i.left && s.player.x - HALF_W < i.right && i.bottom > CAR_FRONT && i.top < CAR_REAR;
};

describe.each([1 / 60, 0.1])('elágazás: az autó sosem kerül a szigetre (dt %f)', dt => {
  const drive = (s: RideSession, each: (y: number) => void) => {
    for (let i = 0; i < 60 / dt; i++) {
      s.update(dt);
      if (s.roadEvent) each(s.roadEvent.y);
      else if (i * dt > 1) return;
    }
    throw new Error('az esemény nem ért véget');
  };

  it('a középső sávban maradó autó időben elhagyja', () => {
    const s = forkRide();
    let reached = false;
    drive(s, y => {
      expect(onIsland(s)).toBe(false);
      if (!reached && islandSpan(y).bottom >= CAR_FRONT) {
        reached = true;
        expect(Math.abs(s.player.x - MID)).toBeGreaterThanOrEqual(60);
      }
    });
    expect([reached, s.player.lane]).toEqual([true, 0]);
  });

  it.each([0, 2])('a %i. sávból középre koppintgatva sem, az utolsó pillanatban sem', lane => {
    const s = forkRide();
    s.steer(lane === 0 ? -1 : 1);
    drive(s, () => {
      expect(onIsland(s)).toBe(false);
      s.steer(Math.sign(1 - s.player.lane) as -1 | 0 | 1);
      expect(onIsland(s)).toBe(false);
    });
  });

  it.each([630, 645, 649, 650, 660])('egyetlen koppintás középre y = %i körül', at => {
    for (const lane of [0, 2]) {
      const s = forkRide();
      s.steer(lane === 0 ? -1 : 1);
      let tapped = false;
      drive(s, y => {
        if (!tapped && y >= at) { tapped = true; s.steer(lane === 0 ? 1 : -1); }
        expect(onIsland(s)).toBe(false);
      });
    }
  });
});

describe('elágazás: táblák az út szélén', () => {
  const at = (y: number) => forkBoards(y);
  const kerbL = CONFIG.roadX - 8, kerbR = CONFIG.roadX + CONFIG.roadWidth + 8;

  it('két 90 px-es tábla: kerettel és árnyékkal az úton és a padkán kívül, a képernyőn belül', () => {
    expect(at(500).map(b => [b.x + b.w / 2, b.w, b.h])).toEqual([[60, 90, 90], [480, 90, 90]]);
    const [l, r] = at(500).map(signExtent);
    expect(l!.left).toBeGreaterThanOrEqual(0);
    expect(l!.right).toBeLessThanOrEqual(kerbL);
    expect(r!.left).toBeGreaterThanOrEqual(kerbR);
    expect(r!.right).toBeLessThanOrEqual(CONFIG.logicalWidth);
  });
  it('a kiemelő gyűrű a képernyőn belül marad, és nem lóg a sávokra', () => {
    const [l, r] = at(500);
    expect(l!.x - RING_REACH).toBeGreaterThanOrEqual(0);
    expect(l!.x + l!.w + RING_REACH).toBeLessThanOrEqual(CONFIG.roadX);
    expect(r!.x - RING_REACH).toBeGreaterThanOrEqual(CONFIG.roadX + CONFIG.roadWidth);
    expect(r!.x + r!.w + RING_REACH).toBeLessThanOrEqual(CONFIG.logicalWidth);
  });
  it('a döntés pillanatában a gyűrűvel együtt sem ér a dudagombhoz', () => {
    const horn = makeButton('horn', 56, CONFIG.logicalHeight - 110, 100);
    for (const b of at(CONFIG.forkDecideY)) expect(b.y + b.h + RING_REACH).toBeLessThan(horn.y);
  });
  it('a döntés előtt legalább 1,5 s-ig teljesen látszanak, a küldetéspanel magassága alatt', () => {
    for (const b of at(CONFIG.forkDecideY - 1.5 * CONFIG.scrollSpeed)) expect(signExtent(b).top).toBeGreaterThanOrEqual(148);
  });
});
