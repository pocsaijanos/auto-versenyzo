import { describe, it, expect } from 'vitest';
import { RideSession, type SpawnSource } from '../../src/domain/RideSession';
import type { Entity } from '../../src/domain/entities';
import { CONFIG } from '../../src/config/gameConfig';

class FakeSpawner implements SpawnSource {
  stopped = false;
  queue: Entity[] = [];
  update(): Entity[] { const q = this.queue; this.queue = []; return this.stopped ? [] : q; }
}
const base = { durationS: 180, seed: 1, vehicle: 'car' as const, destination: 'farm' as const };
const run = (s: RideSession, seconds: number) => {
  const ev = [];
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) ev.push(...s.update(1 / 60));
  return ev;
};

describe('RideSession', () => {
  it('collects a star in the player lane', () => {
    const sp = new FakeSpawner();
    const s = new RideSession({ ...base, spawner: sp });
    sp.queue.push({ id: 1, kind: 'star', lane: 1, y: CONFIG.playerY - 100 });
    const ev = run(s, 1.5);
    expect(ev.filter(e => e.type === 'star')).toHaveLength(1);
    expect(s.starsCollected).toBe(1);
    expect(s.entities.some(e => e.id === 1)).toBe(false);
  });

  it('a collected star makes the car faster', () => {
    const sp = new FakeSpawner();
    const s = new RideSession({ ...base, spawner: sp });
    sp.queue.push({ id: 1, kind: 'star', lane: 1, y: CONFIG.playerY - 100 });
    run(s, 3);
    expect(s.player.speedFactor).toBeGreaterThan(1);
  });

  it('bumps traffic in the player lane only once per vehicle', () => {
    const sp = new FakeSpawner();
    const s = new RideSession({ ...base, spawner: sp });
    sp.queue.push({ id: 2, kind: 'traffic', lane: 1, y: CONFIG.playerY - 120, skin: 'bus' });
    const ev = run(s, 8);
    expect(ev.filter(e => e.type === 'bump')).toHaveLength(1);
  });

  it('ignores entities in other lanes', () => {
    const sp = new FakeSpawner();
    const s = new RideSession({ ...base, spawner: sp });
    sp.queue.push({ id: 3, kind: 'traffic', lane: 0, y: CONFIG.playerY - 120, skin: 'bus' }, { id: 4, kind: 'star', lane: 2, y: CONFIG.playerY - 100 });
    expect(run(s, 8)).toEqual([]);
  });

  it('uses the target lane during the lane-change animation', () => {
    const sp = new FakeSpawner();
    const s = new RideSession({ ...base, spawner: sp });
    sp.queue.push({ id: 5, kind: 'star', lane: 2, y: CONFIG.playerY - 5 });
    s.steer(1);
    expect(s.update(1 / 60).filter(e => e.type === 'star')).toHaveLength(1);
  });

  it('enters arriving after the duration and emits arrived exactly once with the star count', () => {
    const sp = new FakeSpawner();
    const s = new RideSession({ ...base, durationS: 20, spawner: sp });
    sp.queue.push({ id: 6, kind: 'star', lane: 1, y: CONFIG.playerY - 50 });
    run(s, 19.9);
    expect(s.phase).toBe('driving');
    const ev = run(s, 30);
    expect(s.phase).toBe('arrived');
    expect(ev.filter(e => e.type === 'arrived')).toEqual([{ type: 'arrived', stars: 1 }]);
  });

  it('stops the spawner early enough for traffic to clear', () => {
    const sp = new FakeSpawner();
    const s = new RideSession({ ...base, durationS: 60, spawner: sp });
    run(s, 60 - s.spawnStopLeadS + 0.1);
    expect(sp.stopped).toBe(true);
  });

  it('progress grows monotonically to 1', () => {
    const s = new RideSession({ ...base, durationS: 30 });
    let last = 0;
    for (let i = 0; i < 40 * 60; i++) { s.update(1 / 60); expect(s.progress).toBeGreaterThanOrEqual(last); last = s.progress; }
    expect(s.progress).toBe(1);
  });

  it('a full 180 s ride with the real spawner always arrives, without steering', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = new RideSession({ ...base, seed });
      const ev = run(s, 180 + 25);
      expect(ev.filter(e => e.type === 'arrived')).toHaveLength(1);
    }
  });

  it('scrollPx accumulates while driving', () => {
    const s = new RideSession(base);
    run(s, 1);
    expect(s.scrollPx).toBeCloseTo(CONFIG.scrollSpeed, 0);
  });
});

describe('RideSession traffic skins', () => {
  it('does not show the player vehicle in traffic', () => {
    const s = new RideSession({ durationS: 180, seed: 3, vehicle: 'bus', destination: 'farm' });
    const skins = new Set<string>();
    for (let i = 0; i < 120 * 30; i++) { s.update(1 / 30); s.entities.forEach(e => e.skin && skins.add(e.skin)); }
    expect(skins.has('bus')).toBe(false);
  });
});
