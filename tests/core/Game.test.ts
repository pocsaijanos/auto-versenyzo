import { describe, it, expect, vi } from 'vitest';
import { Game } from '../../src/core/Game';
import { SceneManager, type Scene } from '../../src/core/SceneManager';

function setup(hidden = { v: false }) {
  const scene: Scene & { dts: number[]; pauses: number; renders: number } = {
    dts: [], pauses: 0, renders: 0,
    update(dt) { this.dts.push(dt); }, render() { this.renders++; }, onPause() { this.pauses++; },
  };
  let now = 0;
  const scenes = new SceneManager(() => now);
  scenes.go(scene);
  const doc = { get hidden() { return hidden.v; } } as unknown as Document;
  const viewport = { begin: vi.fn() } as never;
  const game = new Game({ raf: () => 0, now: () => now, doc, viewport, scenes, ctx: {} as CanvasRenderingContext2D });
  return { game, scene, hidden, setNow: (n: number) => { now = n; } };
}

describe('Game', () => {
  it('passes real dt for normal frames', () => {
    const { game, scene } = setup();
    game.tick(0); game.tick(16);
    expect(scene.dts.at(-1)).toBeCloseTo(0.016);
  });
  it('clamps dt to 50ms', () => {
    const { game, scene } = setup();
    game.tick(0); game.tick(5000);
    expect(scene.dts.at(-1)).toBe(0.05);
  });
  it('pauses on hidden: no update and onPause exactly once', () => {
    const { game, scene, hidden } = setup();
    game.tick(0);
    const n = scene.dts.length;
    hidden.v = true;
    game.tick(16); game.tick(32); game.tick(48);
    expect(scene.dts.length).toBe(n);
    expect(scene.pauses).toBe(1);
    hidden.v = false;
    game.tick(10000);
    expect(scene.dts.at(-1)).toBe(0);
  });
  it('renders every visible frame', () => {
    const { game, scene } = setup();
    game.tick(0); game.tick(16);
    expect(scene.renders).toBe(2);
  });
});

describe('SceneManager', () => {
  it('calls exit and enter on change', () => {
    const log: string[] = [];
    const mk = (n: string): Scene => ({ enter: () => log.push('enter ' + n), exit: () => log.push('exit ' + n), update() {}, render() {} });
    const sm = new SceneManager(() => 0);
    sm.go(mk('a')); sm.go(mk('b'));
    expect(log).toEqual(['enter a', 'exit a', 'enter b']);
  });
  it('blocks input for 400ms after a scene change', () => {
    let now = 1000;
    const sm = new SceneManager(() => now);
    sm.go({ update() {}, render() {} });
    now = 1399; expect(sm.acceptsInput()).toBe(false);
    now = 1400; expect(sm.acceptsInput()).toBe(true);
  });
});

describe('Game blocked (landscape)', () => {
  it('skips update, pauses once and renders the blocked overlay', () => {
    let blocked = false, overlay = 0;
    const scene = { pauses: 0, n: 0, update() { this.n++; }, render() {}, onPause() { this.pauses++; } };
    const scenes = new SceneManager(() => 0); scenes.go(scene);
    const game = new Game({ raf: () => 0, now: () => 0, doc: { hidden: false } as Document, viewport: { begin() {} } as never, scenes,
      ctx: {} as CanvasRenderingContext2D, blocked: () => blocked, renderBlocked: () => { overlay++; } });
    game.tick(0); blocked = true; game.tick(16); game.tick(32);
    expect(scene.n).toBe(1); expect(scene.pauses).toBe(1); expect(overlay).toBe(2);
  });
  it('calls onFrame with dt', () => {
    const dts: number[] = [];
    const scenes = new SceneManager(() => 0); scenes.go({ update() {}, render() {} });
    const game = new Game({ raf: () => 0, now: () => 0, doc: { hidden: false } as Document, viewport: { begin() {} } as never, scenes,
      ctx: {} as CanvasRenderingContext2D, onFrame: dt => dts.push(dt) });
    game.tick(0); game.tick(20);
    expect(dts.at(-1)).toBeCloseTo(0.02);
  });
});
