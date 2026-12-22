import { SceneManager } from '../core/SceneManager';
import type { InputProvider } from '../input/InputProvider';
import type { ProgressStore } from '../services/ProgressStore';
import type { SettingsStore } from '../services/SettingsStore';
import type { AudioService } from '../services/AudioService';
import { StartScene } from './StartScene';
import { GarageScene } from './GarageScene';
import { RideScene } from './RideScene';
import { ArrivalScene, type RideResult } from './ArrivalScene';
import { RestScene } from './RestScene';
import { SettingsScene } from './SettingsScene';
import { AlbumScene } from './AlbumScene';

export type AppDeps = {
  now: () => number;
  progress: ProgressStore;
  settings: SettingsStore;
  audio: AudioService;
  wakeLock: { acquire(): Promise<void>; release(): Promise<void> };
  /** Elindított bemenet (billentyűzet); az érintést a jelenetek kapják. */
  makeInput: () => InputProvider;
  seed: () => number;
};

export type Nav = {
  start(): void; garage(): void; ride(): void; arrival(r: RideResult): void; rest(): void; settings(): void; album(): void;
};

export type AppContext = AppDeps & {
  scenes: SceneManager;
  input: InputProvider | null;
  session: { ridesThisSession: number };
  nav: Nav;
  /** A beállítások alkalmazása a futó szolgáltatásokra (hang). */
  applySettings(): void;
};

export function createApp(deps: AppDeps): AppContext {
  const app = {
    ...deps,
    scenes: new SceneManager(deps.now),
    input: null,
    session: { ridesThisSession: 0 },
  } as unknown as AppContext;
  app.applySettings = () => {
    const s = app.settings.load();
    app.audio.setEnabled(s.sound, s.music);
  };
  app.nav = {
    start: () => app.scenes.go(new StartScene(app)),
    garage: () => app.scenes.go(new GarageScene(app)),
    ride: () => app.scenes.go(new RideScene(app)),
    arrival: r => app.scenes.go(new ArrivalScene(app, r)),
    rest: () => app.scenes.go(new RestScene(app)),
    settings: () => app.scenes.go(new SettingsScene(app)),
    album: () => app.scenes.go(new AlbumScene(app)),
  };
  app.applySettings();
  return app;
}
