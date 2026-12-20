import { Game } from './core/Game';
import { Viewport } from './render/Viewport';
import { createApp, type AppContext } from './scenes/AppContext';
import { drawRotateHint } from './scenes/common';
import { createInput, CompositeInput, KeyboardInput, TouchInput } from './input/InputProvider';
import { ProgressStore } from './services/ProgressStore';
import { SettingsStore } from './services/SettingsStore';
import { AudioService } from './services/AudioService';
import { WakeLockService } from './services/WakeLockService';
import { safeStorage } from './services/safeStorage';
import { DESTINATIONS } from './domain/destinations';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const viewport = new Viewport(canvas, window);
addEventListener('resize', () => viewport.resize());
screen.orientation?.addEventListener?.('change', () => viewport.resize());

const storage = safeStorage(window);
type AudioCtor = typeof AudioContext;
const AudioCtx: AudioCtor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;

const app: AppContext = createApp({
  now: () => performance.now(),
  progress: new ProgressStore(storage),
  settings: new SettingsStore(storage),
  audio: new AudioService(() => (AudioCtx ? new AudioCtx() : null)),
  wakeLock: new WakeLockService(navigator, document),
  makeInput: async () => {
    const r = await createInput(window, canvas, app.steering);
    return { input: r.input, tiltInput: r.tiltInput };
  },
  seed: () => Math.floor(Math.random() * 2 ** 31),
});

const pointer = (type: 'down' | 'up') => (e: PointerEvent) => {
  e.preventDefault();
  if (viewport.isLandscape) return;
  if (type === 'down' && !app.scenes.acceptsInput()) return;
  const p = viewport.toLogical(e.clientX, e.clientY);
  app.scenes.current?.onPointer?.(p.x, p.y, type);
};
canvas.addEventListener('pointerdown', pointer('down'));
canvas.addEventListener('pointerup', pointer('up'));
canvas.addEventListener('pointercancel', pointer('up'));
canvas.addEventListener('contextmenu', e => e.preventDefault());

/** Fejlesztői/snapshot belépési pont: ?scene=garage|ride|arrival|rest|settings&dest=beach&t=20&stars=30 */
function debugEntry(): boolean {
  const q = new URLSearchParams(location.search);
  const scene = q.get('scene');
  if (!scene) return false;
  const stars = Number(q.get('stars') ?? 0), dest = q.get('dest'), t = Number(q.get('t') ?? 0);
  const p = app.progress.load();
  const destIdx = Math.max(0, DESTINATIONS.indexOf((dest ?? 'farm') as (typeof DESTINATIONS)[number]));
  app.progress.save({ ...p, totalStars: stars, ridesCompleted: destIdx, selected: (q.get('car') as never) ?? p.selected });
  const kb = new CompositeInput([new TouchInput(canvas), new KeyboardInput(window)]); kb.start();
  app.input = { input: kb, tiltInput: null };
  switch (scene) {
    case 'garage': app.nav.garage(); break;
    case 'ride': app.nav.ride(); break;
    case 'arrival': app.nav.arrival({ stars: Number(q.get('got') ?? 6), destination: DESTINATIONS[destIdx] }); break;
    case 'rest': app.nav.rest(); break;
    case 'settings': app.nav.settings(); break;
    case 'steer': app.nav.steerSetup(); break;
    default: app.nav.start();
  }
  for (let i = 0; i < t * 30; i++) app.scenes.current?.update(1 / 30);
  return true;
}

if (!debugEntry()) app.nav.start();

new Game({
  raf: cb => requestAnimationFrame(cb), now: () => performance.now(), doc: document, viewport, scenes: app.scenes, ctx,
  blocked: () => viewport.isLandscape, renderBlocked: drawRotateHint, onFrame: dt => app.audio.tickMusic(dt),
}).start();
