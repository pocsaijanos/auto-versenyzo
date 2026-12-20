import { SceneManager } from '../core/SceneManager';
import { LaneSteering } from '../domain/LaneSteering';
import { CONFIG } from '../config/gameConfig';
import type { InputProvider, TiltInput } from '../input/InputProvider';
import type { ProgressStore } from '../services/ProgressStore';
import type { SettingsStore } from '../services/SettingsStore';
import type { AudioService } from '../services/AudioService';
import { StartScene } from './StartScene';
import { GarageScene } from './GarageScene';
import { RideScene } from './RideScene';
import { ArrivalScene, type RideResult } from './ArrivalScene';
import { RestScene } from './RestScene';
import { SettingsScene } from './SettingsScene';
import { SteerSetupScene } from './SteerSetupScene';

export type InputBundle = { input: InputProvider; tiltInput: TiltInput | null };

export type AppDeps = {
  now: () => number;
  progress: ProgressStore;
  settings: SettingsStore;
  audio: AudioService;
  wakeLock: { acquire(): Promise<void>; release(): Promise<void> };
  /** Felhasználói gesztusból hívva: engedélykérés + bemenet összerakása. */
  makeInput: () => Promise<InputBundle>;
  seed: () => number;
};

export type Nav = {
  start(): void; garage(): void; ride(): void; arrival(r: RideResult): void; rest(): void; settings(): void; steerSetup(): void;
};

export type AppContext = AppDeps & {
  scenes: SceneManager;
  steering: LaneSteering;
  input: InputBundle | null;
  session: { ridesThisSession: number };
  nav: Nav;
  /** A beállítások alkalmazása a futó szolgáltatásokra (hang, döntés iránya). */
  applySettings(): void;
};

export function createApp(deps: AppDeps): AppContext {
  const app = {
    ...deps,
    scenes: new SceneManager(deps.now),
    steering: new LaneSteering(CONFIG.sensitivityDeg.medium),
    input: null,
    session: { ridesThisSession: 0 },
  } as unknown as AppContext;
  app.applySettings = () => {
    const s = app.settings.load();
    app.audio.setEnabled(s.sound, s.music);
    app.steering.setThreshold(CONFIG.sensitivityDeg[s.sensitivity]);
    app.input?.tiltInput?.setInvert(s.invertTilt);
    app.input?.tiltInput?.setSteerAxis(s.steerAxis, s.steerNeutral);
  };
  app.nav = {
    start: () => app.scenes.go(new StartScene(app)),
    garage: () => app.scenes.go(new GarageScene(app)),
    ride: () => app.scenes.go(new RideScene(app)),
    arrival: r => app.scenes.go(new ArrivalScene(app, r)),
    rest: () => app.scenes.go(new RestScene(app)),
    settings: () => app.scenes.go(new SettingsScene(app)),
    steerSetup: () => app.scenes.go(new SteerSetupScene(app)),
  };
  app.applySettings();
  return app;
}
