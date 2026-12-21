import { describe, it, expect } from 'vitest';
import { createApp } from '../../src/scenes/AppContext';
import { RideScene, HORN_COOLDOWN_S } from '../../src/scenes/RideScene';
import { ArrivalScene } from '../../src/scenes/ArrivalScene';
import { RestScene } from '../../src/scenes/RestScene';
import { ProgressStore } from '../../src/services/ProgressStore';
import { SettingsStore } from '../../src/services/SettingsStore';
import { AudioService, type SoundName } from '../../src/services/AudioService';
import { DESTINATIONS } from '../../src/domain/destinations';
import { giftFor } from '../../src/domain/gifts';
import { MemStorage } from '../helpers/MemStorage';
import { CONFIG } from '../../src/config/gameConfig';

function harness() {
  let now = 10_000;
  const storage = new MemStorage();
  const sounds: SoundName[] = [];
  const audio = new AudioService(() => null);
  audio.play = (n: SoundName) => { sounds.push(n); };
  const input = { start() {}, stop() {}, calibrate() {}, poll: () => 0 as const };
  const app = createApp({
    now: () => now, progress: new ProgressStore(storage), settings: new SettingsStore(storage), audio,
    wakeLock: { acquire: async () => {}, release: async () => {} },
    makeInput: async () => ({ input, tiltInput: null }), seed: () => 7,
  });
  app.input = { input, tiltInput: null };
  const run = (s: number) => { for (let i = 0; i < Math.round(s * 30); i++) { now += 1000 / 30; app.scenes.current!.update(1 / 30); } };
  const down = (x: number, y: number) => { now += 500; app.scenes.current!.onPointer?.(x, y, 'down'); };
  return { app, sounds, run, down };
}

describe('horn button and touch steering in the ride', () => {
  const ride = () => { const h = harness(); h.app.nav.ride(); h.run(0.5); return { h, scene: h.app.scenes.current as RideScene }; };
  const mid = (b: { x: number; y: number; w: number; h: number }) => [b.x + b.w / 2, b.y + b.h / 2] as const;

  it('the horn button honks and does not change lanes', () => {
    const { h, scene } = ride(); const lane = scene.session.player.lane;
    h.down(...mid(scene.hornButton));
    expect(h.sounds).toContain('horn');
    expect(scene.session.player.lane).toBe(lane);
  });
  it('the horn button asks the car ahead to make way (once per cooldown)', () => {
    const { scene } = ride(); let honks = 0;
    scene.session.honk = () => { honks++; return true; };
    for (let i = 0; i < 3; i++) scene.onPointer(...mid(scene.hornButton), 'down');
    expect(honks).toBe(1);
  });
  it('a tap on the road does not make cars yield', () => {
    const { scene } = ride(); let honks = 0;
    scene.session.honk = () => { honks++; return true; };
    scene.onPointer(400, 400, 'down');
    expect(honks).toBe(0);
  });
  it('the horn button sits outside the road', () => {
    const { scene } = ride(); const b = scene.hornButton;
    expect(b.x + b.w <= CONFIG.roadX - 8 || b.x >= CONFIG.roadX + CONFIG.roadWidth + 8).toBe(true);
  });
  it('a tap elsewhere steers again (left half → left, right half → right) and does not honk', () => {
    const { h, scene } = ride();
    h.down(300 + 100, 400); h.run(0.1);
    expect(scene.session.player.lane).toBe(2);
    h.down(150, 400); h.run(0.1);
    expect(scene.session.player.lane).toBe(1);
    expect(h.sounds).not.toContain('horn');
  });
  it('honks at most once per cooldown', () => {
    const { h, scene } = ride();
    for (let i = 0; i < 5; i++) scene.onPointer(...mid(scene.hornButton), 'down');
    expect(h.sounds.filter(s => s === 'horn')).toHaveLength(1);
    h.run(HORN_COOLDOWN_S + 0.05);
    scene.onPointer(...mid(scene.hornButton), 'down');
    expect(h.sounds.filter(s => s === 'horn')).toHaveLength(2);
  });
  it('a paused ride neither honks nor steers', () => {
    const { h, scene } = ride(); const lane = scene.session.player.lane;
    scene.onPause(); scene.onPointer(...mid(scene.hornButton), 'down'); scene.onPointer(10, 500, 'down');
    expect(h.sounds).not.toContain('horn');
    expect(scene.session.player.lane).toBe(lane);
  });
});

describe('gift on arrival', () => {
  it('every destination has its own gift', () => {
    const gifts = DESTINATIONS.map(giftFor);
    expect(new Set(gifts).size).toBe(DESTINATIONS.length);
  });
  it('after the stars a gift box appears; buttons only after it is opened', () => {
    const h = harness(); h.app.nav.arrival({ stars: 2, destination: 'beach' });
    const a = h.app.scenes.current as ArrivalScene;
    expect(a.giftState).toBe('hidden');
    h.run(2);
    expect(a.giftState).toBe('closed');
    expect(a.buttonsVisible).toBe(false);
  });
  it('tapping the box opens it with a gift sound', () => {
    const h = harness(); h.app.nav.arrival({ stars: 2, destination: 'beach' });
    const a = h.app.scenes.current as ArrivalScene; h.run(2);
    h.down(a.giftBox.x + a.giftBox.w / 2, a.giftBox.y + a.giftBox.h / 2);
    expect(a.giftState).toBe('open');
    expect(h.sounds).toContain('gift');
    h.run(1.5);
    expect(a.buttonsVisible).toBe(true);
  });
  it('opens by itself if nobody taps it', () => {
    const h = harness(); h.app.nav.arrival({ stars: 2, destination: 'beach' });
    const a = h.app.scenes.current as ArrivalScene; h.run(6);
    expect(a.giftState).toBe('open');
  });
  it('rest still follows the third ride', () => {
    const h = harness();
    for (let i = 1; i <= 3; i++) { h.app.nav.arrival({ stars: 3 }); h.run(12); }
    expect(h.app.scenes.current).toBeInstanceOf(RestScene);
  });
});
