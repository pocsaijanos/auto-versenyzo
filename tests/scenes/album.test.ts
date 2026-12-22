import { describe, it, expect } from 'vitest';
import { createApp, type AppContext } from '../../src/scenes/AppContext';
import { GarageScene, GARAGE_LAYOUT } from '../../src/scenes/GarageScene';
import { AlbumScene, ALBUM_LAYOUT, zoomRect } from '../../src/scenes/AlbumScene';
import { ProgressStore } from '../../src/services/ProgressStore';
import { SettingsStore } from '../../src/services/SettingsStore';
import { AudioService } from '../../src/services/AudioService';
import { STICKERS } from '../../src/domain/stickers';
import { MemStorage } from '../helpers/MemStorage';

function harness(rides = 0) {
  let now = 10_000;
  const storage = new MemStorage();
  const audio = new AudioService(() => null);
  const played: string[] = [];
  const origPlay = audio.play.bind(audio);
  audio.play = ((n: Parameters<typeof origPlay>[0]) => { played.push(String(n)); return origPlay(n); }) as typeof audio.play;
  const app: AppContext = createApp({
    now: () => now, progress: new ProgressStore(storage), settings: new SettingsStore(storage), audio,
    wakeLock: { acquire: async () => {}, release: async () => {} },
    makeInput: () => ({ start() {}, stop() {}, clear() {}, poll: () => 0 }),
    seed: () => 7,
  });
  app.progress.save({ version: 1, totalStars: 0, selected: 'car', ridesCompleted: rides, mission: { level: 1, streak: 0 } });
  const advance = (ms: number) => { now += ms; };
  const tap = (b: { x: number; y: number; w: number; h: number }) => {
    if (!app.scenes.acceptsInput()) return;
    const x = b.x + b.w / 2, y = b.y + b.h / 2;
    app.scenes.current!.onPointer?.(x, y, 'down'); app.scenes.current!.onPointer?.(x, y, 'up');
  };
  return { app, advance, tap, played };
}

describe('album screen', () => {
  it('the garage book button opens the album, the back button returns', () => {
    const h = harness();
    h.app.nav.garage(); h.advance(500);
    h.tap(GARAGE_LAYOUT.album);
    expect(h.app.scenes.current).toBeInstanceOf(AlbumScene);
    h.advance(500);
    h.tap((h.app.scenes.current as AlbumScene).back);
    expect(h.app.scenes.current).toBeInstanceOf(GarageScene);
  });

  it('the book button overlaps neither play, gear nor the cards', () => {
    const a = GARAGE_LAYOUT.album;
    const overlap = (b: { x: number; y: number; w: number; h: number }) =>
      a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    expect(a.x + a.w).toBeLessThan(GARAGE_LAYOUT.play.x);
    expect(overlap(GARAGE_LAYOUT.play)).toBe(false);
    expect(overlap(GARAGE_LAYOUT.gear)).toBe(false);
    for (const c of GARAGE_LAYOUT.cards) expect(overlap(c)).toBe(false);
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.y + a.h).toBeLessThanOrEqual(960);
  });

  it('has 15 cells, each at least 80 px and on screen, without overlap', () => {
    const cs = ALBUM_LAYOUT.cells;
    expect(cs).toHaveLength(STICKERS.length);
    for (const c of cs) {
      expect(c.w).toBeGreaterThanOrEqual(80); expect(c.h).toBeGreaterThanOrEqual(80);
      expect(c.x).toBeGreaterThanOrEqual(0); expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w).toBeLessThanOrEqual(540); expect(c.y + c.h).toBeLessThanOrEqual(960);
    }
    cs.forEach((a, i) => cs.forEach((b, j) => {
      if (i < j) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
    }));
  });

  it('cells do not touch the back button', () => {
    const h = harness(); h.app.nav.album();
    const b = (h.app.scenes.current as AlbumScene).back;
    for (const c of ALBUM_LAYOUT.cells) expect(c.y).toBeGreaterThanOrEqual(b.y + b.h);
  });

  it('tapping an owned sticker zooms it, a missing one does nothing', () => {
    const h = harness(2);
    h.app.nav.album(); h.advance(500);
    const album = h.app.scenes.current as AlbumScene;
    h.tap(ALBUM_LAYOUT.cells[1]!); expect(album.zoomed).toBe('shell');
    h.tap(ALBUM_LAYOUT.cells[2]!); expect(album.zoomed).toBe('shell');
  });

  it('tapping the zoomed sticker again keeps it zoomed and replays the tap sound', () => {
    const h = harness(3);
    h.app.nav.album(); h.advance(500);
    const album = h.app.scenes.current as AlbumScene;
    h.tap(ALBUM_LAYOUT.cells[0]!); h.tap(ALBUM_LAYOUT.cells[0]!);
    expect(album.zoomed).toBe('chick');
    expect(h.played.filter(n => n === 'tap')).toHaveLength(2);
  });

  it('tapping another owned sticker moves the zoom', () => {
    const h = harness(3);
    h.app.nav.album(); h.advance(500);
    const album = h.app.scenes.current as AlbumScene;
    h.tap(ALBUM_LAYOUT.cells[0]!); h.tap(ALBUM_LAYOUT.cells[2]!);
    expect(album.zoomed).toBe('balloon');
  });

  it('the zoomed rectangle grows 1.35x around the centre and stays on screen', () => {
    const mid = ALBUM_LAYOUT.cells[4]!;
    const r = zoomRect(mid, 1.35);
    expect(r.w).toBeCloseTo(mid.w * 1.35); expect(r.x + r.w / 2).toBeCloseTo(mid.x + mid.w / 2);
    for (const c of ALBUM_LAYOUT.cells) {
      const z = zoomRect(c, 1.35);
      expect(z.x).toBeGreaterThanOrEqual(0); expect(z.y).toBeGreaterThanOrEqual(0);
      expect(z.x + z.w).toBeLessThanOrEqual(540); expect(z.y + z.h).toBeLessThanOrEqual(960);
    }
  });

  it('the zoom shadow applies to the card only, never to the sticker shapes', () => {
    const h = harness(3);
    h.app.nav.album(); h.advance(500);
    const album = h.app.scenes.current as AlbumScene;
    h.tap(ALBUM_LAYOUT.cells[0]!);
    const state: Record<string, unknown> = { shadowBlur: 0 };
    const shadowedFills: number[] = []; let fills = 0;
    const stack: Record<string, unknown>[] = [];
    const fns: Record<string, () => void> = {
      save: () => { stack.push({ ...state }); }, restore: () => { Object.assign(state, stack.pop()); },
      fill: () => { fills++; if (state.shadowBlur) shadowedFills.push(fills); },
    };
    const ctx = new Proxy({}, {
      get: (_, k: string) => (k in state ? state[k] : (fns[k] ?? (() => {}))),
      set: (_, k: string, v) => { state[k] = v; return true; },
    }) as unknown as CanvasRenderingContext2D;
    h.advance(300);
    album.render(ctx);
    expect(shadowedFills).toHaveLength(1);
    expect(fills - shadowedFills[0]!).toBeGreaterThan(3); // a matrica alakjai az árnyék nélküli rajzolásból jönnek
    expect(state.shadowBlur).toBe(0);
  });
});
