import { describe, it, expect } from 'vitest';
import { Spawner, type SpawnerOptions } from '../../src/domain/Spawner';
import { advanceEntities, type Entity } from '../../src/domain/entities';
import { createRng } from '../../src/domain/rng';
import { CONFIG } from '../../src/config/gameConfig';

type Row = Entity[];
function simulate(seed: number, seconds: number, onFrame?: (live: Entity[], rows: Row[]) => void, opts: SpawnerOptions = {}) {
  const sp = new Spawner(createRng(seed), opts);
  let live: Entity[] = [];
  const rows: Row[] = [];
  const all: Entity[] = [];
  const dt = 1 / 60;
  for (let i = 0; i < seconds * 60; i++) {
    const scroll = CONFIG.scrollSpeed * dt;
    live = advanceEntities(live, scroll);
    const spawned = sp.update(dt, scroll, live);
    if (spawned.length) { rows.push(spawned); all.push(...spawned); live.push(...spawned); }
    onFrame?.(live, rows);
  }
  return { sp, rows, all, live };
}
const seeds = Array.from({ length: 50 }, (_, i) => i + 1);

describe('Spawner', () => {
  it('never more than one traffic per row', () => {
    for (const s of seeds) for (const row of simulate(s, 180).rows)
      expect(row.filter(e => e.kind === 'traffic').length).toBeLessThanOrEqual(1);
  });

  it('star never in a lane that has traffic still ahead of the player', () => {
    let violations = 0;
    for (const s of seeds) {
      const sp = new Spawner(createRng(s));
      let live: Entity[] = [];
      for (let i = 0; i < 180 * 60; i++) {
        const scroll = CONFIG.scrollSpeed / 60;
        live = advanceEntities(live, scroll);
        const spawned = sp.update(1 / 60, scroll, live);
        for (const st of spawned.filter(e => e.kind === 'star')) {
          if (live.some(e => e.kind === 'traffic' && e.lane === st.lane && e.y < CONFIG.playerY)) violations++;
        }
        live.push(...spawned);
      }
    }
    expect(violations).toBe(0);
  });

  it('on-screen traffic never exceeds 5', () => {
    let max = 0;
    for (const s of seeds) simulate(s, 180, live => {
      max = Math.max(max, live.filter(e => e.kind === 'traffic' && e.y > -CONFIG.carHeight && e.y < CONFIG.logicalHeight + CONFIG.carHeight).length);
    });
    expect(max).toBeLessThanOrEqual(CONFIG.maxVehiclesOnScreen);
  });

  it('keeps traffic vertically spaced so a free lane is always reachable', () => {
    let minGap = Infinity;
    for (const s of seeds) simulate(s, 180, live => {
      const ys = live.filter(e => e.kind === 'traffic').map(e => e.y).sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i++) minGap = Math.min(minGap, ys[i]! - ys[i - 1]!);
    });
    expect(minGap).toBeGreaterThanOrEqual(CONFIG.carHeight * 1.5);
  });

  it('spawns 15–20 stars per 180s ride', () => {
    for (const s of seeds) {
      const n = simulate(s, 180).all.filter(e => e.kind === 'star').length;
      expect(n).toBeGreaterThanOrEqual(15);
      expect(n).toBeLessThanOrEqual(20);
    }
  });

  it('spawns nothing after stopped', () => {
    const sp = new Spawner(createRng(3));
    sp.stopped = true;
    for (let i = 0; i < 600; i++) expect(sp.update(1 / 60, CONFIG.scrollSpeed / 60, [])).toEqual([]);
  });

  it('gives traffic a skin and unique ids', () => {
    const { all } = simulate(9, 60);
    expect(all.filter(e => e.kind === 'traffic').every(e => typeof e.skin === 'string')).toBe(true);
    expect(new Set(all.map(e => e.id)).size).toBe(all.length);
  });
});

describe('advanceEntities', () => {
  it('moves stars with the road and traffic slower, dropping entities below the screen', () => {
    const es: Entity[] = [
      { id: 1, kind: 'star', lane: 0, y: 0 },
      { id: 2, kind: 'traffic', lane: 1, y: 0, skin: 'bus' },
      { id: 3, kind: 'star', lane: 2, y: CONFIG.logicalHeight + 200 },
    ];
    const out = advanceEntities(es, 100);
    expect(out.map(e => e.id)).toEqual([1, 2]);
    expect(out[0]!.y).toBe(100);
    expect(out[1]!.y).toBeCloseTo(100 * (1 - CONFIG.trafficSpeedFactor));
  });
});

