import { CONFIG } from '../config/gameConfig';
import type { SceneManager } from './SceneManager';
import type { Viewport } from '../render/Viewport';

export type GameDeps = {
  raf: (cb: FrameRequestCallback) => number;
  now: () => number;
  doc: Document;
  viewport: Pick<Viewport, 'begin'>;
  scenes: SceneManager;
  ctx: CanvasRenderingContext2D;
  /** Ha igaz (pl. fekvő tájolás), a játék szünetel és a renderBlocked rajzol. */
  blocked?: () => boolean;
  renderBlocked?: (ctx: CanvasRenderingContext2D) => void;
  /** Minden látható képkockán (pl. háttérzene ütemezése). */
  onFrame?: (dt: number) => void;
};

export class Game {
  private last: number | null = null;
  private paused = false;
  private blockedPaused = false;

  constructor(private readonly d: GameDeps) {}

  start(): void {
    const loop = (t: number) => { this.tick(t); this.d.raf(loop); };
    this.d.raf(loop);
  }

  tick(nowMs: number): void {
    const scene = this.d.scenes.current;
    if (this.d.doc.hidden) {
      if (!this.paused) { this.paused = true; scene?.onPause?.(); }
      this.last = null;
      return;
    }
    this.paused = false;
    const dt = this.last == null ? 0 : Math.min((nowMs - this.last) / 1000, CONFIG.maxDtS);
    this.last = nowMs;
    this.d.onFrame?.(dt);
    if (!scene) return;
    if (this.d.blocked?.()) {
      if (!this.blockedPaused) { this.blockedPaused = true; scene.onPause?.(); }
      this.d.viewport.begin(this.d.ctx);
      this.d.renderBlocked?.(this.d.ctx);
      return;
    }
    this.blockedPaused = false;
    scene.update(dt);
    this.d.viewport.begin(this.d.ctx);
    scene.render(this.d.ctx);
  }
}
