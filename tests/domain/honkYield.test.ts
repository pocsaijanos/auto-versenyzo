import { describe, it, expect } from 'vitest';
import { RideSession, type SpawnSource } from '../../src/domain/RideSession';
import { entityX, blinker, type Entity } from '../../src/domain/entities';
import { laneCenterX } from '../../src/domain/PlayerCar';
import { CONFIG } from '../../src/config/gameConfig';

class FakeSpawner implements SpawnSource {
  stopped = false;
  hold: SpawnSource['hold'] = 'none';
  queue: Entity[] = [];
  update(): Entity[] { const q = this.queue; this.queue = []; return this.stopped ? [] : q; }
}
const base = { durationS: 180, seed: 1, vehicle: 'car' as const, destination: 'farm' as const };
const R = CONFIG.honkYieldRangePx;
let id = 1;
const car = (lane: number, y: number): Entity => ({ id: id++, kind: 'traffic', lane, y, skin: 'bus' });
const starAt = (lane: number, y: number): Entity => ({ id: id++, kind: 'star', lane, y });
function session(...es: Entity[]) {
  const sp = new FakeSpawner();
  sp.queue = es;
  const s = new RideSession({ ...base, spawner: sp });
  s.update(0); // betölti a sort
  return s;
}
const ahead = (d: number) => CONFIG.playerY - d;

