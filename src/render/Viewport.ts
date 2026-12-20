import { CONFIG } from '../config/gameConfig';

const BG = '#f4efe6';

/** DPR-helyes vászon, a 540×960-as logikai tér középre igazítva (letterbox). */
export class Viewport {
  private scale = 1;
  private offX = 0;
  private offY = 0;
  private dpr = 1;
  private w = 0;
  private h = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly win: Window) { this.resize(); }

  get isLandscape(): boolean { return this.w > this.h; }

  resize(): void {
    this.w = this.win.innerWidth; this.h = this.win.innerHeight;
    this.dpr = Math.min(this.win.devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.scale = Math.min(this.w / CONFIG.logicalWidth, this.h / CONFIG.logicalHeight);
    this.offX = (this.w - CONFIG.logicalWidth * this.scale) / 2;
    this.offY = (this.h - CONFIG.logicalHeight * this.scale) / 2;
  }

  /** Törli a teljes vásznat, majd a logikai koordinátarendszerre állítja a transzformációt. */
  begin(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const k = this.dpr * this.scale;
    ctx.setTransform(k, 0, 0, k, this.dpr * this.offX, this.dpr * this.offY);
  }

  toLogical(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: (clientX - r.left - this.offX) / this.scale, y: (clientY - r.top - this.offY) / this.scale };
  }
}
