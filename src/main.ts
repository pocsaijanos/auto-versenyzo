import { Game } from './core/Game';
import { Viewport } from './render/Viewport';
import { createApp, type AppContext } from './scenes/AppContext';
import { drawRotateHint } from './scenes/common';
import { KeyboardInput } from './input/InputProvider';
import { ProgressStore } from './services/ProgressStore';
import { SettingsStore } from './services/SettingsStore';
import { AudioService } from './services/AudioService';
import { WakeLockService } from './services/WakeLockService';
import { safeStorage } from './services/safeStorage';
import { DESTINATIONS } from './domain/destinations';
import type { JobEvent } from './domain/events/JobEvent';
import type { RideScene } from './scenes/RideScene';
import type { MissionLevel } from './domain/missions';
import { ALBUM_LAYOUT } from './scenes/AlbumScene';
import { routePointer } from './input/pointerRouting';

// iOS: a „playback” hangmunkamenet a némító kapcsoló / némított mód mellett is szól (Safari 16.4+).
try { (navigator as unknown as { audioSession?: { type: string } }).audioSession!.type = 'playback'; } catch { /* nem támogatott */ }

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
  makeInput: () => { const k = new KeyboardInput(window); k.start(); return k; },
  seed: () => Math.floor(Math.random() * 2 ** 31),
});

const pointer = (type: 'down' | 'up') => (e: PointerEvent) => {
  e.preventDefault();
  routePointer(app, viewport, type, e.clientX, e.clientY);
};
canvas.addEventListener('pointerdown', pointer('down'));
canvas.addEventListener('pointerup', pointer('up'));
canvas.addEventListener('pointercancel', pointer('up'));
canvas.addEventListener('contextmenu', e => e.preventDefault());

/** Fejlesztői/snapshot belépési pont: ?scene=garage|ride|arrival|rest|settings|album&dest=beach&rides=7&t=20&stars=30
 *  küldetés: &level=3 (mentett szint) &seed=5 &item (tárgy az úton) &collect=N (N tárgy begyűjtve) &wait=S (még S mp)
 *  esemény: ?event=crossing&eventT=S (menet az első ilyen eseményig, majd még S mp) &brake (megnyomja a féket) &steps=N (N feladatlépés, amint lehet; ?event=job&car=fire|bus|garbage) &right / &left (a jobb, ill. bal sávba húzódik) */
function debugEntry(): boolean {
  const q = new URLSearchParams(location.search);
  const event = q.get('event');
  const scene = event ? 'ride' : q.get('scene');
  if (!scene) return false;
  const stars = Number(q.get('stars') ?? (event === 'job' ? 300 : 0)), // a feladatos járművek legyenek feloldva
     dest = q.get('dest'), t = Number(q.get('t') ?? 0);
  const p = app.progress.load();
  // ?rides=N: N menet van megtéve (a cél és a matrica ebből jön); nélküle a ?dest dönt
  const rides = q.has('rides') ? Math.max(0, Math.floor(Number(q.get('rides')))) : null;
  const destIdx = rides !== null ? rides % DESTINATIONS.length : Math.max(0, DESTINATIONS.indexOf((dest ?? 'farm') as (typeof DESTINATIONS)[number]));
  app.progress.save({ ...p, totalStars: stars, ridesCompleted: rides ?? destIdx, selected: (q.get('car') as never) ?? p.selected,
    mission: q.has('level') ? { level: Number(q.get('level')) as MissionLevel, streak: 0 } : p.mission }); // a tároló 1–5-re ellenőrzi
  if (q.has('seed') || event) app.seed = () => Number(q.get('seed') ?? 1);
  app.input = app.makeInput();
  switch (scene) {
    case 'garage': app.nav.garage(); break;
    case 'ride': {
      app.nav.ride();
      const boost = Number(q.get('boost') ?? 0); // ?boost=N: N csillagnyi gyorsulás (vizuális ellenőrzéshez)
      for (let i = 0; i < boost; i++) (app.scenes.current as RideScene).session.player.collectStar();
      break;
    }
    case 'arrival': app.nav.arrival({ stars: Number(q.get('got') ?? 6), destination: DESTINATIONS[destIdx] }); break;
    case 'rest': app.nav.rest(); break;
    case 'settings': app.nav.settings(); break;
    case 'album': app.nav.album(); break;
    default: app.nav.start();
  }
  for (let i = 0; i < t * 30; i++) app.scenes.current?.update(1 / 30);
  if (scene === 'album' && q.has('zoom')) { // ?zoom=N: az N. cella nagyítva
    const b = ALBUM_LAYOUT.cells[Number(q.get('zoom'))]!;
    app.scenes.current?.onPointer?.(b.x + b.w / 2, b.y + b.h / 2, 'down');
  }
  if (scene === 'ride') {
    const r = app.scenes.current as RideScene;
    const step = (s: number) => { for (let i = 0; i < s * 30; i++) r.update(1 / 30); };
    const m = r.session.missions!.current;
    for (let i = 0; m && i < Number(q.get('collect') ?? 0); i++) r.session.missions!.collect(m.target);
    step(Number(q.get('wait') ?? 0));
    const visible = () => r.session.entities.some(e => e.kind === 'item' && e.y > 300 && e.y < 600);
    for (let i = 0; q.has('item') && i < 3000 && !visible(); i++) r.update(1 / 30);
  }
  if (event) {
    const r = app.scenes.current as RideScene;
    const tick = () => { if (q.has('right')) r.session.steer(1); else if (q.has('left')) r.session.steer(-1); r.update(1 / 30); if (q.has('brake') && r.session.action === 'brake') r.session.pressAction();
      const job = r.session.roadEvent;
      if (job?.kind === 'job' && (job as JobEvent).steps < Number(q.get('steps') ?? 0)) r.session.pressAction(); };
    for (let i = 0; i < 400 * 30 && r.session.roadEvent?.kind !== event; i++) r.update(1 / 30);
    for (let i = 0; i < Math.round(Number(q.get('eventT') ?? 0) * 30); i++) tick();
  }
  if (q.has('honk') && scene === 'ride') { // ?honk: az első elérhető autó félrehúzódásának közepe
    const r = app.scenes.current as RideScene;
    for (let i = 0; i < 600 && !r.session.honk(); i++) r.update(1 / 30);
    const after = Number(q.get('honk') || 10); // ennyi képkocka a dudálás után
    for (let i = 0; i < after; i++) r.update(1 / 30);
  }
  return true;
}

if (!debugEntry()) app.nav.start();

// ?freeze: csak az első képkockákat rajzolja ki (determinisztikus pillanatképekhez)
const freeze = new URLSearchParams(location.search).has('freeze');
let frames = 0;
new Game({
  raf: cb => (freeze && frames++ > 1 ? 0 : requestAnimationFrame(cb)), now: () => performance.now(), doc: document, viewport, scenes: app.scenes, ctx,
  blocked: () => viewport.isLandscape, renderBlocked: drawRotateHint, onFrame: dt => app.audio.tickMusic(dt),
}).start();
