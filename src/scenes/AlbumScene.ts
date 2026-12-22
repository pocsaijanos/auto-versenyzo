import type { Scene } from '../core/SceneManager';
import { STICKERS, ownedStickers, type StickerId } from '../domain/stickers';
import { P } from '../render/palette';
import { circle, rr } from '../render/shapes';
import { drawSticker } from '../render/stickers';
import { drawButton, hit, makeButton, type Button } from '../render/ui';
import { fillBg, H, W } from './common';
import type { AppContext } from './AppContext';

const COLS = 3, CELL_W = 153, CELL_H = 144, GAP = 16, TOP = 150;
const LEFT = (W - COLS * CELL_W - (COLS - 1) * GAP) / 2;
const ZOOM = 1.35, ZOOM_MS = 250, EDGE = 8;
/** A matrica rajzolási léptéke a cellában (a rajz kb. ±62 px, a lufi és a sárkány farka lejjebb nyúlik). */
const BASE_SCALE = 0.8;
/** Függőleges eltolás (a rajz saját px-ében), hogy a farkas matricák is beférjenek a cellába. */
const SHIFT: Partial<Record<StickerId, number>> = { balloon: 7, kite: 15 };

export const ALBUM_LAYOUT = {
  cells: STICKERS.map((_, i): Button => ({
    x: LEFT + (i % COLS) * (CELL_W + GAP), y: TOP + Math.floor(i / COLS) * (CELL_H + GAP), w: CELL_W, h: CELL_H, icon: 'none',
  })),
};

/** A cella k-szoros nagyítása a közepe körül, a képernyőn belülre tolva. */
export function zoomRect(b: Pick<Button, 'x' | 'y' | 'w' | 'h'>, k: number): { x: number; y: number; w: number; h: number } {
  const w = b.w * k, h = b.h * k;
  const x = Math.min(W - EDGE - w, Math.max(EDGE, b.x + b.w / 2 - w / 2));
  const y = Math.min(H - EDGE - h, Math.max(EDGE, b.y + b.h / 2 - h / 2));
  return { x, y, w, h };
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Matricaalbum: 15 hely, a megszerzettek színesek, a hiányzók szürke körök. Szöveg nincs. */
export class AlbumScene implements Scene {
  readonly back = makeButton('back', 70, 70, 88);
  zoomed: StickerId | null = null;
  private zoomAt = 0;

  constructor(private readonly app: AppContext) {}

  update(): void {}

  render(c: CanvasRenderingContext2D): void {
    const owned = new Set(ownedStickers(this.app.progress.load().ridesCompleted));
    fillBg(c, P.page);
    drawButton(c, this.back, P.blue);
    const draw = (id: StickerId, r: { x: number; y: number; w: number; h: number }, k: number) => {
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2, s = BASE_SCALE * k;
      c.fillStyle = P.panel; rr(c, r.x, r.y, r.w, r.h, 24); c.fill();
      drawSticker(c, id, cx, cy - (SHIFT[id] ?? 0) * s, s);
    };
    STICKERS.forEach((id, i) => {
      const b = ALBUM_LAYOUT.cells[i]!;
      if (id === this.zoomed) return; // a nagyított a végén, a szomszédok fölé kerül
      if (owned.has(id)) draw(id, b, 1);
      else {
        c.fillStyle = P.panel; rr(c, b.x, b.y, b.w, b.h, 24); c.fill();
        circle(c, b.x + b.w / 2, b.y + b.h / 2, 40, P.lock);
      }
    });
    if (this.zoomed) {
      const k = 1 + (ZOOM - 1) * easeOut(Math.min(1, (this.app.now() - this.zoomAt) / ZOOM_MS));
      const r = zoomRect(ALBUM_LAYOUT.cells[STICKERS.indexOf(this.zoomed)]!, k);
      c.save(); c.shadowColor = 'rgba(60,60,60,.25)'; c.shadowBlur = 24; c.shadowOffsetY = 6;
      c.fillStyle = P.panel; rr(c, r.x, r.y, r.w, r.h, 24); c.fill(); // az árnyék csak a kártyáé
      c.restore();
      draw(this.zoomed, r, k);
    }
  }

  onPointer(x: number, y: number, type: 'down' | 'up'): void {
    if (type === 'up') return;
    if (hit(this.back, x, y)) { this.app.nav.garage(); return; }
    const i = ALBUM_LAYOUT.cells.findIndex(b => hit(b, x, y));
    if (i < 0) return;
    const id = STICKERS[i]!;
    if (!ownedStickers(this.app.progress.load().ridesCompleted).includes(id)) return;
    if (this.zoomed !== id) { this.zoomed = id; this.zoomAt = this.app.now(); }
    this.app.audio.play('tap');
  }
}