describe('honk → a kikerülendő autó félreáll', () => {
  it('a játékos sávjában, a hatótávon belül lévő autó a szomszéd sávba megy', () => {
    const s = session(car(1, ahead(R - 50)));
    expect(s.honk()).toBe(true);
    expect([0, 2]).toContain(s.entities[0]!.lane);
  });

  it('a hatótávon kívüli autó nem mozdul', () => {
    const s = session(car(1, ahead(R + 50)));
    expect(s.honk()).toBe(false);
    expect(s.entities[0]!.lane).toBe(1);
  });

  it('más sávban lévő vagy már mellette/mögötte lévő autó nem mozdul', () => {
    const s = session(car(0, ahead(150)), car(1, CONFIG.playerY + 120));
    expect(s.honk()).toBe(false);
    expect(s.entities.map(e => e.lane)).toEqual([0, 1]);
  });

  it('csak a legközelebbi autó áll félre', () => {
    const near = car(1, ahead(150)), far = car(1, ahead(R - 10));
    const s = session(far, near);
    s.honk();
    expect(near.lane).not.toBe(1);
    expect(far.lane).toBe(1);
  });

  it('szélső sávból a belső szomszédba megy', () => {
    const s = session(car(0, ahead(200)));
    s.player.steer(-1);
    s.update(1); // sávváltás kész
    expect(s.honk()).toBe(true);
    expect(s.entities[0]!.lane).toBe(1);
  });

  it('foglalt szomszéd sávba nem húzódik (másik autó egymagasságban)', () => {
    const s = session(car(1, ahead(200)), car(0, ahead(220)));
    s.honk();
    expect(s.entities.find(e => e.y === ahead(200))!.lane).toBe(2);
  });

  it('ha mindkét szomszéd foglalt, nem mozdul', () => {
    const s = session(car(1, ahead(200)), car(0, ahead(200)), car(2, ahead(260)));
    expect(s.honk()).toBe(false);
    expect(s.entities[0]!.lane).toBe(1);
  });

  it('nem húzódik olyan sávba, ahol fölötte csillag van (a csillag nem menne át rajta)', () => {
    const s = session(car(1, ahead(200)), starAt(0, ahead(500)));
    s.honk();
    expect(s.entities.find(e => e.kind === 'traffic')!.lane).toBe(2);
  });

  it('nem húzódik olyan sávba, ahol fölötte küldetéstárgy van', () => {
    const item: Entity = { id: id++, kind: 'item', lane: 0, y: ahead(500), item: { shape: 'fish', color: 'blue' } };
    const s = session(car(1, ahead(200)), item);
    s.honk();
    expect(s.entities.find(e => e.kind === 'traffic')!.lane).toBe(2);
  });

  it('a félreállás után a játékos nem ütközik vele', () => {
    const s = session(car(1, ahead(200)));
    s.honk();
    const ev: string[] = [];
    for (let i = 0; i < 600; i++) ev.push(...s.update(1 / 60).map(e => e.type));
    expect(ev).not.toContain('bump');
  });

  it('a sávváltás nyugodt, folyamatos animáció', () => {
    const s = session(car(1, ahead(200)));
    const e = s.entities[0]!;
    s.honk();
    expect(entityX(e)).toBeCloseTo(laneCenterX(1));
    s.update(CONFIG.yieldLaneChangeMs / 2000);
    const mid = entityX(e);
    expect(mid).toBeGreaterThan(Math.min(laneCenterX(1), laneCenterX(e.lane)));
    expect(mid).toBeLessThan(Math.max(laneCenterX(1), laneCenterX(e.lane)));
    s.update(CONFIG.yieldLaneChangeMs / 1000);
    expect(entityX(e)).toBeCloseTo(laneCenterX(e.lane));
  });

  it('érkezés közben nincs félreállás', () => {
    const sp = new FakeSpawner();
    const s = new RideSession({ ...base, durationS: 1, spawner: sp });
    s.update(1.01);
    expect(s.phase).not.toBe('driving');
    sp.stopped = false;
    // nincs forgalom; a honk akkor is biztonságosan false
    expect(s.honk()).toBe(false);
  });

  it('távolabbi autó előbb villog, csak utána sorol át', () => {
    const s = session(car(1, ahead(300)));
    const e = s.entities[0]!;
    s.honk();
    const side = Math.sign(e.lane - 1);
    expect(blinker(e)).toBe(side);
    s.update(CONFIG.yieldSignalS * 0.8);
    expect(entityX(e)).toBeCloseTo(laneCenterX(1));
    s.update(CONFIG.yieldSignalS * 0.2 + CONFIG.yieldLaneChangeMs / 2000);
    expect(entityX(e)).not.toBeCloseTo(laneCenterX(1));
  });

  it('a villogás ki-be kapcsol, a sávváltás után abbamarad', () => {
    const s = session(car(1, ahead(300)));
    const e = s.entities[0]!;
    s.honk();
    const seen = new Set<number>();
    for (let i = 0; i < 30; i++) { s.update(1 / 60); seen.add(blinker(e)); }
    expect(seen.has(0)).toBe(true);
    expect(seen.has(Math.sign(e.lane - 1))).toBe(true);
    s.update(CONFIG.yieldSignalS + CONFIG.yieldLaneChangeMs / 1000 + 0.5);
    expect(blinker(e)).toBe(0);
  });

  it('közeli autó nem vár: villogva azonnal elindul', () => {
    const s = session(car(1, ahead(150)));
    const e = s.entities[0]!;
    s.honk();
    s.update(0.2);
    expect(entityX(e)).not.toBeCloseTo(laneCenterX(1));
    expect(blinker(e)).not.toBe(0);
  });

  it('villogás közben, max sebességnél sincs ütközés', () => {
    const s = session(car(1, ahead(CONFIG.yieldSignalMinDistPx + 10)));
    for (let i = 0; i < 10; i++) s.player.collectStar();
    s.update(1);
    s.honk();
    const ev: string[] = [];
    for (let i = 0; i < 600; i++) ev.push(...s.update(1 / 60).map(x => x.type));
    expect(ev).not.toContain('bump');
  });

  it('dudálás nélkül nem villog', () => {
    const s = session(car(1, ahead(300)));
    expect(blinker(s.entities[0]!)).toBe(0);
  });
});

describe('ismételt félrehúzódás', () => {
  it('a már félreállt autó újra félreáll, ha a játékos mögé sorol és dudál', () => {
    const sp = new FakeSpawner();
    const e = car(1, ahead(330));
    sp.queue = [e];
    const s = new RideSession({ ...base, spawner: sp });
    s.update(0);
    s.honk();
    s.update(CONFIG.yieldSignalS + CONFIG.yieldLaneChangeMs / 1000 + 0.05);
    const first = e.lane;
    s.player.steer(first > 1 ? 1 : -1);
    s.update(0.3);
    expect(s.player.lane).toBe(first);
    expect(s.honk()).toBe(true);
    expect(e.lane).toBe(1);
  });
});
