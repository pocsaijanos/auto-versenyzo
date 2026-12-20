import { CONFIG } from '../config/gameConfig';

export interface Scene {
  enter?(): void;
  exit?(): void;
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  /** x, y logikai koordinátában. */
  onPointer?(x: number, y: number, type: 'down' | 'up'): void;
  onPause?(): void;
}

export class SceneManager {
  private _current: Scene | null = null;
  private changedAt = -Infinity;

  constructor(private readonly now: () => number = () => performance.now()) {}

  get current(): Scene | null { return this._current; }

  go(scene: Scene): void {
    this._current?.exit?.();
    this._current = scene;
    this.changedAt = this.now();
    scene.enter?.();
  }

  /** Jelenetváltás után rövid ideig nem fogad érintést (dupla koppintás védelem). */
  acceptsInput(): boolean { return this.now() - this.changedAt >= CONFIG.sceneInputLockMs; }
}