describe('Spawner excludeSkin', () => {
  it('never uses the player vehicle as a traffic skin', () => {
    const sp = new Spawner(createRng(5), { excludeSkin: 'car' });
    let live: Entity[] = [];
    const skins = new Set<string>();
    for (let i = 0; i < 180 * 60; i++) {
      const scroll = CONFIG.scrollSpeed / 60;
      live = advanceEntities(live, scroll);
      const sp2 = sp.update(1 / 60, scroll, live);
      sp2.forEach(e => e.skin && skins.add(e.skin)); live.push(...sp2);
    }
    expect(skins.has('car')).toBe(false);
    expect(skins.size).toBeGreaterThan(3);
  });
});

describe('Spawner küldetéstárgyak', () => {
  const apple = { shape: 'apple', color: 'red' } as const;
  const items = { nextItem: () => apple };
  const frame = (sp: Spawner, live: Entity[]) => sp.update(1 / 60, CONFIG.scrollSpeed / 60, live);

  it('tárgy soha nem kerül forgalom mögé', () => {
    let violations = 0, seen = 0;
    for (const s of seeds) {
      const sp = new Spawner(createRng(s), { items });
      let live: Entity[] = [];
      for (let i = 0; i < 180 * 60; i++) {
        live = advanceEntities(live, CONFIG.scrollSpeed / 60);
        const spawned = frame(sp, live);
        for (const it of spawned.filter(e => e.kind === 'item')) {
          seen++;
          expect(it.item).toEqual(apple);
          if (live.some(e => e.kind === 'traffic' && e.lane === it.lane && e.y < CONFIG.playerY)) violations++;
        }
        live.push(...spawned);
      }
    }
    expect(seen).toBeGreaterThan(0);
    expect(violations).toBe(0);
  });

  it('tárgyakkal is marad 15–20 csillag 180 s alatt, soronként egy elemmel', () => {
    for (const s of seeds) {
      const { all, rows } = simulate(s, 180, undefined, { items });
      const n = all.filter(e => e.kind === 'star').length;
      expect(n).toBeGreaterThanOrEqual(15);
      expect(n).toBeLessThanOrEqual(20);
      expect(all.some(e => e.kind === 'item')).toBe(true);
      expect(rows.every(r => r.length === 1)).toBe(true);
    }
  });

  it('két tárgy között legalább itemGapPx út van', () => {
    for (const s of seeds) {
      const sp = new Spawner(createRng(s), { items });
      let live: Entity[] = [], road = 0, last = 0, min = Infinity;
      for (let i = 0; i < 180 * 60; i++) {
        live = advanceEntities(live, CONFIG.scrollSpeed / 60);
        road += CONFIG.scrollSpeed / 60;
        const spawned = frame(sp, live);
        if (spawned.some(e => e.kind === 'item')) { min = Math.min(min, road - last); last = road; }
        live.push(...spawned);
      }
      expect(min).toBeGreaterThanOrEqual(CONFIG.itemGapPx - 1e-6);
    }
  });

  it('nextItem() === null esetén nem jön tárgy, és a sorok ugyanazok, mint tárgyak nélkül', () => {
    for (const s of seeds) {
      const none = simulate(s, 180, undefined, { items: { nextItem: () => null } });
      expect(none.all).toEqual(simulate(s, 180).all);
    }
  });

  it('foglalt sorban nem kér tárgyat, a következő szabad sorban viszont igen', () => {
    let asked = 0;
    const sp = new Spawner(createRng(1), { items: { nextItem: () => { asked++; return apple; } } });
    const wall: Entity[] = [0, 1, 2].map(lane => ({ id: 900 + lane, kind: 'traffic', lane, y: 0 }));
    for (let i = 0; i < 20; i++) sp.update(1, 260, wall);
    expect(asked).toBe(0);
    expect(sp.update(1, 260, []).map(e => e.kind)).toEqual(['star']); // a csillag az első
    expect(sp.update(1, 260, []).length).toBe(1);
    for (let i = 0; i < 20 && asked === 0; i++) sp.update(1, 260, []);
    expect(asked).toBe(1);
  });
});
