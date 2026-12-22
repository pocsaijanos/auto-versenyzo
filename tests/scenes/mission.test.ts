import { describe, it, expect } from 'vitest';
import { createApp, type AppContext } from '../../src/scenes/AppContext';
import { RideScene, soundsFor } from '../../src/scenes/RideScene';
import { ghostAmount, MissionHud, INTRO_S, DONE_HOLD_S, FADE_S } from '../../src/render/missionPanel';
import { CollectMission } from '../../src/domain/missions';
import { ProgressStore } from '../../src/services/ProgressStore';
import { SettingsStore } from '../../src/services/SettingsStore';
import { AudioService } from '../../src/services/AudioService';
import { CONFIG } from '../../src/config/gameConfig';
import type { Entity } from '../../src/domain/entities';
import type { Item } from '../../src/domain/items';
import type { MissionLevel } from '../../src/domain/missions';
import { MemStorage } from '../helpers/MemStorage';

function harness(level: MissionLevel = 1, streak: 0 | 1 = 0) {
  const storage = new MemStorage();
  const audio = new AudioService(() => null);
  const played: string[] = [];
  audio.play = n => { played.push(n); };
  let seeds = 0;
  const app: AppContext = createApp({
    now: () => 10_000, progress: new ProgressStore(storage), settings: new SettingsStore(storage), audio,
    wakeLock: { acquire: async () => {}, release: async () => {} },
    makeInput: () => ({ start() {}, stop() {}, clear() {}, poll: () => 0 }),
    seed: () => { seeds++; return 7; },
  });
  app.progress.save({ version: 1, totalStars: 10, selected: 'car', ridesCompleted: 0, mission: { level, streak } });
  return { app, played, seeds: () => seeds };
}

/** A játékos elé (az autó helyére) tesz egy küldetéstárgyat. */
function feed(ride: RideScene, item: Item): void {
  const e: Entity = { id: 9999, kind: 'item', lane: ride.session.player.lane, y: CONFIG.playerY, item };
  (ride.session as unknown as { _entities: Entity[] })._entities.push(e);
  ride.update(1 / 30);
}

describe('soundsFor (küldetés)', () => {
  it('counts on a match, taps softly on a miss, chimes when done', () => {
    expect(soundsFor({ type: 'item', result: 'match', have: 3 })).toEqual(['count3']);
    expect(soundsFor({ type: 'item', result: 'other', have: 3 })).toEqual(['tap']);
    expect(soundsFor({ type: 'missionDone', stars: 2 })).toEqual(['missionDone']);
    expect(soundsFor({ type: 'arrived', stars: 2 })).toEqual([]);
  });
});

describe('küldetés a menetben', () => {
  it('a mentett szintről indul, a seed-et egyszer kéri', () => {
    const h = harness(4);
    const ride = new RideScene(h.app);
    expect(ride.session.missions!.current!.need).toBe(4);
    expect(h.seeds()).toBe(1);
  });

  it('kész küldetéskor elmenti a szintet, a csillagok érkezéskor íródnak', () => {
    const h = harness(1, 1);
    const ride = new RideScene(h.app);
    feed(ride, ride.session.missions!.current!.target);
    expect(h.played).toEqual(['count1', 'missionDone']);
    expect(h.app.progress.load().mission).toEqual(ride.session.missions!.skill);
    expect(h.app.progress.load().mission.level).toBe(2);
    expect(h.app.progress.load().totalStars).toBe(10);
    expect(ride.session.starsCollected).toBe(CONFIG.missionRewardStars);
  });
});

describe('ghostAmount (mennyire halvány a még hiányzó hely)', () => {
  it('is full colour during the intro, eases to ghost while the card shrinks', () => {
    expect(ghostAmount(0)).toBe(0);
    expect(ghostAmount(INTRO_S)).toBe(0);
    expect(ghostAmount(INTRO_S + CONFIG.missionShrinkS / 2)).toBeCloseTo(0.5);
    expect(ghostAmount(INTRO_S + CONFIG.missionShrinkS)).toBe(1);
  });
  it('a later mission (no intro) is a ghost at once', () => { expect(ghostAmount(Infinity)).toBe(1); });
});

describe('MissionHud (panel időzítése)', () => {
  const item: Item = { shape: 'fish', color: 'blue' };

  it('fades in, and only the first mission of the ride has the intro', () => {
    const first = new CollectMission(item, 3), hud = new MissionHud(first);
    expect(hud.mission).toBe(first);
    expect(hud.introT).toBe(0);
    expect(hud.alpha).toBe(0);
    hud.update(FADE_S, first);
    expect(hud.alpha).toBe(1);
    hud.update(INTRO_S, first);
    const next = new CollectMission(item, 3);
    hud.update(0.1, next);
    expect(hud.mission).toBe(next);
    expect(hud.introT).toBe(Infinity);
    expect(hud.alpha).toBeCloseTo(0.1 / FADE_S);
  });

  it('pops the freshly filled slot', () => {
    const m = new CollectMission(item, 3), hud = new MissionHud(m);
    expect(hud.popT).toBe(Infinity);
    hud.update(1, m);
    m.have = 1; hud.update(1 / 30, m);
    expect(hud.popT).toBe(0);
    hud.update(0.1, m);
    expect(hud.popT).toBeCloseTo(0.1);
  });

  it('keeps the full panel for a while after completion, then fades it out', () => {
    const m = new CollectMission(item, 1), hud = new MissionHud(m);
    hud.update(1, m);
    m.have = 1; hud.update(0, null);
    expect(hud.popT).toBe(0);
    hud.update(DONE_HOLD_S, null);
    expect(hud.alpha).toBe(1);
    expect(hud.mission).toBe(m);
    hud.update(FADE_S / 2, null);
    expect(hud.alpha).toBeCloseTo(0.5);
    hud.update(FADE_S, null);
    expect(hud.mission).toBeNull();
  });

  it('has no intro for the next mission after the first panel is long gone', () => {
    const m = new CollectMission(item, 1), hud = new MissionHud(m);
    m.have = 1;
    for (let i = 0; i < 100 && hud.mission; i++) hud.update(0.1, null);
    hud.introT = 0; // akármilyen korán is ért véget az első
    hud.update(0.1, new CollectMission(item, 1));
    expect(hud.introT).toBe(Infinity);
  });

  it('shows nothing without a mission', () => {
    const hud = new MissionHud(null);
    hud.update(1, null);
    expect(hud.mission).toBeNull();
  });
});
